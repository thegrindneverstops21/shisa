import { supabase } from "@/lib/supabase";
import {
  customizationGroupRowSchema,
  optionDependencyRowSchema,
} from "@/features/menu/menuSchemas";

export async function getEditableGroups(menuItemId: string) {
  const { data, error } = await supabase
    .from("customization_groups")
    .select("id,menu_item_id,name,kind,is_required,min_selections,max_selections,sort_order,customization_options(id,group_id,name,price_cents,is_available,sort_order)")
    .eq("menu_item_id", menuItemId)
    .order("sort_order");
  if (error) throw error;
  return customizationGroupRowSchema.array().parse(data || []);
}

export async function getOptionDependencies(optionIds: string[]) {
  if (optionIds.length === 0) return [];
  const { data, error } = await supabase
    .from("option_dependencies")
    .select("option_id,depends_on_option_id")
    .in("option_id", optionIds);
  if (error) throw error;
  return optionDependencyRowSchema.array().parse(data || []);
}

export async function createCustomizationGroup(input: {
  menuItemId: string; name: string; required: boolean; minimum: number; maximum: number;
}) {
  validateGroup(input);
  const { error } = await supabase.from("customization_groups").insert({
    menu_item_id: input.menuItemId,
    name: input.name.trim(),
    kind: "choice",
    is_required: input.required,
    min_selections: input.minimum,
    max_selections: input.maximum,
    sort_order: 0,
  });
  if (error) throw error;
}

export async function updateCustomizationGroup(input: {
  id: string; name: string; required: boolean; minimum: number; maximum: number;
}) {
  validateGroup(input);
  const { error } = await supabase.from("customization_groups").update({
    name: input.name.trim(), is_required: input.required,
    min_selections: input.minimum, max_selections: input.maximum,
  }).eq("id", input.id);
  if (error) throw error;
}

export async function saveCustomizationOption(input: {
  id?: string; groupId: string; name: string; priceCents: number; available: boolean;
}) {
  if (!input.name.trim() || !Number.isInteger(input.priceCents) || input.priceCents < 0) {
    throw new Error("Enter an option name and valid price.");
  }
  const result = input.id
    ? await supabase.from("customization_options").update({ name: input.name.trim(), price_cents: input.priceCents, is_available: input.available }).eq("id", input.id)
    : await supabase.from("customization_options").insert({ group_id: input.groupId, name: input.name.trim(), price_cents: input.priceCents, is_available: true, sort_order: 0 });
  if (result.error) throw result.error;
}

export async function setOptionDependency(input: {
  optionId: string; requiredOptionId: string; enabled: boolean;
}) {
  if (input.optionId === input.requiredOptionId) throw new Error("An option cannot depend on itself.");
  if (input.enabled && await dependencyPathExists(input.requiredOptionId, input.optionId)) {
    throw new Error("This dependency would create a circular requirement.");
  }
  const result = input.enabled
    ? await supabase.from("option_dependencies").upsert(
        { option_id: input.optionId, depends_on_option_id: input.requiredOptionId },
        { onConflict: "option_id,depends_on_option_id" },
      )
    : await supabase.from("option_dependencies").delete()
        .eq("option_id", input.optionId).eq("depends_on_option_id", input.requiredOptionId);
  if (result.error) throw result.error;
}

async function dependencyPathExists(startId: string, targetId: string) {
  const { data, error } = await supabase.from("option_dependencies").select("option_id,depends_on_option_id");
  if (error) throw error;
  const edges = optionDependencyRowSchema.array().parse(data || []);
  const visited = new Set<string>();
  const pending = [startId];
  while (pending.length > 0) {
    const current = pending.pop()!;
    if (current === targetId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    edges.filter((edge) => edge.option_id === current).forEach((edge) => pending.push(edge.depends_on_option_id));
  }
  return false;
}

function validateGroup(input: { name: string; required: boolean; minimum: number; maximum: number }) {
  const minimum = Math.max(input.minimum, input.required ? 1 : 0);
  if (!input.name.trim() || !Number.isInteger(input.minimum) || !Number.isInteger(input.maximum) ||
      input.minimum < 0 || input.maximum < 1 || minimum > input.maximum) {
    throw new Error("Enter a group name and valid selection limits.");
  }
}
