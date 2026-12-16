import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { getCustomizationGroups, getMenuItems } from "@/features/menu/menuService";
import { toggleOption, validateSelection, type CustomizationSelection } from "@/features/menu/customizationRules";
import { useCartStore } from "@/features/cart/cartStore";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function FoodDetailScreen() {
  const { id, editKey } = useLocalSearchParams<{ id: string; editKey?: string }>();
  const router = useRouter();
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const item = menu.data?.find((candidate) => candidate.id === id);
  const groups = useQuery({
    queryKey: ["customizations", id],
    queryFn: () => getCustomizationGroups(id),
    enabled: Boolean(id && item),
  });
  const add = useCartStore((state) => state.add);
  const updateLine = useCartStore((state) => state.updateLine);
  const editLine = useCartStore((state) => state.lines.find((line) => line.key === editKey));
  const [selected, setSelected] = useState<CustomizationSelection>({});
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const selectedOptions = useMemo(
    () => (groups.data || []).flatMap((group) => group.options.filter((option) => (selected[group.id] || []).includes(option.id))),
    [groups.data, selected],
  );
  const selectedOptionIds = useMemo(() => new Set(Object.values(selected).flat()), [selected]);

  useEffect(() => {
    if (!editLine || !groups.data) return;
    const optionIds = new Set(editLine.optionIds);
    setSelected(Object.fromEntries(groups.data.map((group) => [
      group.id,
      group.options.filter((option) => optionIds.has(option.id)).map((option) => option.id),
    ])));
    setInstructions(editLine.instructions);
  }, [editLine?.key, groups.data]);

  if (menu.isLoading) return <Screen><Text style={{ color: colors.textMuted }}>Loading...</Text></Screen>;
  if (!item || !item.is_available) return <Screen><Text style={{ color: colors.danger }}>This item is unavailable.</Text></Screen>;

  const total = item.price_cents + selectedOptions.reduce((sum, option) => sum + option.price_cents, 0);
  const choose = (optionId: string) => {
    const result = toggleOption(groups.data || [], selected, optionId);
    setSelected(result.selection);
    setError(result.error || "");
  };
  const handleAdd = () => {
    const selectionError = validateSelection(groups.data || [], selected);
    if (selectionError) {
      setError(selectionError);
      return;
    }
    if (editKey) {
      if (!editLine || !updateLine(editKey, selectedOptions, instructions)) {
        setError("This edit would exceed the item quantity limit. Reduce another matching line first.");
        return;
      }
      router.replace("/cart");
      return;
    }
    if (!add(item, selectedOptions, instructions)) {
      setError("This item has reached the quantity limit.");
      return;
    }
    router.push("/cart");
  };

  return (
    <Screen>
      <View style={{ minHeight: theme.spacing.xxl * 7, borderRadius: theme.radius.lg, backgroundColor: colors.accent, justifyContent: "flex-end", overflow: "hidden" }}>
        {item.image_path && (
          <Image
            source={{ uri: item.image_path }}
            contentFit="cover"
            accessibilityLabel={`${item.name} dish photo`}
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
        )}
        <View style={{ backgroundColor: item.image_path ? colors.overlay : "transparent", padding: theme.spacing.xl }}>
          <Text style={{ color: item.image_path ? colors.primaryText : colors.text, fontFamily: "Archivo_700Bold", fontSize: 34 }}>{item.name}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: colors.primary, fontFamily: "Archivo_700Bold", fontSize: 24 }}>{formatCents(total)}</Text>
        <FavoriteButton menuItemId={item.id} />
      </View>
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
            const missingId = (option.depends_on_option_ids || []).find((optionId) => !selectedOptionIds.has(optionId));
            const requirement = groups.data?.flatMap((candidate) => candidate.options).find((candidate) => candidate.id === missingId);
            return (
              <Pressable key={option.id} onPress={() => choose(option.id)} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md }}>
                <View>
                  <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>{active ? "✓  " : "○  "}{option.name}</Text>
                  {missingId ? <Text style={{ color: colors.textMuted }}>Requires {requirement?.name || "another option"} first</Text> : null}
                </View>
                <Text style={{ color: colors.textMuted }}>{option.price_cents > 0 ? `+${formatCents(option.price_cents)}` : "Included"}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      <TextInput value={instructions} onChangeText={setInstructions} placeholder="Kitchen notes (optional)" placeholderTextColor={colors.textMuted} multiline style={{ minHeight: 72, textAlignVertical: "top", backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <PrimaryButton
        label={editKey ? `Save changes · ${formatCents(total)}` : `Add to cart · ${formatCents(total)}`}
        onPress={handleAdd}
        disabled={groups.isLoading || groups.isError || Boolean(editKey && !editLine)}
      />
    </Screen>
  );
}
