import { Tabs, useRouter } from "expo-router";
import { ShoppingBag, Home, ListFilter, UserRound, Heart } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCartStore } from "@/features/cart/cartStore";
import { useTheme } from "@/theme/ThemeProvider";

export default function CustomerLayout() {
  const router = useRouter();
  const lines = useCartStore((state) => state.lines);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const insets = useSafeAreaInsets();
  const tabBarHeight = theme.spacing.xxl + theme.spacing.xl + insets.bottom;

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            height: tabBarHeight,
            paddingTop: theme.spacing.xs,
            paddingBottom: insets.bottom,
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color }) => <Home color={color} />,
          }}
        />
        <Tabs.Screen
          name="menu"
          options={{
            title: "Menu",
            tabBarIcon: ({ color }) => <ListFilter color={color} />,
          }}
        />
        <Tabs.Screen
          name="orders"
          options={{
            title: "Orders",
            tabBarIcon: ({ color }) => <ShoppingBag color={color} />,
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: "Favourites",
            tabBarIcon: ({ color }) => <Heart color={color} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ color }) => <UserRound color={color} />,
          }}
        />
        <Tabs.Screen name="order" options={{ href: null }} />
      </Tabs>
      {count > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/cart")}
          style={{
            position: "absolute",
            right: theme.spacing.lg,
            bottom: tabBarHeight + theme.spacing.sm,
            minWidth: 124,
            minHeight: 48,
            borderRadius: theme.radius.pill,
            backgroundColor: colors.primary,
            alignItems: "center",
            justifyContent: "center",
            ...theme.shadow.card,
          }}
        >
          <Text
            style={{
              color: colors.primaryText,
              fontFamily: "DMSans_600SemiBold",
            }}
          >
            View cart · {count}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
