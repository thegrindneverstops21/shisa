import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { HomeContentEditor } from "@/components/admin/HomeContentEditor";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminPromotions() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"percent" | "fixed">("percent");
  const [amount, setAmount] = useState("");
  const [minimumOrder, setMinimumOrder] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [limit, setLimit] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const promotions = useQuery({
    queryKey: ["promotions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("promotions")
        .select("id,code,name,is_active,kind,percent,amount_cents,minimum_order_cents,usage_limit,starts_at,ends_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      const amountValue = Number(amount);
      const minimumCents = Math.round(Number(minimumOrder || 0) * 100);
      if (!code.trim() || !name.trim() || !Number.isFinite(amountValue) || amountValue <= 0 || !Number.isFinite(minimumCents) || minimumCents < 0) {
        throw new Error("Enter a code, name and valid discount amount.");
      }
      if (kind === "percent" && (!Number.isInteger(amountValue) || amountValue > 100)) {
        throw new Error("Percentage discount must be a whole number from 1 to 100.");
      }
      const usageLimit = limit ? Number(limit) : null;
      if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) throw new Error("Enter a positive whole-number usage limit.");
      if ([startsAt, endsAt].some((date) => date && !Number.isFinite(Date.parse(date)))) throw new Error("Enter valid ISO dates with a timezone.");
      if (startsAt && endsAt && Date.parse(startsAt) >= Date.parse(endsAt)) throw new Error("End must be after start.");
      const values = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        kind,
        percent: kind === "percent" ? amountValue : null,
        amount_cents: kind === "fixed" ? Math.round(amountValue * 100) : 0,
        minimum_order_cents: minimumCents,
        usage_limit: usageLimit, starts_at: startsAt || null, ends_at: endsAt || null,
      };
      const result = editingId ? await supabase.from("promotions").update(values).eq("id", editingId) : await supabase.from("promotions").insert({ ...values, is_active: true });
      const { error } = result;
      if (error) throw error;
    },
    onSuccess: () => {
      setCode("");
      setName("");
      setAmount("");
      setMinimumOrder("");
      setEditingId(null); setLimit(""); setStartsAt(""); setEndsAt("");
      queryClient.invalidateQueries({ queryKey: ["promotions"] });
    },
  });
  const toggleActive = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("promotions").update({ is_active: !active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["promotions"] }),
  });

  return (
    <ScrollView contentContainerStyle={{ maxWidth: 520, gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Promotions</Text>
      <TextInput value={code} onChangeText={setCode} placeholder="Code" placeholderTextColor={colors.textMuted} autoCapitalize="characters" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={name} onChangeText={setName} placeholder="Promotion name" placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        {(["percent", "fixed"] as const).map((value) => <Pressable key={value} onPress={() => setKind(value)} style={{ backgroundColor: kind === value ? colors.primary : colors.border, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm }}><Text style={{ color: kind === value ? colors.primaryText : colors.text }}>{value === "percent" ? "Percentage" : "Fixed amount"}</Text></Pressable>)}
      </View>
      <TextInput value={amount} onChangeText={setAmount} placeholder={kind === "percent" ? "Discount percent" : "Discount in Rands"} placeholderTextColor={colors.textMuted} keyboardType="decimal-pad" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={minimumOrder} onChangeText={setMinimumOrder} placeholder="Minimum order in Rands (optional)" placeholderTextColor={colors.textMuted} keyboardType="decimal-pad" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={limit} onChangeText={setLimit} placeholder="Usage limit (optional)" placeholderTextColor={colors.textMuted} keyboardType="number-pad" style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
      <TextInput value={startsAt} onChangeText={setStartsAt} placeholder="Start ISO timestamp (optional)" placeholderTextColor={colors.textMuted} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
      <TextInput value={endsAt} onChangeText={setEndsAt} placeholder="End ISO timestamp (optional)" placeholderTextColor={colors.textMuted} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
      <Pressable disabled={create.isPending} onPress={() => create.mutate()} style={{ backgroundColor: colors.primary, borderRadius: theme.radius.md, alignItems: "center", padding: theme.spacing.md, opacity: create.isPending ? 0.6 : 1 }}>
        <Text style={{ color: colors.primaryText, fontFamily: "DMSans_600SemiBold" }}>{editingId ? "Save promotion" : "Create promotion"}</Text>
      </Pressable>
      {editingId && <Pressable onPress={() => { setEditingId(null); setCode(""); setName(""); setAmount(""); setMinimumOrder(""); setLimit(""); setStartsAt(""); setEndsAt(""); }}><Text style={{ color: colors.primary }}>Cancel editing</Text></Pressable>}
      {create.isError && <Text style={{ color: colors.danger }}>{create.error instanceof Error ? create.error.message : "Could not create promotion."}</Text>}
      {promotions.isLoading && <Text style={{ color: colors.textMuted }}>Loading promotions...</Text>}
      {promotions.isError && <Text style={{ color: colors.danger }}>Could not load promotions.</Text>}
      {toggleActive.isError && <Text style={{ color: colors.danger }}>Could not update promotion status.</Text>}
      {!promotions.isLoading && promotions.data?.length === 0 && <Text style={{ color: colors.textMuted }}>No promotions yet.</Text>}
      {promotions.data?.map((promotion) => (
        <View key={promotion.id} style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: colors.border, padding: theme.spacing.lg }}>
          <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}>{promotion.code} · {promotion.name}</Text>
          <Text style={{ color: colors.textMuted }}>{promotion.kind === "percent" ? `${promotion.percent}% off` : `${formatCents(promotion.amount_cents)} off`} · minimum {formatCents(promotion.minimum_order_cents)} · {promotion.is_active ? "Active" : "Inactive"}</Text>
          <Pressable onPress={() => {
            setEditingId(promotion.id); setCode(promotion.code || ""); setName(promotion.name);
            setKind(promotion.kind === "fixed" ? "fixed" : "percent");
            setAmount(String(promotion.kind === "percent" ? promotion.percent : promotion.amount_cents / 100));
            setMinimumOrder(String(promotion.minimum_order_cents / 100)); setLimit(promotion.usage_limit ? String(promotion.usage_limit) : "");
            setStartsAt(promotion.starts_at || ""); setEndsAt(promotion.ends_at || "");
          }}><Text style={{ color: colors.primary }}>Edit promotion</Text></Pressable>
          <Pressable disabled={toggleActive.isPending} onPress={() => toggleActive.mutate({ id: promotion.id, active: promotion.is_active })} style={{ alignSelf: "flex-start", marginTop: theme.spacing.sm, backgroundColor: colors.border, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm }}><Text style={{ color: colors.text }}>{promotion.is_active ? "Deactivate" : "Activate"}</Text></Pressable>
        </View>
      ))}
      <HomeContentEditor />
    </ScrollView>
  );
}
