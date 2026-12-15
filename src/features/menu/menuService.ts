import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { CustomizationGroup, MenuItem } from "@/lib/types";
import { menuSeed } from "./menuSeed";

export async function getMenuItems(): Promise<MenuItem[]> {
  if (!isSupabaseConfigured) return menuSeed;
  const { data, error } = await supabase
    .from("menu_items")
    .select("id,name,description,ingredients,price_cents,image_path,is_available,category_id,categories(id,name,slug)")
    .eq("is_available", true)
    .order("sort_order");
  if (error) throw error;
  return (data || []).map((row) => ({
    ...row,
    category: Array.isArray(row.categories) ? row.categories[0] || null : row.categories,
  })) as MenuItem[];
}

export async function getCustomizationGroups(menuItemId: string): Promise<CustomizationGroup[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("customization_groups")
    .select("id,menu_item_id,name,kind,is_required,min_selections,max_selections,sort_order,customization_options(id,group_id,name,price_cents,is_available,sort_order)")
    .eq("menu_item_id", menuItemId)
    .order("sort_order");
  if (error) throw error;
  return (data || []).map((group: any) => ({
    ...group,
    options: (group.customization_options || []).filter((option: any) => option.is_available).sort((a: any, b: any) => a.sort_order - b.sort_order),
  })) as CustomizationGroup[];
}
