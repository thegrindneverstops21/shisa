import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import { getCustomizationGroups, getMenuItems } from "@/features/menu/menuService";
import { toggleOption, validateSelection, type CustomizationSelection } from "@/features/menu/customizationRules";
import { MAX_CART_LINE_QUANTITY, useCartStore } from "@/features/cart/cartStore";
import { formatCents } from "@/lib/format";
import type { CustomizationGroup } from "@/lib/types";
import { useTheme } from "@/theme/ThemeProvider";

export default function FoodDetailScreen() {
  const { id, editKey } = useLocalSearchParams<{ id: string; editKey?: string }>();
  const router = useRouter();
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const item = menu.data?.find((candidate) => candidate.id === id);
  const groups = useQuery({ queryKey: ["customizations", id], queryFn: () => getCustomizationGroups(id), enabled: Boolean(id && item) });
  const addQuantity = useCartStore((state) => state.addQuantity);
  const updateLine = useCartStore((state) => state.updateLine);
  const editLine = useCartStore((state) => state.lines.find((line) => line.key === editKey));
  const [selected, setSelected] = useState<CustomizationSelection>({});
  const [instructions, setInstructions] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [customizationOpen, setCustomizationOpen] = useState(false);
  const [error, setError] = useState("");
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const selectedOptions = useMemo(() => (groups.data || []).flatMap((group) => group.options.filter((option) => (selected[group.id] || []).includes(option.id))), [groups.data, selected]);
  const selectedIds = useMemo(() => new Set(Object.values(selected).flat()), [selected]);

  useEffect(() => {
    if (!editLine || !groups.data) return;
    const optionIds = new Set(editLine.optionIds);
    // Restore the saved draft after its asynchronous customization data arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelected(Object.fromEntries(groups.data.map((group) => [group.id, group.options.filter((option) => optionIds.has(option.id)).map((option) => option.id)])));
    setInstructions(editLine.instructions);
    setQuantity(editLine.quantity);
  }, [editLine?.key, groups.data]);

  if (menu.isLoading) return <Screen><Text style={{ color: colors.textMuted }}>Loading…</Text></Screen>;
  if (menu.isError) return <Screen><Text style={{ color: colors.danger }}>Could not load this dish.</Text><PrimaryButton label="Back to menu" onPress={() => router.back()} /></Screen>;
  if (!item || !item.is_available) return <Screen><Text style={{ color: colors.danger }}>This item is unavailable.</Text><PrimaryButton label="Back to menu" onPress={() => router.back()} /></Screen>;

  const total = item.price_cents + selectedOptions.reduce((sum, option) => sum + option.price_cents, 0);
  const choose = (optionId: string) => { const result = toggleOption(groups.data || [], selected, optionId); setSelected(result.selection); setError(result.error || ""); };
  const addToCart = () => {
    const selectionError = validateSelection(groups.data || [], selected);
    if (selectionError) { setError(selectionError); return; }
    if (editKey) {
      if (!editLine || !updateLine({ key: editKey, options: selectedOptions, instructions, quantity })) { setError("This edit would exceed the item quantity limit."); return; }
      router.replace("/cart"); return;
    }
    if (!addQuantity({ item, options: selectedOptions, instructions, quantity })) { setError("This item would exceed the quantity limit in your cart."); return; }
    router.push("/cart");
  };
  const optionGroups = <CustomizationGroups groups={groups.data || []} selected={selected} selectedIds={selectedIds} onToggle={choose} />;
  const complexOptions = (groups.data?.length || 0) >= 2;

  return <Screen>
    <View style={{ minHeight: theme.spacing.xxl * 7, borderRadius: theme.radius.lg, backgroundColor: colors.accent, justifyContent: "flex-end", overflow: "hidden" }}>
      {item.image_path && <Image source={{ uri: item.image_path }} contentFit="cover" accessibilityLabel={`${item.name} dish photo`} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />}
      <View style={{ backgroundColor: item.image_path ? colors.overlay : "transparent", padding: theme.spacing.xl }}><Text style={{ color: item.image_path ? colors.primaryText : colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }}>{item.name}</Text></View>
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: colors.primary, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>{formatCents(total)} each</Text><FavoriteButton menuItemId={item.id} /></View>
    <Text style={{ color: colors.text }}>{item.description}</Text><Text style={{ color: colors.textMuted }}>{item.ingredients.join(" · ")}</Text>
    {groups.isLoading && <Text style={{ color: colors.textMuted }}>Loading options…</Text>}
    {groups.isError && <Text style={{ color: colors.danger }}>Could not load customisation options.</Text>}
    {complexOptions ? <Pressable onPress={() => setCustomizationOpen(true)} style={{ padding: theme.spacing.lg, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md }}><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Customize your dish · {groups.data?.length} groups</Text><Text style={{ color: colors.textMuted }}>Choose options and extras</Text></Pressable> : optionGroups}
    <Modal visible={customizationOpen} transparent animationType="slide" onRequestClose={() => setCustomizationOpen(false)}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: colors.overlay }}>
        <View style={{ maxHeight: "88%", backgroundColor: colors.background, borderTopLeftRadius: theme.radius.lg, borderTopRightRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.lg }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>Customize dish</Text><Pressable onPress={() => setCustomizationOpen(false)}><Text style={{ color: colors.primary, fontFamily: theme.typography.heading }}>Done</Text></Pressable></View>
          <ScrollView contentContainerStyle={{ gap: theme.spacing.lg }}>{optionGroups}</ScrollView>
          <Text style={{ color: colors.primary, fontFamily: theme.typography.heading }}>Current price · {formatCents(total)} each</Text>
        </View>
      </View>
    </Modal>
    <QuantityControl value={quantity} onChange={setQuantity} />
    <TextInput value={instructions} onChangeText={setInstructions} placeholder="Kitchen notes (optional)" placeholderTextColor={colors.textMuted} multiline style={{ minHeight: theme.spacing.xxl * 2, textAlignVertical: "top", backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
    {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
    <PrimaryButton label={editKey ? `Save changes · ${formatCents(total * quantity)}` : `Add to cart · ${formatCents(total * quantity)}`} onPress={addToCart} disabled={groups.isLoading || groups.isError || Boolean(editKey && !editLine)} />
  </Screen>;
}

function CustomizationGroups({ groups, selected, selectedIds, onToggle }: { groups: CustomizationGroup[]; selected: CustomizationSelection; selectedIds: Set<string>; onToggle: (optionId: string) => void }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <View style={{ gap: theme.spacing.lg }}>{groups.map((group) => <View key={group.id} style={{ gap: theme.spacing.sm }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading, fontSize: theme.spacing.lg }}>{group.name}</Text>
    <Text style={{ color: colors.textMuted }}>{minSelections(group) ? `Choose at least ${minSelections(group)}` : "Optional"}{group.max_selections > 1 ? ` · up to ${group.max_selections}` : ""}</Text>
    {group.options.map((option) => {
      const active = (selected[group.id] || []).includes(option.id);
      const missingId = (option.depends_on_option_ids || []).find((requiredId) => !selectedIds.has(requiredId));
      const requirement = groups.flatMap((candidate) => candidate.options).find((candidate) => candidate.id === missingId);
      return <Pressable key={option.id} onPress={() => onToggle(option.id)} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: active ? colors.accent : colors.surface, borderColor: active ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md }}>
        <View><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{active ? "✓  " : "○  "}{option.name}</Text>{missingId ? <Text style={{ color: colors.textMuted }}>Requires {requirement?.name || "another option"} first</Text> : null}</View>
        <Text style={{ color: colors.textMuted }}>{option.price_cents ? `+${formatCents(option.price_cents)}` : "Included"}</Text>
      </Pressable>;
    })}
  </View>)}</View>;
}

function QuantityControl({ value, onChange }: { value: number; onChange: (quantity: number) => void }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: theme.spacing.xl }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" disabled={value <= 1} onPress={() => onChange(Math.max(1, value - 1))}><Text style={{ color: colors.primary, fontSize: theme.spacing.xl }}>−</Text></Pressable>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Quantity {value}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" disabled={value >= MAX_CART_LINE_QUANTITY} onPress={() => onChange(Math.min(MAX_CART_LINE_QUANTITY, value + 1))}><Text style={{ color: colors.primary, fontSize: theme.spacing.xl }}>+</Text></Pressable>
  </View>;
}

function minSelections(group: CustomizationGroup) { return Math.max(group.min_selections, group.is_required ? 1 : 0); }
