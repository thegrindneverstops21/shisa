import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { contentImageUrl, getHomeContent, isCurrentContent } from "@/features/admin/homeContentService";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export function HomeHighlights() {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const router = useRouter();
  const content = useQuery({ queryKey: ["home-content"], queryFn: getHomeContent, enabled: isSupabaseConfigured });
  if (content.isError) return <Text style={{ color: colors.textMuted }}>Home specials are currently unavailable.</Text>;
  return <View style={{ gap: theme.spacing.md }}>
    {content.data?.filter((item) => isCurrentContent(item)).map((item) => <View key={item.id} style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, overflow: "hidden" }}>
      {item.image_path && <Image source={{ uri: contentImageUrl(item.image_path) }} contentFit="cover" style={{ width: "100%", height: theme.spacing.xxl * 5 }} />}
      <View style={{ padding: theme.spacing.lg, gap: theme.spacing.sm }}>
        <Text style={{ color: colors.textMuted }}>{item.kind === "special" ? "Special" : "From SHISA"}</Text>
        <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>{item.title}</Text>
        {item.subtitle && <Text style={{ color: colors.text }}>{item.subtitle}</Text>}
        {item.category_slug && <Pressable onPress={() => router.push({ pathname: "/(customer)/menu", params: { category: item.category_slug! } })}><Text style={{ color: colors.primary, fontFamily: theme.typography.heading }}>Explore category</Text></Pressable>}
      </View>
    </View>)}
  </View>;
}
