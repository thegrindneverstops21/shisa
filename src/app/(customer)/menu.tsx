import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pressable, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { getMenuItems } from "@/features/menu/menuService";
import { useTheme } from "@/theme/ThemeProvider";

export default function MenuScreen() {
  const [search, setSearch] = useState("");
  const [categorySlug, setCategorySlug] = useState<string | null>(null);
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const categories = useMemo(() => {
    const unique = new Map<string, string>();
    menu.data?.forEach((item) => {
      if (item.category) unique.set(item.category.slug, item.category.name);
    });
    return [...unique.entries()].map(([slug, name]) => ({ slug, name }));
  }, [menu.data]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (menu.data || []).filter((item) => {
      const matchesCategory = !categorySlug || item.category?.slug === categorySlug;
      const searchable = [item.name, item.description, item.category?.name || "", ...item.ingredients];
      const matchesSearch = !term || searchable.some((value) => value.toLocaleLowerCase().includes(term));
      return matchesCategory && matchesSearch;
    });
  }, [categorySlug, menu.data, search]);

  return (
    <Screen>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 30 }}>
        The menu
      </Text>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search dishes or ingredients"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Search menu"
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.pill,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.md,
          color: colors.text,
          fontFamily: "DMSans_400Regular",
        }}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
        <CategoryChip label="All" active={!categorySlug} onPress={() => setCategorySlug(null)} />
        {categories.map((category) => (
          <CategoryChip
            key={category.slug}
            label={category.name}
            active={categorySlug === category.slug}
            onPress={() => setCategorySlug(category.slug)}
          />
        ))}
      </View>
      {menu.isLoading && <Text style={{ color: colors.textMuted }}>Loading menu...</Text>}
      {menu.isError && <Text style={{ color: colors.danger }}>Could not load the menu.</Text>}
      {!menu.isLoading && !menu.isError && filtered.length === 0 && (
        <Text style={{ color: colors.textMuted }}>No dishes match those filters.</Text>
      )}
      {filtered.map((item) => <MenuItemCard key={item.id} item={item} />)}
    </Screen>
  );
}

function CategoryChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        backgroundColor: active ? colors.primary : colors.surface,
        borderColor: active ? colors.primary : colors.border,
        borderWidth: 1,
        borderRadius: theme.radius.pill,
        paddingHorizontal: theme.spacing.lg,
        paddingVertical: theme.spacing.sm,
      }}
    >
      <Text style={{ color: active ? colors.primaryText : colors.text, fontFamily: "DMSans_600SemiBold" }}>
        {label}
      </Text>
    </Pressable>
  );
}
