import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminMenu() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  const items = useQuery({
    queryKey: ["admin-menu"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("menu_items")
        .select("id,name,price_cents,is_available")
        .order("sort_order");
      if (error) throw error;
      return data || [];
    },
  });
  const createItem = useMutation({
    mutationFn: async () => {
      const cents = Math.round(Number(price) * 100);
      if (!name.trim() || !Number.isFinite(cents) || cents < 0)
        throw new Error("Enter a name and valid price.");
      const { error } = await supabase.from("menu_items").insert({
        name: name.trim(),
        description: "",
        ingredients: [],
        price_cents: cents,
        is_available: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      setPrice("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["admin-menu"] });
    },
    onError: (caught) =>
      setError(
        caught instanceof Error ? caught.message : "Could not add item.",
      ),
  });
  const toggleItem = useMutation({
    mutationFn: async ({
      id,
      isAvailable,
    }: {
      id: string;
      isAvailable: boolean;
    }) => {
      const { error } = await supabase
        .from("menu_items")
        .update({ is_available: !isAvailable })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin-menu"] }),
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
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <Pressable
          onPress={() => createItem.mutate()}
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
            Add menu item
          </Text>
        </Pressable>
      </View>
      {items.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading menu...</Text>
      )}
      {items.isError && (
        <Text style={{ color: colors.danger }}>Could not load menu items.</Text>
      )}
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
              {item.is_available ? "Available" : "Unavailable"}
            </Text>
          </View>
          <Pressable
            onPress={() =>
              toggleItem.mutate({ id: item.id, isAvailable: item.is_available })
            }
            style={{
              backgroundColor: colors.border,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
            }}
          >
            <Text style={{ color: colors.text }}>
              {item.is_available ? "Archive" : "Restore"}
            </Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}
