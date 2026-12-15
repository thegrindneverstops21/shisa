import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { getMenuItems } from "@/features/menu/menuService";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function HomeScreen() {
  const router = useRouter();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });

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
          Popular right now
        </Text>
        <Text
          style={{
            color: colors.textMuted,
            fontFamily: "DMSans_400Regular",
            marginTop: theme.spacing.xs,
          }}
        >
          Straight from the grill.
        </Text>
      </View>

      {menu.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading menu...</Text>
      )}
      {menu.isError && (
        <Text style={{ color: colors.danger }}>Could not load the menu.</Text>
      )}
      {menu.data?.map((item) => (
        <Pressable
          key={item.id}
          onPress={() =>
            router.push({ pathname: "/food/[id]", params: { id: item.id } })
          }
          style={{
            flexDirection: "row",
            backgroundColor: colors.surface,
            borderRadius: theme.radius.lg,
            overflow: "hidden",
            ...theme.shadow.card,
          }}
        >
          {item.image_path ? (
            <Image
              source={{ uri: item.image_path }}
              style={{ width: 112, aspectRatio: 1 }}
              contentFit="cover"
            />
          ) : (
            <View
              style={{
                width: 112,
                aspectRatio: 1,
                backgroundColor: colors.accent,
              }}
            />
          )}
          <View
            style={{
              flex: 1,
              padding: theme.spacing.lg,
              gap: theme.spacing.sm,
            }}
          >
            <Text
              style={{
                color: colors.text,
                fontFamily: "Archivo_600SemiBold",
                fontSize: 18,
              }}
            >
              {item.name}
            </Text>
            <Text
              numberOfLines={2}
              style={{
                color: colors.textMuted,
                fontFamily: "DMSans_400Regular",
              }}
            >
              {item.description}
            </Text>
            <Text
              style={{
                color: colors.primary,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              {formatCents(item.price_cents)}
            </Text>
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}
