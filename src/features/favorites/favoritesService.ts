import { supabase } from "@/lib/supabase";

export async function getFavoriteIds(userId: string) {
  const { data, error } = await supabase
    .from("favorites")
    .select("menu_item_id")
    .eq("user_id", userId);
  if (error) throw error;
  return (data || []).map((row) => row.menu_item_id);
}

export async function mergeFavoriteIds(userId: string, menuItemIds: string[]) {
  if (menuItemIds.length === 0) return;
  const rows = menuItemIds.map((menu_item_id) => ({ user_id: userId, menu_item_id }));
  const { error } = await supabase
    .from("favorites")
    .upsert(rows, { onConflict: "user_id,menu_item_id", ignoreDuplicates: true });
  if (error) throw error;
}

export async function setFavorite(userId: string, menuItemId: string, favorite: boolean) {
  const result = favorite
    ? await supabase.from("favorites").upsert(
      { user_id: userId, menu_item_id: menuItemId },
      { onConflict: "user_id,menu_item_id", ignoreDuplicates: true },
    )
    : await supabase.from("favorites").delete()
      .eq("user_id", userId).eq("menu_item_id", menuItemId);
  if (result.error) throw result.error;
}
