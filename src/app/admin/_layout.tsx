import { Link, Slot, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function AdminLayout() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const [adminCheck, setAdminCheck] = useState<{
    userId: string;
    isAdmin: boolean;
  } | null>(null);
  const userId = session?.user.id;
  const admin = userId
    ? adminCheck?.userId === userId
      ? adminCheck.isAdmin
      : null
    : false;

  useEffect(() => {
    if (loading) return;
    if (!userId || !isSupabaseConfigured) return;
    let active = true;
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (active) {
          setAdminCheck({ userId, isAdmin: !error && data?.role === "admin" });
        }
      });
    return () => {
      active = false;
    };
  }, [userId, loading]);

  if (loading || (userId && isSupabaseConfigured && admin === null)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!admin) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: theme.spacing.lg,
          backgroundColor: colors.background,
          padding: theme.spacing.xl,
        }}
      >
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_700Bold",
            fontSize: 24,
          }}
        >
          Admin access required
        </Text>
        <Pressable
          onPress={() => router.push(session ? "/(customer)/profile" : "/auth")}
          style={{
            backgroundColor: colors.primary,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.xl,
            paddingVertical: theme.spacing.md,
          }}
        >
          <Text
            style={{
              color: colors.primaryText,
              fontFamily: "DMSans_600SemiBold",
            }}
          >
            Sign in
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        backgroundColor: colors.background,
      }}
    >
      <View
        style={{
          width: 220,
          padding: theme.spacing.lg,
          borderRightWidth: 1,
          borderRightColor: colors.border,
          gap: theme.spacing.md,
          backgroundColor: colors.surface,
        }}
      >
        <Text
          style={{
            color: colors.primary,
            fontFamily: "Archivo_700Bold",
            fontSize: 24,
          }}
        >
          SHISA
        </Text>
        <Link
          href="/admin"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Overview
        </Link>
        <Link
          href="/admin/orders"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Orders
        </Link>
        <Link
          href="/admin/kitchen"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Kitchen
        </Link>
        <Link
          href="/admin/menu"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Menu
        </Link>
        <Link
          href="/admin/promotions"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Promotions
        </Link>
        <Link
          href="/admin/analytics"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Analytics
        </Link>
        <Link
          href="/admin/settings"
          style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
        >
          Settings
        </Link>
      </View>
      <View style={{ flex: 1, padding: theme.spacing.xl }}>
        <Slot />
      </View>
    </View>
  );
}
