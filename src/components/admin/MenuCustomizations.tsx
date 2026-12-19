import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import {
  createCustomizationGroup,
  getEditableGroups,
  getOptionDependencies,
  saveCustomizationOption,
  setOptionDependency,
  updateCustomizationGroup,
} from "@/features/admin/menuCustomizationService";
import { customizationGroupRowSchema } from "@/features/menu/menuSchemas";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

type Group = ReturnType<typeof customizationGroupRowSchema.parse>;
type Option = NonNullable<Group["customization_options"]>[number];
type ThemeColors = { [Key in keyof ReturnType<typeof useTheme>["theme"]["colors"]["light"]]: string };
type ThemeShape = ReturnType<typeof useTheme>["theme"];

export function MenuCustomizations({ menuItemId }: { menuItemId: string }) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [minimum, setMinimum] = useState("0");
  const [maximum, setMaximum] = useState("1");
  const [required, setRequired] = useState(false);
  const groups = useQuery({
    queryKey: ["admin-customizations", menuItemId],
    queryFn: () => getEditableGroups(menuItemId),
  });
  const groupCreate = useMutation({
    mutationFn: () => createCustomizationGroup({
      menuItemId, name, required, minimum: Number(minimum), maximum: Number(maximum),
    }),
    onSuccess: async () => {
      setName("");
      await refreshCustomizations(queryClient, menuItemId);
    },
  });
  const optionIds = groups.data?.flatMap((group) => group.customization_options || []).map((option) => option.id) || [];
  const dependencies = useQuery({
    queryKey: ["admin-option-dependencies", menuItemId, optionIds],
    enabled: optionIds.length > 0,
    queryFn: () => getOptionDependencies(optionIds),
  });
  const allOptions = groups.data?.flatMap((group) => group.customization_options || []) || [];

  return (
    <View style={{ maxWidth: 760, gap: theme.spacing.md, marginTop: theme.spacing.md }}>
      <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold", fontSize: 20 }}>Customisation groups</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Group name" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        <TextInput value={minimum} onChangeText={setMinimum} keyboardType="number-pad" placeholder="Minimum" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
        <TextInput value={maximum} onChangeText={setMaximum} keyboardType="number-pad" placeholder="Maximum" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: colors.text }}>Required group</Text>
        <Switch value={required} onValueChange={setRequired} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
      <Pressable disabled={groupCreate.isPending} onPress={() => groupCreate.mutate()} style={buttonStyle(colors, theme)}>
        <Text style={{ color: colors.primaryText }}>Add group</Text>
      </Pressable>
      {groupCreate.isError && <Text style={{ color: colors.danger }}>{errorMessage(groupCreate.error)}</Text>}
      {groups.isLoading && <Text style={{ color: colors.textMuted }}>Loading customisation groups...</Text>}
      {groups.isError && <Text style={{ color: colors.danger }}>Could not load customisation groups.</Text>}
      {dependencies.isError && <Text style={{ color: colors.danger }}>Could not load option dependencies.</Text>}
      {groups.data?.map((group) => (
        <GroupEditor key={group.id} group={group} allOptions={allOptions} dependencies={dependencies.data || []} menuItemId={menuItemId} />
      ))}
    </View>
  );
}

function GroupEditor({ group, allOptions, dependencies, menuItemId }: {
  group: Group; allOptions: Option[]; dependencies: { option_id: string; depends_on_option_id: string }[]; menuItemId: string;
}) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState(group.name);
  const [minimum, setMinimum] = useState(String(group.min_selections));
  const [maximum, setMaximum] = useState(String(group.max_selections));
  const [required, setRequired] = useState(group.is_required);
  const [optionName, setOptionName] = useState("");
  const [optionPrice, setOptionPrice] = useState("0");
  const update = useMutation({
    mutationFn: () => updateCustomizationGroup({ id: group.id, name, required, minimum: Number(minimum), maximum: Number(maximum) }),
    onSuccess: () => refreshCustomizations(queryClient, menuItemId),
  });
  const addOption = useMutation({
    mutationFn: () => saveCustomizationOption({ groupId: group.id, name: optionName, priceCents: Math.round(Number(optionPrice) * 100), available: true }),
    onSuccess: async () => {
      setOptionName("");
      setOptionPrice("0");
      await refreshCustomizations(queryClient, menuItemId);
    },
  });

  return (
    <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>
      <TextInput value={name} onChangeText={setName} style={inputStyle(colors, theme)} />
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        <TextInput value={minimum} onChangeText={setMinimum} keyboardType="number-pad" placeholder="Minimum" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
        <TextInput value={maximum} onChangeText={setMaximum} keyboardType="number-pad" placeholder="Maximum" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: colors.text }}>Required</Text>
        <Switch value={required} onValueChange={setRequired} trackColor={{ true: colors.primary, false: colors.border }} />
      </View>
      <Pressable disabled={update.isPending} onPress={() => update.mutate()} style={buttonStyle(colors, theme)}><Text style={{ color: colors.primaryText }}>Save group</Text></Pressable>
      {update.isError && <Text style={{ color: colors.danger }}>{errorMessage(update.error)}</Text>}
      {(group.customization_options || []).map((option) => (
        <OptionEditor key={option.id} option={option} allOptions={allOptions} dependencies={dependencies} menuItemId={menuItemId} />
      ))}
      <TextInput value={optionName} onChangeText={setOptionName} placeholder="New option" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <TextInput value={optionPrice} onChangeText={setOptionPrice} keyboardType="decimal-pad" placeholder="Option price in Rands" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <Pressable disabled={addOption.isPending} onPress={() => addOption.mutate()} style={buttonStyle(colors, theme)}><Text style={{ color: colors.primaryText }}>Add option</Text></Pressable>
      {addOption.isError && <Text style={{ color: colors.danger }}>{errorMessage(addOption.error)}</Text>}
    </View>
  );
}

