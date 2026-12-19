import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { chooseAdminImage, uploadAdminImage } from "@/features/admin/assetService";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export function MenuImageEditor({ itemId }: { itemId: string }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const client = useQueryClient();
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const path = await uploadAdminImage({ file, bucket: "menu-images", folder: "dishes" });
      const { error } = await supabase.from("menu_items").update({ image_path: path }).eq("id", itemId);
      if (error) throw new Error("Could not save the dish image.");
    },
    onSuccess: () => refreshMenu(client),
  });
  return <View style={{ gap: theme.spacing.sm }}>
    <Pressable disabled={upload.isPending} onPress={() => chooseAdminImage((file) => upload.mutate(file))}><Text style={{ color: colors.primary }}>{upload.isPending ? "Uploading..." : "Upload dish image"}</Text></Pressable>
    {upload.isError && <Text style={{ color: colors.danger }}>{upload.error.message}</Text>}
    {upload.isSuccess && <Text style={{ color: colors.textMuted }}>Image saved.</Text>}
  </View>;
}

export function CategoryEditor() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const categories = useQuery({ queryKey: ["admin-categories"], queryFn: loadCategories });
  const save = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Enter a category name.");
      const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slug) throw new Error("Enter a valid category name.");
      const result = editing
        ? await supabase.from("categories").update({ name: name.trim() }).eq("id", editing)
        : await supabase.from("categories").insert({ name: name.trim(), slug });
      if (result.error) throw new Error("Could not save the category. Check for duplicate names.");
    },
    onSuccess: async () => { setName(""); setEditing(null); await client.invalidateQueries({ queryKey: ["admin-categories"] }); await refreshMenu(client); },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { count, error } = await supabase.from("menu_items").select("id", { count: "exact", head: true }).eq("category_id", id);
      if (error || count !== 0) throw new Error("Move dishes out of this category before deleting it.");
      const result = await supabase.from("categories").delete().eq("id", id);
      if (result.error) throw new Error("Could not delete the category.");
    },
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["admin-categories"] }); await refreshMenu(client); },
  });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  return <View style={{ gap: theme.spacing.sm }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Categories</Text>
    <TextInput value={name} onChangeText={setName} placeholder="Category name" placeholderTextColor={colors.textMuted} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
    <Pressable disabled={save.isPending} onPress={() => save.mutate()}><Text style={{ color: colors.primary }}>{editing ? "Save category" : "Add category"}</Text></Pressable>
    {editing && <Pressable onPress={() => { setEditing(null); setName(""); }}><Text style={{ color: colors.textMuted }}>Cancel editing</Text></Pressable>}
    {categories.isError && <Text style={{ color: colors.danger }}>Could not load categories.</Text>}
    {categories.data?.map((category) => <View key={category.id} style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
      <Text style={{ color: colors.text }}>{category.name}</Text>
      <Pressable onPress={() => { setEditing(category.id); setName(category.name); }}><Text style={{ color: colors.primary }}>Edit</Text></Pressable>
      <Pressable disabled={remove.isPending} onPress={() => { if (deleteId === category.id) { remove.mutate(category.id); setDeleteId(null); } else setDeleteId(category.id); }}><Text style={{ color: colors.danger }}>{deleteId === category.id ? "Confirm delete" : "Delete"}</Text></Pressable>
    </View>)}
    {save.isError && <Text style={{ color: colors.danger }}>{save.error.message}</Text>}
    {remove.isError && <Text style={{ color: colors.danger }}>{remove.error.message}</Text>}
  </View>;
}

async function loadCategories() {
  const { data, error } = await supabase.from("categories").select("id,name").order("sort_order");
  if (error) throw error;
  return data || [];
}

async function refreshMenu(client: ReturnType<typeof useQueryClient>) {
  await Promise.all([client.invalidateQueries({ queryKey: ["admin-menu"] }), client.invalidateQueries({ queryKey: ["menu"] })]);
}
