import { Link, Slot, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const compactBreakpoint = 768;
const navigation = [
  { href: "/admin", label: "Overview" }, { href: "/admin/orders", label: "Orders" },
  { href: "/admin/kitchen", label: "Kitchen" }, { href: "/admin/menu", label: "Menu" },
  { href: "/admin/promotions", label: "Promotions" }, { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/settings", label: "Settings" },
] as const;

export default function AdminLayout() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const { width } = useWindowDimensions();
  const compact = width < compactBreakpoint;
  const [adminCheck, setAdminCheck] = useState<{ userId: string; isAdmin: boolean } | null>(null);
  const userId = session?.user.id;
  const admin = userId ? (adminCheck?.userId === userId ? adminCheck.isAdmin : null) : false;

  useEffect(() => {
    setAdminCheck(null);
    if (!userId || !isSupabaseConfigured) return;
    let active = true;
    supabase.from("user_roles").select("role").eq("user_id", userId).maybeSingle()
      .then(({ data, error }) => { if (active) setAdminCheck({ userId, isAdmin: !error && data?.role === "admin" }); });
    return () => { active = false; };
  }, [userId, loading]);

  if (loading || (userId && isSupabaseConfigured && admin === null)) return <LoadingState />;
  if (!admin) return <AccessDenied hasSession={Boolean(session)} onSignIn={() => router.push(session ? "/(customer)/profile" : "/auth")} />;
  return <AdminShell compact={compact}><Slot /></AdminShell>;
}

function LoadingState() {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}><ActivityIndicator color={colors.primary} /></View>;
}

function AccessDenied({ hasSession, onSignIn }: { hasSession: boolean; onSignIn: () => void }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: theme.spacing.lg, backgroundColor: colors.background, padding: theme.spacing.xl }}>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>Admin access required</Text>
    <Pressable onPress={onSignIn} style={{ backgroundColor: colors.primary, borderRadius: theme.radius.md, paddingHorizontal: theme.spacing.xl, paddingVertical: theme.spacing.md }}><Text style={{ color: colors.primaryText, fontFamily: theme.typography.heading }}>{hasSession ? "Return to profile" : "Sign in"}</Text></Pressable>
  </View>;
}

function AdminShell({ compact, children }: PropsWithChildren<{ compact: boolean }>) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  const nav = <>{navigation.map((item) => <Link key={item.href} href={item.href} style={{ color: colors.text, fontFamily: theme.typography.heading, paddingVertical: theme.spacing.sm }}>{item.label}</Link>)}</>;
  return <View style={{ flex: 1, backgroundColor: colors.background, flexDirection: compact ? "column" : "row" }}>
    {compact ? <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.sm }}><Text style={{ color: colors.primary, fontFamily: theme.typography.display, fontSize: theme.spacing.xl, paddingBottom: theme.spacing.xs }}>SHISA ADMIN</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.spacing.lg }}>{nav}</ScrollView></View>
      : <View style={{ width: 228, padding: theme.spacing.lg, borderRightWidth: 1, borderRightColor: colors.border, gap: theme.spacing.md, backgroundColor: colors.surface }}><Text style={{ color: colors.primary, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }}>SHISA ADMIN</Text>{nav}</View>}
    <View style={{ flex: 1, padding: compact ? theme.spacing.md : theme.spacing.xl }}><>{children}</></View>
  </View>;
}
