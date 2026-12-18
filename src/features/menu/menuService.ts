import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { CustomizationGroup, MenuItem } from "@/lib/types";
import { customizationGroupRowSchema, menuItemRowSchema, optionDependencyRowSchema } from "./menuSchemas";

type CustomizationGroupRow = ReturnType<typeof customizationGroupRowSchema.parse>;
type OptionDependencyRow = ReturnType<typeof optionDependencyRowSchema.parse>;

export async function getMenuItems(): Promise<MenuItem[]> {
  if (!isSupabaseConfigured) throw new Error("Supabase configuration is missing.");
  const { data, error } = await supabase
    .from("menu_items")
    .select("id,name,description,ingredients,price_cents,image_path,is_available,is_featured,category_id,categories(id,name,slug)")
    .eq("is_archived", false)
    .order("sort_order");
  if (error) throw error;
  const rows = menuItemRowSchema.array().parse(data || []);
  return rows.map(mapMenuItem);
}

function mapMenuItem(row: ReturnType<typeof menuItemRowSchema.parse>): MenuItem {
  const categories = row.categories;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    ingredients: row.ingredients,
    price_cents: row.price_cents,
    image_path: getPublicImageUrl(row.image_path || null),
    is_available: row.is_available,
    is_featured: row.is_featured,
    category_id: row.category_id,
    category: Array.isArray(categories) ? categories[0] || null : categories || null,
  };
}

function getPublicImageUrl(imagePath: string | null) {
  if (!imagePath || !isSupabaseConfigured || imagePath.startsWith("https://")) return imagePath;
  return supabase.storage.from("menu-images").getPublicUrl(imagePath).data.publicUrl;
}

export async function getCustomizationGroups(menuItemId: string): Promise<CustomizationGroup[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("customization_groups")
    .select("id,menu_item_id,name,kind,is_required,min_selections,max_selections,sort_order,customization_options(id,group_id,name,price_cents,is_available,sort_order)")
    .eq("menu_item_id", menuItemId)
    .order("sort_order");
  if (error) throw error;
  const rows = customizationGroupRowSchema.array().parse(data || []);
  const optionIds = rows
    .flatMap((group) => group.customization_options || [])
    .filter((option) => option.is_available)
    .map((option) => option.id);
  const dependencyRows = await getOptionDependencies(optionIds);
  return mapCustomizationGroups(rows, mapDependencies(dependencyRows));
}

function mapCustomizationGroups(
  rows: CustomizationGroupRow[],
  dependencies: Map<string, string[]>,
) {
  return rows.map((group) => {
    const { customization_options, ...groupFields } = group;
    const options = (customization_options || [])
      .filter((option) => option.is_available)
      .sort((first, second) => first.sort_order - second.sort_order)
      .map((option) => ({
        id: option.id,
        group_id: option.group_id,
        name: option.name,
        price_cents: option.price_cents,
        is_available: option.is_available,
        depends_on_option_ids: dependencies.get(option.id) || [],
      }));
    return { ...groupFields, options };
  });
}

async function getOptionDependencies(optionIds: string[]): Promise<OptionDependencyRow[]> {
  if (optionIds.length === 0) return [];
  const { data, error } = await supabase
    .from("option_dependencies")
    .select("option_id,depends_on_option_id")
    .in("option_id", optionIds);
  if (error) throw error;
  return optionDependencyRowSchema.array().parse(data || []);
}

function mapDependencies(rows: OptionDependencyRow[]) {
  const dependencies = new Map<string, string[]>();
  rows.forEach(({ option_id, depends_on_option_id }) => {
    const current = dependencies.get(option_id) || [];
    dependencies.set(option_id, [...current, depends_on_option_id]);
  });
  return dependencies;
}
