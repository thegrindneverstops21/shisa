import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminSettings() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("restaurant_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (!settings.data) return;
    setName(settings.data.name || "");
    setAddress(settings.data.address || "");
    setPhone(settings.data.contact_number || "");
  }, [settings.data]);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("restaurant_settings").upsert({
        id: 1,
        name,
        address,
        contact_number: phone,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings"] }),
  });

  return (
    <ScrollView contentContainerStyle={{ maxWidth: 520, gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Restaurant settings</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Restaurant name" placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={address} onChangeText={setAddress} placeholder="Address" placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={phone} onChangeText={setPhone} placeholder="Contact number" placeholderTextColor={colors.textMuted} keyboardType="phone-pad" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <Pressable onPress={() => save.mutate()} style={{ backgroundColor: colors.primary, borderRadius: theme.radius.md, alignItems: "center", padding: theme.spacing.md }}>
        <Text style={{ color: colors.primaryText, fontFamily: "DMSans_600SemiBold" }}>Save settings</Text>
      </Pressable>
    </ScrollView>
  );
}