function OptionEditor({ option, allOptions, dependencies, menuItemId }: {
  option: Option; allOptions: Option[]; dependencies: { option_id: string; depends_on_option_id: string }[]; menuItemId: string;
}) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const queryClient = useQueryClient();
  const [name, setName] = useState(option.name);
  const [price, setPrice] = useState((option.price_cents / 100).toFixed(2));
  const save = useMutation({
    mutationFn: () => saveCustomizationOption({ id: option.id, groupId: option.group_id, name, priceCents: Math.round(Number(price) * 100), available: option.is_available }),
    onSuccess: () => refreshCustomizations(queryClient, menuItemId),
  });
  const toggleAvailability = useMutation({
    mutationFn: () => saveCustomizationOption({ id: option.id, groupId: option.group_id, name, priceCents: Math.round(Number(price) * 100), available: !option.is_available }),
    onSuccess: () => refreshCustomizations(queryClient, menuItemId),
  });
  const dependency = useMutation({
    mutationFn: (input: { requiredOptionId: string; enabled: boolean }) => setOptionDependency({ optionId: option.id, ...input }),
    onSuccess: () => refreshCustomizations(queryClient, menuItemId),
  });
  const possibleDependencies = allOptions.filter((candidate) => candidate.is_available && candidate.group_id !== option.group_id);

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: theme.spacing.sm, gap: theme.spacing.sm }}>
      <TextInput value={name} onChangeText={setName} placeholder="Option name" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="Price in Rands" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        <Pressable disabled={save.isPending} onPress={() => save.mutate()} style={buttonStyle(colors, theme)}><Text style={{ color: colors.primaryText }}>Save option</Text></Pressable>
        <Pressable disabled={toggleAvailability.isPending} onPress={() => toggleAvailability.mutate()} style={buttonStyle(colors, theme)}>
          <Text style={{ color: colors.primaryText }}>{option.is_available ? "Archive option" : "Restore option"}</Text>
        </Pressable>
      </View>
      <Text style={{ color: colors.textMuted }}>Depends on</Text>
      {possibleDependencies.map((candidate) => {
        const selected = dependencies.some((edge) => edge.option_id === option.id && edge.depends_on_option_id === candidate.id);
        return (
          <Pressable key={candidate.id} disabled={dependency.isPending} onPress={() => dependency.mutate({ requiredOptionId: candidate.id, enabled: !selected })}>
            <Text style={{ color: selected ? colors.primary : colors.text }}>{selected ? "✓ " : "○ "}{candidate.name}</Text>
          </Pressable>
        );
      })}
      {save.isError && <Text style={{ color: colors.danger }}>{errorMessage(save.error)}</Text>}
      {toggleAvailability.isError && <Text style={{ color: colors.danger }}>{errorMessage(toggleAvailability.error)}</Text>}
      {dependency.isError && <Text style={{ color: colors.danger }}>{errorMessage(dependency.error)}</Text>}
    </View>
  );
}

function inputStyle(colors: ThemeColors, theme: ThemeShape) {
  return { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md, color: colors.text };
}

function buttonStyle(colors: ThemeColors, theme: ThemeShape) {
  return { alignSelf: "flex-start" as const, backgroundColor: colors.primary, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm };
}

async function refreshCustomizations(queryClient: ReturnType<typeof useQueryClient>, menuItemId: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-customizations", menuItemId] }),
    queryClient.invalidateQueries({ queryKey: ["admin-option-dependencies", menuItemId] }),
    queryClient.invalidateQueries({ queryKey: ["customizations", menuItemId] }),
  ]);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Could not save customisation.";
}
