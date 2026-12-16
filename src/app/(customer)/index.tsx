import { useQuery } from "@tanstack/react-query";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { getMenuItems } from "@/features/menu/menuService";
import { useTheme } from "@/theme/ThemeProvider";

export default function HomeScreen() {
  const router = useRouter();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const featured = (menu.data || []).filter((item) => item.is_featured && item.is_available);

  return (
    <Screen>
      <View
        style={{
          backgroundColor: colors.primary,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.xl,
          gap: theme.spacing.md,
        }}
      >
        <Text
          style={{
            color: colors.primaryText,
            fontFamily: "Archivo_700Bold",
            fontSize: 30,
            maxWidth: 280,
          }}
        >
          Fire. Flavor. No apologies.
        </Text>
        <Pressable
          onPress={() => router.push("/(customer)/menu")}
          style={{
            alignSelf: "flex-start",
            backgroundColor: colors.accent,
            borderRadius: theme.radius.pill,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.sm,
          }}
        >
          <Text
            style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
          >
            Browse the menu
          </Text>
        </Pressable>
      </View>

      <View>
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_700Bold",
            fontSize: 22,
          }}
        >
          House favorites
        </Text>
        <Text
          style={{
            color: colors.textMuted,
            fontFamily: "DMSans_400Regular",
            marginTop: theme.spacing.xs,
          }}
        >
          Handpicked from the menu.
        </Text>
      </View>

      {menu.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading menu...</Text>
      )}
      {menu.isError && (
        <Text style={{ color: colors.danger }}>Could not load the menu.</Text>
      )}
      {!menu.isLoading && !menu.isError && featured.length === 0 && (
        <Text style={{ color: colors.textMuted }}>No featured dishes yet.</Text>
      )}
      {featured.map((item) => <MenuItemCard key={item.id} item={item} />)}
    </Screen>
  );
}
