import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { getCustomizationGroups, getMenuItems } from "@/features/menu/menuService";
import { useCartStore } from "@/features/cart/cartStore";
import { formatCents } from "@/lib/format";
import type { CustomizationOption } from "@/lib/types";
import { useTheme } from "@/theme/ThemeProvider";

export default function FoodDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const item = menu.data?.find((candidate) => candidate.id === id);
  const groups = useQuery({
    queryKey: ["customizations", id],
    queryFn: () => getCustomizationGroups(id),
    enabled: Boolean(id && item),
  });
  const add = useCartStore((state) => state.add);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const selectedOptions = useMemo(
    () => (groups.data || []).flatMap((group) => group.options.filter((option) => (selected[group.id] || []).includes(option.id))),
    [groups.data, selected],
  );

  if (menu.isLoading) return <Screen><Text style={{ color: colors.textMuted }}>Loading...</Text></Screen>;
  if (!item || !item.is_available) return <Screen><Text style={{ color: colors.danger }}>This item is unavailable.</Text></Screen>;

  const total = item.price_cents + selectedOptions.reduce((sum, option) => sum + option.price_cents, 0);
  const choose = (groupId: string, option: CustomizationOption, max: number) => {
    setError("");
    setSelected((current) => {
      const currentIds = current[groupId] || [];
      if (currentIds.includes(option.id)) return { ...current, [groupId]: currentIds.filter((id) => id !== option.id) };
      return { ...current, [groupId]: max <= 1 ? [option.id] : [...currentIds, option.id].slice(0, max) };
    });
  };
  const handleAdd = () => {
    const missing = (groups.data || []).find((group) => (selected[group.id] || []).length < Math.max(group.min_selections, group.is_required ? 1 : 0));
    if (missing) {
      setError(`Choose at least ${missing.min_selections} option${missing.min_selections === 1 ? "" : "s"} for ${missing.name}.`);
      return;
    }
    add(item, selectedOptions, instructions);
    router.push("/cart");
  };

  return (
    <Screen>
      <View style={{ minHeight: 220, borderRadius: theme.radius.lg, backgroundColor: colors.accent, justifyContent: "flex-end", padding: theme.spacing.xl }}>
        <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 34 }}>{item.name}</Text>
      </View>
      <Text style={{ color: colors.primary, fontFamily: "Archivo_700Bold", fontSize: 24 }}>{formatCents(total)}</Text>
      <Text style={{ color: colors.text, fontFamily: "DMSans_400Regular", lineHeight: 24 }}>{item.description}</Text>
      <Text style={{ color: colors.textMuted, fontFamily: "DMSans_400Regular" }}>{item.ingredients.join(" · ")}</Text>

      {groups.isLoading && <Text style={{ color: colors.textMuted }}>Loading options...</Text>}
      {groups.isError && <Text style={{ color: colors.danger }}>Could not load customisation options.</Text>}
      {(groups.data || []).map((group) => (
        <View key={group.id} style={{ gap: theme.spacing.sm }}>
          <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold", fontSize: 20 }}>{group.name}</Text>
          <Text style={{ color: colors.textMuted, fontFamily: "DMSans_400Regular" }}>
            {Math.max(group.min_selections, group.is_required ? 1 : 0) > 0 ? `Choose at least ${Math.max(group.min_selections, group.is_required ? 1 : 0)}` : "Optional"}{group.max_selections > 1 ? ` · up to ${group.max_selections}` : ""}
          </Text>
          {group.options.map((option) => {
            const active = (selected[group.id] || []).includes(option.id);
            return (
              <Pressable key={option.id} onPress={() => choose(group.id, option, group.max_selections)} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md }}>
                <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>{active ? "✓  " : "○  "}{option.name}</Text>
                <Text style={{ color: colors.textMuted }}>{option.price_cents > 0 ? `+${formatCents(option.price_cents)}` : "Included"}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <TextInput value={instructions} onChangeText={setInstructions} placeholder="Kitchen notes (optional)" placeholderTextColor={colors.textMuted} multiline style={{ minHeight: 72, textAlignVertical: "top", backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <PrimaryButton label={`Add to cart · ${formatCents(total)}`} onPress={handleAdd} disabled={groups.isLoading || groups.isError} />
    </Screen>
  );
}
