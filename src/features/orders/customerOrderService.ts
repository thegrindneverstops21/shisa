import { z } from "zod";
import { getMenuItems, getCustomizationGroups } from "@/features/menu/menuService";
import { validateCartLines } from "@/features/cart/cartValidationService";
import { useCartStore } from "@/features/cart/cartStore";
import type { CartLine, CustomizationOption } from "@/lib/types";
import { supabase } from "@/lib/supabase";

const orderSchema = z.object({ id: z.string().uuid(), order_number: z.string(), status: z.string(), payment_status: z.string(), fulfilment: z.string(), total_cents: z.number().int(), placed_at: z.string(), delivery_address: z.string().nullable(), table_number: z.string().nullable(), special_instructions: z.string().nullable() });
const historySchema = z.object({ id: z.string().uuid(), from_status: z.string().nullable(), to_status: z.string(), reason: z.string().nullable(), changed_at: z.string() });
const itemSchema = z.object({ id: z.string().uuid(), menu_item_id: z.string().uuid().nullable(), item_name_snapshot: z.string(), unit_price_cents: z.number().int(), quantity: z.number().int(), instructions_snapshot: z.string(), order_item_options: z.array(z.object({ option_id: z.string().uuid().nullable(), option_name_snapshot: z.string(), price_cents_snapshot: z.number().int() })).nullable() });
export type CustomerOrder = z.infer<typeof orderSchema>;
export type OrderHistoryEntry = z.infer<typeof historySchema>;
export type OrderItemSnapshot = z.infer<typeof itemSchema>;

export async function getCustomerOrders(userId: string) {
  const { data, error } = await supabase.from("orders").select("id,order_number,status,payment_status,fulfilment,total_cents,placed_at,delivery_address,table_number,special_instructions").eq("customer_id", userId).order("placed_at", { ascending: false });
  if (error) throw new Error("Could not load your orders.");
  return orderSchema.array().parse(data || []);
}

export async function getCustomerOrderDetail(orderId: string) {
  const { data: order, error: orderError } = await supabase.from("orders").select("id,order_number,status,payment_status,fulfilment,total_cents,placed_at,delivery_address,table_number,special_instructions").eq("id", orderId).single();
  if (orderError) throw new Error("Could not load this order.");
  const { data: items, error: itemError } = await supabase.from("order_items").select("id,menu_item_id,item_name_snapshot,unit_price_cents,quantity,instructions_snapshot,order_item_options(option_id,option_name_snapshot,price_cents_snapshot)").eq("order_id", orderId);
  if (itemError) throw new Error("Could not load this order's items.");
  const { data: history, error: historyError } = await supabase.from("order_status_history").select("id,from_status,to_status,reason,changed_at").eq("order_id", orderId).order("changed_at");
  if (historyError) throw new Error("Could not load the order timeline.");
  return { order: orderSchema.parse(order), items: itemSchema.array().parse(items || []), history: historySchema.array().parse(history || []) };
}

export async function reorder(orderId: string): Promise<{ added: number; skipped: number; changed: number; issues: string[] }> {
  const detail = await getCustomerOrderDetail(orderId);
  const menu = await getMenuItems();
  const result = { added: 0, skipped: 0, changed: 0, issues: [] as string[] };
  for (const item of detail.items) await reorderItem(item, menu, result);
  const lines = useCartStore.getState().lines;
  const validation = await validateCartLines(lines);
  result.issues = validation.flatMap(({ issues }) => issues);
  return result;
}

async function reorderItem(snapshot: OrderItemSnapshot, menu: Awaited<ReturnType<typeof getMenuItems>>, result: { added: number; skipped: number; changed: number; issues: string[] }) {
  const item = menu.find((candidate) => candidate.id === snapshot.menu_item_id);
  if (!item?.is_available) { result.skipped += 1; result.issues.push(`${snapshot.item_name_snapshot} is no longer available.`); return; }
  const groups = await getCustomizationGroups(item.id);
  const selectedOptions = resolveOptions(snapshot, groups);
  if (!selectedOptions) { result.skipped += 1; result.issues.push(`${item.name} customisations have changed. Add it again from the menu.`); return; }
  if (item.price_cents !== snapshot.unit_price_cents || hasOptionPriceChange(snapshot, selectedOptions)) result.changed += 1;
  const store = useCartStore.getState();
  for (let index = 0; index < snapshot.quantity; index += 1) {
    if (!store.add(item, selectedOptions, snapshot.instructions_snapshot)) { result.issues.push(`${item.name} could not be fully added because the cart quantity limit was reached.`); return; }
  }
  result.added += 1;
}

function resolveOptions(snapshot: OrderItemSnapshot, groups: Awaited<ReturnType<typeof getCustomizationGroups>>): CustomizationOption[] | null {
  const selectedSnapshots = snapshot.order_item_options || [];
  const selected: CustomizationOption[] = [];
  for (const optionSnapshot of selectedSnapshots) {
    if (!optionSnapshot.option_id) return null;
    const option = groups.flatMap((group) => group.options).find((candidate) => candidate.id === optionSnapshot.option_id);
    if (!option) return null;
    selected.push(option);
  }
  if (!isConfigurationValid(groups, selected)) return null;
  return selected;
}

function isConfigurationValid(groups: Awaited<ReturnType<typeof getCustomizationGroups>>, selected: CustomizationOption[]) {
  const ids = new Set(selected.map((option) => option.id));
  return groups.every((group) => {
    const count = selected.filter((option) => option.group_id === group.id).length;
    const minimum = Math.max(group.min_selections, group.is_required ? 1 : 0);
    return count >= minimum && count <= group.max_selections && selected.filter((option) => option.group_id === group.id).every((option) => (option.depends_on_option_ids || []).every((id) => ids.has(id)));
  });
}

function hasOptionPriceChange(snapshot: OrderItemSnapshot, options: CustomizationOption[]) {
  return (snapshot.order_item_options || []).some((oldOption) => options.find((option) => option.id === oldOption.option_id)?.price_cents !== oldOption.price_cents_snapshot);
}
