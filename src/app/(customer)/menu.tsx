import { useEffect, useMemo, useState } from "react";
import type { PropsWithChildren } from "react";
import { useLocalSearchParams } from "expo-router";
import { Pressable, Text, TextInput, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { getMenuItems } from "@/features/menu/menuService";
import { useTheme } from "@/theme/ThemeProvider";
import type { MenuItem } from "@/lib/types";

type AvailabilityFilter = "all" | "available" | "unavailable";
type SortMode = "featured" | "price-low" | "price-high" | "name";
const availabilityOptions: { label: string; value: AvailabilityFilter }[] = [
  { label: "All dishes", value: "all" }, { label: "Available", value: "available" }, { label: "Unavailable", value: "unavailable" },
];
const sortOptions: { label: string; value: SortMode }[] = [
  { label: "Featured", value: "featured" }, { label: "Price: low to high", value: "price-low" }, { label: "Price: high to low", value: "price-high" }, { label: "Name", value: "name" },
];

export default function MenuScreen() {
  const [search, setSearch] = useState("");
  const [categorySlug, setCategorySlug] = useState<string | null>(null);
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [sort, setSort] = useState<SortMode>("featured");
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const params = useLocalSearchParams<{ category?: string }>();
  useEffect(() => { if (params.category) setCategorySlug(params.category); }, [params.category]);
  const categories = useMemo(() => categoryOptions(menu.data || []), [menu.data]);
  const filtered = useMemo(() => filterAndSortMenu({ items: menu.data || [], search, categorySlug, availability, sort }), [availability, categorySlug, menu.data, search, sort]);

  return <Screen>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }}>The menu</Text>
    <TextInput value={search} onChangeText={setSearch} placeholder="Search dishes or ingredients" placeholderTextColor={colors.textMuted} accessibilityLabel="Search menu" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md, color: colors.text }} />
    <FilterRow>
      <FilterChip label="All categories" active={!categorySlug} onPress={() => setCategorySlug(null)} />
      {categories.map((category) => <FilterChip key={category.slug} label={category.name} active={categorySlug === category.slug} onPress={() => setCategorySlug(category.slug)} />)}
    </FilterRow>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Availability</Text>
    <FilterRow>{availabilityOptions.map((option) => <FilterChip key={option.value} label={option.label} active={availability === option.value} onPress={() => setAvailability(option.value)} />)}</FilterRow>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Sort by</Text>
    <FilterRow>{sortOptions.map((option) => <FilterChip key={option.value} label={option.label} active={sort === option.value} onPress={() => setSort(option.value)} />)}</FilterRow>
    {menu.isLoading && <Text style={{ color: colors.textMuted }}>Loading menu…</Text>}
    {menu.isError && <><Text style={{ color: colors.danger }}>Could not load the menu.</Text><PrimaryButton label="Retry" onPress={() => menu.refetch()} /></>}
    {!menu.isLoading && !menu.isError && filtered.length === 0 && <Text style={{ color: colors.textMuted }}>No dishes match those filters.</Text>}
    {filtered.map((item) => <MenuItemCard key={item.id} item={item} />)}
  </Screen>;
}

function categoryOptions(items: MenuItem[]) {
  const unique = new Map<string, string>();
  items.forEach((item) => { if (item.category) unique.set(item.category.slug, item.category.name); });
  return [...unique.entries()].map(([slug, name]) => ({ slug, name }));
}

function filterAndSortMenu(input: { items: MenuItem[]; search: string; categorySlug: string | null; availability: AvailabilityFilter; sort: SortMode }) {
  const term = input.search.trim().toLocaleLowerCase();
  return input.items.filter((item) => matchesMenuItem(item, term, input.categorySlug, input.availability)).sort((left, right) => compareMenuItems(left, right, input.sort));
}

function matchesMenuItem(item: MenuItem, term: string, category: string | null, availability: AvailabilityFilter) {
  const categoryMatch = !category || item.category?.slug === category;
  const availabilityMatch = availability === "all" || item.is_available === (availability === "available");
  const searchMatch = !term || [item.name, item.description, item.category?.name || "", ...item.ingredients].some((value) => value.toLocaleLowerCase().includes(term));
  return categoryMatch && availabilityMatch && searchMatch;
}

function compareMenuItems(left: MenuItem, right: MenuItem, mode: SortMode) {
  if (mode === "price-low") return left.price_cents - right.price_cents;
  if (mode === "price-high") return right.price_cents - left.price_cents;
  if (mode === "name") return left.name.localeCompare(right.name);
  return Number(right.is_featured) - Number(left.is_featured) || left.name.localeCompare(right.name);
}

function FilterRow({ children }: PropsWithChildren) { const { theme } = useTheme(); return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>{children}</View>; }

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={{ backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm }}>
    <Text style={{ color: active ? colors.primaryText : colors.text, fontFamily: theme.typography.heading }}>{label}</Text>
  </Pressable>;
}
