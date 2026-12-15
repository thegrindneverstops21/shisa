import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminPromotions() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const promotions = useQuery({
    queryKey: ["promotions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("promotions")
        .select("id,code,name,is_active")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      if (!code.trim() || !name.trim()) throw new Error("Enter a code and name.");
      const { error } = await supabase.from("promotions").insert({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        kind: "percent",
        percent: 10,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setCode("");
      setName("");
      queryClient.invalidateQueries({ queryKey: ["promotions"] });
    },
  });

  return (
    <ScrollView contentContainerStyle={{ maxWidth: 520, gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Promotions</Text>
      <TextInput value={code} onChangeText={setCode} placeholder="Code" placeholderTextColor={colors.textMuted} autoCapitalize="characters" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={name} onChangeText={setName} placeholder="Promotion name" placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <Pressable onPress={() => create.mutate()} style={{ backgroundColor: colors.primary, borderRadius: theme.radius.md, alignItems: "center", padding: theme.spacing.md }}>
        <Text style={{ color: colors.primaryText, fontFamily: "DMSans_600SemiBold" }}>Create 10% promotion</Text>
      </Pressable>
      {create.isError && <Text style={{ color: colors.danger }}>{create.error instanceof Error ? create.error.message : "Could not create promotion."}</Text>}
      {promotions.data?.map((promotion) => (
        <View key={promotion.id} style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, borderWidth: 1, borderColor: colors.border, padding: theme.spacing.lg }}>
          <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}>{promotion.code} · {promotion.name}</Text>
          <Text style={{ color: colors.textMuted }}>{promotion.is_active ? "Active" : "Inactive"}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
