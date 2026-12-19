import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { MenuCustomizations } from "@/components/admin/MenuCustomizations";
import { CategoryEditor, MenuImageEditor } from "@/components/admin/MenuManagementExtras";

export default function AdminMenu() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [featured, setFeatured] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const categories = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data, error: categoryError } = await supabase.from("categories").select("id,name").order("sort_order");
      if (categoryError) throw categoryError;
      return data || [];
    },
  });
  const items = useQuery({
    queryKey: ["admin-menu"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("menu_items")
        .select("id,name,description,ingredients,price_cents,is_available,is_featured,is_archived,category_id")
        .order("sort_order");
      if (error) throw error;
      return data || [];
    },
  });
  const createItem = useMutation({
    mutationFn: async () => {
      const cents = Math.round(Number(price) * 100);
      if (!name.trim() || !price.trim() || !Number.isFinite(cents) || cents < 0)
        throw new Error("Enter a name and valid price.");
      const values = {
        name: name.trim(),
        description: description.trim(),
        ingredients: ingredients.split(",").map((value) => value.trim()).filter(Boolean),
        price_cents: cents,
        category_id: categoryId,
        is_featured: featured,
      };
      const result = editingId
        ? await supabase.from("menu_items").update(values).eq("id", editingId)
        : await supabase.from("menu_items").insert({ ...values, is_available: true });
      const { error } = result;
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      setDescription("");
      setIngredients("");
      setPrice("");
      setCategoryId(null);
      setFeatured(false);
      setEditingId(null);
      setError("");
      queryClient.invalidateQueries({ queryKey: ["admin-menu"] });
      queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (caught) =>
      setError(
        caught instanceof Error ? caught.message : "Could not add item.",
      ),
  });
  const editItem = (item: NonNullable<typeof items.data>[number]) => {
    setEditingId(item.id);
    setName(item.name);
    setDescription(item.description || "");
    setIngredients((item.ingredients || []).join(", "));
    setPrice((item.price_cents / 100).toFixed(2));
    setCategoryId(item.category_id);
    setFeatured(item.is_featured);
  };
  const toggleItem = useMutation({
    mutationFn: async ({
      id,
      isArchived,
    }: {
      id: string;
      isArchived: boolean;
    }) => {
      const { error } = await supabase
        .from("menu_items")
        .update({ is_archived: isArchived })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-menu"] });
      void queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
  });
  const availability = useMutation({
    mutationFn: async (input: { id: string; available: boolean }) => {
      const { error } = await supabase.from("menu_items").update({ is_available: input.available }).eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-menu"] });
      void queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
  });

  return (
    <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 32,
        }}
      >
        Menu
      </Text>
      <View style={{ maxWidth: 520, gap: theme.spacing.sm }}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Dish name"
          placeholderTextColor={colors.textMuted}
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: theme.radius.md,
            padding: theme.spacing.lg,
            color: colors.text,
          }}
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Description"
          placeholderTextColor={colors.textMuted}
          multiline
          style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }}
        />
        <TextInput
          value={ingredients}
          onChangeText={setIngredients}
          placeholder="Ingredients, separated by commas"
          placeholderTextColor={colors.textMuted}
          style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }}
        />
        <TextInput
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          placeholder="Price in Rands"
          placeholderTextColor={colors.textMuted}
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: theme.radius.md,
            padding: theme.spacing.lg,
            color: colors.text,
          }}
        />
        <Text style={{ color: colors.textMuted }}>Category</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
          <Pressable onPress={() => setCategoryId(null)} style={{ backgroundColor: categoryId === null ? colors.primary : colors.border, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm }}>
            <Text style={{ color: categoryId === null ? colors.primaryText : colors.text }}>Uncategorised</Text>
          </Pressable>
          {categories.data?.map((category) => (
            <Pressable key={category.id} onPress={() => setCategoryId(category.id)} style={{ backgroundColor: categoryId === category.id ? colors.primary : colors.border, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm }}>
              <Text style={{ color: categoryId === category.id ? colors.primaryText : colors.text }}>{category.name}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => setFeatured((current) => !current)} style={{ backgroundColor: colors.border, borderRadius: theme.radius.md, padding: theme.spacing.md }}>
          <Text style={{ color: colors.text }}>{featured ? "Featured on home" : "Not featured"}</Text>
        </Pressable>
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Pressable
          onPress={() => createItem.mutate()}
          disabled={createItem.isPending}
          style={{
            backgroundColor: colors.primary,
            borderRadius: theme.radius.md,
            alignItems: "center",
            padding: theme.spacing.md,
          }}
        >
          <Text
            style={{
              color: colors.primaryText,
              fontFamily: "DMSans_600SemiBold",
            }}
          >
            {editingId ? "Save changes" : "Add menu item"}
          </Text>
        </Pressable>
        {editingId && (
          <Pressable onPress={() => {
            setEditingId(null);
            setName("");
            setDescription("");
            setIngredients("");
            setPrice("");
            setCategoryId(null);
            setFeatured(false);
          }} style={{ alignItems: "center", padding: theme.spacing.sm }}>
            <Text style={{ color: colors.textMuted }}>Cancel editing</Text>
          </Pressable>
        )}
      </View>
      {editingId && <MenuImageEditor itemId={editingId} />}
      {editingId && <MenuCustomizations menuItemId={editingId} />}
      <CategoryEditor />
      {toggleItem.isError && <Text style={{ color: colors.danger }}>Could not change the dish archive status.</Text>}
      {availability.isError && <Text style={{ color: colors.danger }}>Could not change dish availability.</Text>}
      {items.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading menu...</Text>
      )}
      {items.isError && (
        <Text style={{ color: colors.danger }}>Could not load menu items.</Text>
      )}
      {categories.isError && <Text style={{ color: colors.danger }}>Could not load menu categories.</Text>}
      {!items.isLoading && items.data?.length === 0 && <Text style={{ color: colors.textMuted }}>No menu items yet. Add the first dish above.</Text>}
      {items.data?.map((item) => (
        <View
          key={item.id}
          style={{
            maxWidth: 520,
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface,
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            padding: theme.spacing.lg,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}
            >
              {item.name}
            </Text>
            <Text style={{ color: colors.textMuted }}>
              {formatCents(item.price_cents)} ·{" "}
              {item.is_archived ? "Archived" : item.is_available ? "Available" : "Unavailable"}
            </Text>
          </View>
          <Pressable
            onPress={() => editItem(item)}
            style={{
              backgroundColor: colors.border,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
              marginRight: theme.spacing.sm,
            }}
          >
            <Text style={{ color: colors.text }}>Edit</Text>
          </Pressable>
          {!item.is_archived && <Pressable disabled={availability.isPending} onPress={() => availability.mutate({ id: item.id, available: !item.is_available })} style={{ marginRight: theme.spacing.sm }}>
            <Text style={{ color: colors.primary }}>{item.is_available ? "Pause" : "Enable"}</Text>
          </Pressable>}
          <Pressable
            onPress={() =>
              toggleItem.mutate({ id: item.id, isArchived: !item.is_archived })
            }
            style={{
              backgroundColor: colors.border,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
            }}
          >
            <Text style={{ color: colors.text }}>
              {item.is_archived ? "Restore" : "Archive"}
            </Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}
