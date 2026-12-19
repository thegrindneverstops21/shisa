import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, Switch, Text, TextInput, View } from "react-native";
import { chooseAdminImage, uploadAdminImage } from "@/features/admin/assetService";
import { getHomeContent, saveHomeContent, type HomeContent } from "@/features/admin/homeContentService";
import { useTheme } from "@/theme/ThemeProvider";

const blank = { title: "", subtitle: "", kind: "banner" as const, image_path: null, category_slug: null, is_active: true, sort_order: 0, starts_at: null, ends_at: null };

export function HomeContentEditor() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const client = useQueryClient();
  const [draft, setDraft] = useState<Omit<HomeContent, "id"> & { id?: string }>(blank);
  const content = useQuery({ queryKey: ["admin-home-content"], queryFn: getHomeContent });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["admin-home-content"] });
    await client.invalidateQueries({ queryKey: ["home-content"] });
  };
  const save = useMutation({
    mutationFn: async () => {
      if ([draft.starts_at, draft.ends_at].some((date) => date && !Number.isFinite(Date.parse(date)))) throw new Error("Enter valid ISO dates with a timezone.");
      if (draft.starts_at && draft.ends_at && Date.parse(draft.starts_at) >= Date.parse(draft.ends_at)) throw new Error("End must be after start.");
      await saveHomeContent(draft);
    },
    onSuccess: async () => { setDraft(blank); await refresh(); },
  });
  const upload = useMutation({
    mutationFn: (file: File) => uploadAdminImage({ file, bucket: "restaurant-assets", folder: "home" }),
    onSuccess: (path) => setDraft((current) => ({ ...current, image_path: path })),
  });
  const toggle = useMutation({
    mutationFn: (item: HomeContent) => saveHomeContent({ ...item, is_active: !item.is_active }),
    onSuccess: refresh,
  });
  const fieldStyle = { color: colors.text, backgroundColor: colors.surface, padding: theme.spacing.md, borderRadius: theme.radius.md };
  return <View style={{ gap: theme.spacing.md }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Home banners and specials</Text>
    <TextInput value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder="Title" placeholderTextColor={colors.textMuted} style={fieldStyle} />
    <TextInput value={draft.subtitle} onChangeText={(subtitle) => setDraft({ ...draft, subtitle })} placeholder="Subtitle" placeholderTextColor={colors.textMuted} style={fieldStyle} />
    <View style={{ flexDirection: "row", gap: theme.spacing.md }}>
      {(["banner", "special"] as const).map((kind) => <Pressable key={kind} onPress={() => setDraft({ ...draft, kind })}><Text style={{ color: draft.kind === kind ? colors.primary : colors.textMuted }}>{kind}</Text></Pressable>)}
      <Text style={{ color: colors.text }}>Active</Text><Switch value={draft.is_active} onValueChange={(is_active) => setDraft({ ...draft, is_active })} />
    </View>
    <TextInput value={draft.category_slug || ""} onChangeText={(category_slug) => setDraft({ ...draft, category_slug: category_slug || null })} placeholder="Menu category slug (optional)" placeholderTextColor={colors.textMuted} style={fieldStyle} />
    <TextInput value={draft.starts_at || ""} onChangeText={(starts_at) => setDraft({ ...draft, starts_at: starts_at || null })} placeholder="Start ISO timestamp (optional)" placeholderTextColor={colors.textMuted} style={fieldStyle} />
    <TextInput value={draft.ends_at || ""} onChangeText={(ends_at) => setDraft({ ...draft, ends_at: ends_at || null })} placeholder="End ISO timestamp (optional)" placeholderTextColor={colors.textMuted} style={fieldStyle} />
    <TextInput value={String(draft.sort_order)} onChangeText={(value) => setDraft({ ...draft, sort_order: Number(value) || 0 })} keyboardType="number-pad" accessibilityLabel="Display order" style={fieldStyle} />
    <Pressable disabled={upload.isPending} onPress={() => chooseAdminImage((file) => upload.mutate(file))}><Text style={{ color: colors.primary }}>{draft.image_path ? "Replace image" : "Upload image"}</Text></Pressable>
    <Pressable disabled={save.isPending || upload.isPending} onPress={() => save.mutate()} style={{ backgroundColor: colors.primary, padding: theme.spacing.md, borderRadius: theme.radius.md }}><Text style={{ color: colors.primaryText }}>{draft.id ? "Save content" : "Create content"}</Text></Pressable>
    {draft.id && <Pressable onPress={() => setDraft(blank)}><Text style={{ color: colors.textMuted }}>Cancel editing</Text></Pressable>}
    {[save.error, upload.error, toggle.error, content.error].filter(Boolean).map((error, index) => <Text key={index} style={{ color: colors.danger }}>{error instanceof Error ? error.message : "Could not update home content."}</Text>)}
    {content.isLoading && <Text style={{ color: colors.textMuted }}>Loading home content...</Text>}
    {content.data?.map((item) => <View key={item.id} style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.md }}>
      <Text style={{ color: colors.text }}>{item.title} · {item.kind}</Text>
      <Pressable onPress={() => setDraft(item)}><Text style={{ color: colors.primary }}>Edit</Text></Pressable>
      <Pressable disabled={toggle.isPending} onPress={() => toggle.mutate(item)}><Text style={{ color: colors.primary }}>{item.is_active ? "Deactivate" : "Activate"}</Text></Pressable>
    </View>)}
  </View>;
}
