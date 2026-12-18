import { z } from "zod";
import type { CartLine } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { customizationGroupRowSchema, menuItemRowSchema, optionDependencyRowSchema } from "@/features/menu/menuSchemas";

export type CartLineValidation = { key: string; issues: string[] };

const liveItemSchema = menuItemRowSchema.pick({ id: true, price_cents: true, is_available: true }).extend({ is_archived: z.boolean().default(false) });
type LiveItem = z.infer<typeof liveItemSchema>;
type GroupRow = ReturnType<typeof customizationGroupRowSchema.parse>;
type OptionRow = NonNullable<GroupRow["customization_options"]>[number];

export async function validateCartLines(lines: CartLine[]): Promise<CartLineValidation[]> {
  if (!lines.length) return [];
  const itemIds = [...new Set(lines.map((line) => line.item.id))];
  const [items, groups] = await Promise.all([fetchLiveItems(itemIds), fetchLiveGroups(itemIds)]);
  const optionIds = [...new Set(lines.flatMap((line) => line.optionIds))];
  const dependencies = await fetchDependencies(optionIds);
  const itemMap = new Map(items.map((item) => [item.id, item]));
  const groupsByItem = groupByItem(groups);
  const optionsById = mapOptions(groups);
  return lines.map((line) => ({
    key: line.key,
    issues: validateLine(line, itemMap, groupsByItem, optionsById, dependencies),
  }));
}

async function fetchLiveItems(itemIds: string[]) {
  const { data, error } = await supabase.from("menu_items")
    .select("id,price_cents,is_available,is_archived").in("id", itemIds);
  if (error) throw error;
  return liveItemSchema.array().parse(data || []);
}

async function fetchLiveGroups(itemIds: string[]) {
  const { data, error } = await supabase.from("customization_groups")
    .select("id,menu_item_id,name,kind,is_required,min_selections,max_selections,sort_order,customization_options(id,group_id,name,price_cents,is_available,sort_order)")
    .in("menu_item_id", itemIds).order("sort_order");
  if (error) throw error;
  return customizationGroupRowSchema.array().parse(data || []);
}

async function fetchDependencies(optionIds: string[]) {
  if (!optionIds.length) return [];
  const { data, error } = await supabase.from("option_dependencies")
    .select("option_id,depends_on_option_id").in("option_id", optionIds);
  if (error) throw error;
  return optionDependencyRowSchema.array().parse(data || []);
}

function validateLine(
  line: CartLine,
  items: Map<string, LiveItem>,
  groupsByItem: Map<string, GroupRow[]>,
  options: Map<string, OptionRow>,
  dependencies: { option_id: string; depends_on_option_id: string }[],
) {
  const issues: string[] = [];
  const item = items.get(line.item.id);
  if (!item || !item.is_available || item.is_archived) issues.push("This item is unavailable or archived.");
  if (item && item.price_cents !== line.item.price_cents) issues.push("The item price changed. Edit it to confirm the current price.");
  const selected = new Set(line.optionIds);
  line.optionIds.forEach((id) => validateOption(id, line, selected, options, dependencies, issues));
  validateGroups(groupsByItem.get(line.item.id) || [], options, selected, issues);
  return [...new Set(issues)];
}

function validateOption(
  id: string,
  line: CartLine,
  selected: Set<string>,
  options: Map<string, OptionRow>,
  dependencies: { option_id: string; depends_on_option_id: string }[],
  issues: string[],
) {
  const option = options.get(id);
  if (!option || !option.is_available) {
    issues.push("A chosen option is unavailable. Edit this item to choose again.");
    return;
  }
  const snapshot = line.options.find((candidate) => candidate.id === id);
  if (snapshot && snapshot.price_cents !== option.price_cents) {
    issues.push("An option price changed. Edit this item to confirm the current price.");
  }
  if (dependencies.some((edge) => edge.option_id === id && !selected.has(edge.depends_on_option_id))) {
    issues.push("A chosen option now requires another option. Edit this item.");
  }
}

function validateGroups(
  groups: GroupRow[],
  options: Map<string, OptionRow>,
  selected: Set<string>,
  issues: string[],
) {
  groups.forEach((group) => {
    const count = [...selected].filter((id) => options.get(id)?.group_id === group.id).length;
    const minimum = Math.max(group.min_selections, group.is_required ? 1 : 0);
    if (count < minimum || count > group.max_selections) {
      issues.push(`Selections for ${group.name} changed. Edit this item before checkout.`);
    }
  });
}

function groupByItem(groups: GroupRow[]) {
  const result = new Map<string, GroupRow[]>();
  groups.forEach((group) => result.set(group.menu_item_id, [...(result.get(group.menu_item_id) || []), group]));
  return result;
}

function mapOptions(groups: GroupRow[]) {
  const options = groups.flatMap((group) => group.customization_options || []);
  return new Map(options.map((option) => [option.id, option]));
}
