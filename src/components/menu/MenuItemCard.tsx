import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { FavoriteButton } from "@/components/ui/FavoriteButton";
import type { MenuItem } from "@/lib/types";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export function MenuItemCard({ item }: { item: MenuItem }) {
  const router = useRouter();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const openDetails = () => router.push({ pathname: "/food/[id]", params: { id: item.id } });

  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.md, ...theme.shadow.card }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.md }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${formatCents(item.price_cents)}`}
          accessibilityState={{ disabled: !item.is_available }}
          disabled={!item.is_available}
          onPress={openDetails}
          style={{ flex: 1, flexDirection: "row", gap: theme.spacing.md, opacity: item.is_available ? 1 : 0.7 }}
        >
          {item.image_path ? (
            <Image
              source={{ uri: item.image_path }}
              contentFit="cover"
              accessibilityLabel={`${item.name} dish photo`}
              style={{ width: theme.spacing.xxl * 3, aspectRatio: 1, borderRadius: theme.radius.md }}
            />
          ) : (
            <View style={{ width: theme.spacing.xxl * 3, aspectRatio: 1, borderRadius: theme.radius.md, backgroundColor: colors.accent }} />
          )}
          <View style={{ flex: 1, justifyContent: "center", gap: theme.spacing.xs }}>
            <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold", fontSize: 18 }}>{item.name}</Text>
            <Text numberOfLines={2} style={{ color: colors.textMuted, fontFamily: "DMSans_400Regular" }}>{item.description}</Text>
            <Text style={{ color: colors.primary, fontFamily: "DMSans_600SemiBold" }}>{formatCents(item.price_cents)}</Text>
            {!item.is_available && <Text style={{ color: colors.danger, fontFamily: "DMSans_600SemiBold" }}>Temporarily unavailable</Text>}
          </View>
        </Pressable>
        <FavoriteButton menuItemId={item.id} />
      </View>
    </View>
  );
}
