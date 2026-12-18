import { z } from "zod";
import { supabase } from "@/lib/supabase";

const orderRowsSchema = z.array(z.object({ id: z.string().uuid(), order_items: z.array(z.object({ menu_item_id: z.string().uuid().nullable(), quantity: z.number().int().positive() })).nullable() }));

export async function getCustomerPopularMenuIds(userId: string) {
  const { data, error } = await supabase.from("orders").select("id,order_items(menu_item_id,quantity)").eq("customer_id", userId).eq("payment_status", "paid").not("status", "in", "(cancelled,rejected)");
  if (error) throw new Error("Could not load your order preferences.");
  const orders = orderRowsSchema.parse(data || []);
  const counts = new Map<string, number>();
  orders.forEach((order) => (order.order_items || []).forEach((item) => {
    if (item.menu_item_id) counts.set(item.menu_item_id, (counts.get(item.menu_item_id) || 0) + item.quantity);
  }));
  return [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 5).map(([id]) => id);
}
