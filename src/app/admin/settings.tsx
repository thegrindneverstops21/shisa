import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { OperationalSettings } from "@/components/admin/OperationalSettings";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminSettings() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("");
  const [acceptingOrders, setAcceptingOrders] = useState(true);
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [collectionEnabled, setCollectionEnabled] = useState(true);
  const [dineInEnabled, setDineInEnabled] = useState(true);
  const [saveError, setSaveError] = useState("");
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
    setDeliveryFee(String(settings.data.delivery_fee_cents / 100));
    setAcceptingOrders(settings.data.accepting_orders);
    setDeliveryEnabled(settings.data.delivery_enabled);
    setCollectionEnabled(settings.data.collection_enabled);
    setDineInEnabled(settings.data.dine_in_enabled);
  }, [settings.data]);
  const save = useMutation({
    mutationFn: async () => {
      const feeCents = Math.round(Number(deliveryFee) * 100);
      if (!name.trim() || !Number.isFinite(feeCents) || feeCents < 0) {
        throw new Error("Enter a restaurant name and valid delivery fee.");
      }
      const { error } = await supabase.from("restaurant_settings").upsert({
        id: 1,
        name,
        address,
        contact_number: phone,
        delivery_fee_cents: feeCents,
        accepting_orders: acceptingOrders,
        delivery_enabled: deliveryEnabled,
        collection_enabled: collectionEnabled,
        dine_in_enabled: dineInEnabled,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSaveError("");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["restaurant-settings"] });
    },
    onError: (error) => setSaveError(error instanceof Error ? error.message : "Could not save settings."),
  });

  return (
    <ScrollView contentContainerStyle={{ maxWidth: 520, gap: theme.spacing.lg }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 32 }}>Restaurant settings</Text>
      {settings.isLoading && <Text style={{ color: colors.textMuted }}>Loading settings...</Text>}
      {settings.isError && <Text style={{ color: colors.danger }}>Could not load settings.</Text>}
      <TextInput value={name} onChangeText={setName} placeholder="Restaurant name" placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={address} onChangeText={setAddress} placeholder="Address" placeholderTextColor={colors.textMuted} style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={phone} onChangeText={setPhone} placeholder="Contact number" placeholderTextColor={colors.textMuted} keyboardType="phone-pad" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <TextInput value={deliveryFee} onChangeText={setDeliveryFee} placeholder="Delivery fee in Rands" placeholderTextColor={colors.textMuted} keyboardType="decimal-pad" style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
      <SettingToggle label="Accept orders" value={acceptingOrders} onValueChange={setAcceptingOrders} />
      <SettingToggle label="Delivery" value={deliveryEnabled} onValueChange={setDeliveryEnabled} />
      <SettingToggle label="Collection" value={collectionEnabled} onValueChange={setCollectionEnabled} />
      <SettingToggle label="Dine-in" value={dineInEnabled} onValueChange={setDineInEnabled} />
      {saveError ? <Text style={{ color: colors.danger }}>{saveError}</Text> : null}
      <Pressable disabled={save.isPending} onPress={() => save.mutate()} style={{ backgroundColor: colors.primary, borderRadius: theme.radius.md, alignItems: "center", padding: theme.spacing.md, opacity: save.isPending ? 0.6 : 1 }}>
        <Text style={{ color: colors.primaryText, fontFamily: "DMSans_600SemiBold" }}>Save settings</Text>
      </Pressable>
      <OperationalSettings />
    </ScrollView>
  );

  function SettingToggle({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (value: boolean) => void }) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: colors.surface, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.lg }}>
        <Text style={{ color: colors.text }}>{label}</Text>
        <Switch value={value} onValueChange={onValueChange} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
    );
  }
}
