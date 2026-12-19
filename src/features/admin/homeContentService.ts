import { z } from "zod";
import { supabase } from "@/lib/supabase";

const contentSchema = z.object({
  id: z.string(), title: z.string(), subtitle: z.string(), kind: z.enum(["banner", "special"]),
  image_path: z.string().nullable(), category_slug: z.string().nullable(), is_active: z.boolean(),
  sort_order: z.number().int(), starts_at: z.string().nullable(), ends_at: z.string().nullable(),
});
export type HomeContent = z.infer<typeof contentSchema>;

export async function getHomeContent() {
  const { data, error } = await supabase.from("home_promotions")
    .select("id,title,subtitle,kind,image_path,category_slug,is_active,sort_order,starts_at,ends_at")
    .order("sort_order");
  if (error) throw new Error("Could not load home content.");
  return contentSchema.array().parse(data || []);
}

export function contentImageUrl(path: string) {
  return supabase.storage.from("restaurant-assets").getPublicUrl(path).data.publicUrl;
}

export function isCurrentContent(item: HomeContent, now = Date.now()) {
  return item.is_active && (!item.starts_at || Date.parse(item.starts_at) <= now) && (!item.ends_at || Date.parse(item.ends_at) > now);
}

export async function saveHomeContent(input: Omit<HomeContent, "id"> & { id?: string }) {
  const { id, ...values } = input;
  if (!values.title.trim()) throw new Error("Enter a title.");
  const result = id ? await supabase.from("home_promotions").update(values).eq("id", id) : await supabase.from("home_promotions").insert(values);
  if (result.error) throw new Error("Could not save home content.");
}
