import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { chooseAdminImage, uploadAdminImage } from "@/features/admin/assetService";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const hoursSchema = z.record(z.string(), z.object({ open: z.string(), close: z.string(), closed: z.boolean() }));
type Hours = z.infer<typeof hoursSchema>;
const emptyDay = { open: "09:00", close: "21:00", closed: false };

export function OperationalSettings() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const client = useQueryClient();
  const [hours, setHours] = useState<Hours | null>(null);
  const [notice, setNotice] = useState("");
  const settings = useQuery({ queryKey: ["settings"], queryFn: loadSettings });
  const currentHours = hours || hoursSchema.catch({}).parse(settings.data?.opening_hours || {});
  const save = useMutation({
    mutationFn: async () => {
      if (Object.values(currentHours).some((day) => !day.closed && (!validTime(day.open) || !validTime(day.close)))) {
        throw new Error("Use 24-hour times in HH:MM format.");
      }
      const { error } = await supabase.from("restaurant_settings").update({ opening_hours: currentHours }).eq("id", 1);
      if (error) throw new Error("Could not save opening hours.");
    },
    onSuccess: async () => { setNotice("Opening hours saved."); setHours(null); await client.invalidateQueries({ queryKey: ["settings"] }); await client.invalidateQueries({ queryKey: ["restaurant-settings"] }); },
    onError: (error) => setNotice(error.message),
  });
  const logo = useMutation({
    mutationFn: async (file: File) => {
      const path = await uploadAdminImage({ file, bucket: "restaurant-assets", folder: "logos" });
      const { error } = await supabase.from("restaurant_settings").update({ logo_path: path }).eq("id", 1);
      if (error) throw new Error("Could not save the logo.");
    },
    onSuccess: () => { setNotice("Logo saved."); void client.invalidateQueries({ queryKey: ["settings"] }); },
    onError: (error) => setNotice(error.message),
  });
  const updateDay = (day: string, patch: Partial<typeof emptyDay>) => {
    const week = Object.fromEntries(weekdays.map((name) => [name, currentHours[name] || emptyDay]));
    setHours({ ...week, [day]: { ...week[day], ...patch } });
  };
  return <View style={{ gap: theme.spacing.md }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Restaurant logo</Text>
    <Pressable onPress={() => chooseAdminImage((file) => logo.mutate(file))} disabled={logo.isPending} style={{ padding: theme.spacing.md, backgroundColor: colors.surface, borderRadius: theme.radius.md }}><Text style={{ color: colors.primary }}>Upload logo</Text></Pressable>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Opening hours</Text>
    {weekdays.map((day) => {
      const value = currentHours[day] || emptyDay;
      return <View key={day} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: theme.spacing.sm }}>
        <Text style={{ color: colors.text }}>{day}</Text>
        <TextInput value={value.open} onChangeText={(open) => updateDay(day, { open })} editable={!value.closed} accessibilityLabel={`${day} opening time`} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.sm }} />
        <TextInput value={value.close} onChangeText={(close) => updateDay(day, { close })} editable={!value.closed} accessibilityLabel={`${day} closing time`} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.sm }} />
        <Text style={{ color: colors.textMuted }}>Closed</Text><Switch value={value.closed} onValueChange={(closed) => updateDay(day, { closed })} />
      </View>;
    })}
    <Pressable disabled={save.isPending || settings.isLoading || settings.isError} onPress={() => { if (!hours) setHours(Object.fromEntries(weekdays.map((day) => [day, currentHours[day] || emptyDay]))); else save.mutate(); }} style={{ padding: theme.spacing.md, backgroundColor: colors.surface, borderRadius: theme.radius.md }}><Text style={{ color: colors.primary }}>{hours ? "Save opening hours" : "Confirm opening hours"}</Text></Pressable>
    {notice ? <Text style={{ color: colors.textMuted }}>{notice}</Text> : null}
    <DiningTables />
  </View>;
}

async function loadSettings() {
  const { data, error } = await supabase.from("restaurant_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  return data;
}

function validTime(value: string) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(value); }

function DiningTables() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const client = useQueryClient();
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const tables = useQuery({ queryKey: ["admin-tables"], queryFn: loadTables });
  const change = useMutation({
    mutationFn: async (input: { id?: string; label: string; active: boolean }) => {
      if (!input.label.trim()) throw new Error("Enter a table label.");
      const values = { label: input.label.trim(), is_active: input.active };
      const result = input.id ? await supabase.from("dining_tables").update(values).eq("id", input.id) : await supabase.from("dining_tables").insert(values);
      if (result.error) throw new Error("Could not save the dining table.");
    },
    onSuccess: () => { setLabel(""); setError(""); void client.invalidateQueries({ queryKey: ["admin-tables"] }); void client.invalidateQueries({ queryKey: ["active-dining-tables"] }); },
    onError: (caught) => setError(caught.message),
  });
  return <View style={{ gap: theme.spacing.sm }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Dining tables</Text>
    <TextInput value={label} onChangeText={setLabel} placeholder="Table label" placeholderTextColor={colors.textMuted} style={{ color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md }} />
    <Pressable disabled={change.isPending} onPress={() => change.mutate({ label, active: true })}><Text style={{ color: colors.primary }}>Add table</Text></Pressable>
    {tables.isLoading && <Text style={{ color: colors.textMuted }}>Loading tables...</Text>}
    {tables.isError && <Text style={{ color: colors.danger }}>Could not load tables.</Text>}
    {tables.data?.map((table) => <View key={table.id} style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: colors.text }}>{table.label}</Text><Pressable disabled={change.isPending} onPress={() => change.mutate({ id: table.id, label: table.label, active: !table.is_active })}><Text style={{ color: colors.primary }}>{table.is_active ? "Deactivate" : "Activate"}</Text></Pressable></View>)}
    {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
  </View>;
}

async function loadTables() {
  const { data, error } = await supabase.from("dining_tables").select("id,label,is_active").order("label");
  if (error) throw error;
  return data || [];
}
