import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Screen } from "@/components/ui/Screen";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { HomeHighlights } from "@/components/menu/HomeHighlights";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { useFavorites } from "@/features/favorites/useFavorites";
import { getCustomerPopularMenuIds } from "@/features/menu/discoveryService";
import { getMenuItems } from "@/features/menu/menuService";
import { getCustomerOrders, type CustomerOrder } from "@/features/orders/customerOrderService";
import { reorder } from "@/features/orders/customerOrderService";
import type { MenuItem } from "@/lib/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function HomeScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { ids: favoriteIds, isError: favoritesError, syncError } = useFavorites();
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  const [reorderNotice, setReorderNotice] = useState("");
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const orders = useQuery({ queryKey: ["orders", session?.user.id], enabled: Boolean(session && isSupabaseConfigured), queryFn: () => getCustomerOrders(session?.user.id || "") });
  const popular = useQuery({ queryKey: ["customer-popularity", session?.user.id], enabled: Boolean(session && isSupabaseConfigured), queryFn: () => getCustomerPopularMenuIds(session?.user.id || "") });
  const quickReorder = useMutation({ mutationFn: (orderId: string) => reorder(orderId), onSuccess: (result) => setReorderNotice(makeReorderMessage(result.added, result.skipped, result.changed, result.issues.length > 0)), onError: () => setReorderNotice("Could not prepare that reorder. Check your connection.") });
  const available = useMemo(() => (menu.data || []).filter((item) => item.is_available), [menu.data]);
  const featured = available.filter((item) => item.is_featured).slice(0, 4);
  const favoriteItems = useMemo(() => available.filter((item) => favoriteIds.includes(item.id)).slice(0, 4), [available, favoriteIds]);
  const popularItems = useMemo(() => orderedItems(available, popular.data || []), [available, popular.data]);
  const recentOrders = orders.data?.slice(0, 2) || [];
  const categories = [...new Map(available.filter((item) => item.category).map((item) => [item.category!.slug, item.category!])).values()];

  return <Screen>
    <View style={{ backgroundColor: colors.primary, borderRadius: theme.radius.lg, padding: theme.spacing.xl, gap: theme.spacing.md }}>
      <Text style={{ color: colors.primaryText, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl, maxWidth: theme.spacing.xxl * 9 }}>Fire. Flavor. No apologies.</Text>
      <Pressable onPress={() => router.push("/(customer)/menu")} style={{ alignSelf: "flex-start", backgroundColor: colors.accent, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm }}><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>Browse the menu</Text></Pressable>
    </View>
    <HomeHighlights />
    <View style={{ gap: theme.spacing.xs }}><Text style={sectionStyle(theme, colors.text)}>Find your flame</Text><Text style={{ color: colors.textMuted }}>Straight from the grill, made for your table.</Text></View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>{categories.map((category) => <Pressable key={category.id} onPress={() => router.push({ pathname: "/(customer)/menu", params: { category: category.slug } })} style={{ paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{category.name}</Text></Pressable>)}</View>
    {menu.isLoading && <Text style={{ color: colors.textMuted }}>Loading menu…</Text>}
    {menu.isError && <><Text style={{ color: colors.danger }}>Could not load the menu.</Text><PrimaryButton label="Retry" onPress={() => menu.refetch()} /></>}
    {favoritesError && <Text style={{ color: colors.danger }}>Could not load account favourites.</Text>}
    {syncError && <Text style={{ color: colors.danger }}>Some guest favourites still need to sync from this device.</Text>}
    {popular.isError && <Text style={{ color: colors.danger }}>Could not calculate your most ordered dishes.</Text>}
    {popularItems.length > 0 && <MenuCollection title="Popular with you" caption="Ranked by the items you have ordered most." items={popularItems} />}
    {featured.length > 0 && <MenuCollection title="House favorites" caption="Featured dishes selected by the SHISA team." items={featured} />}
    {favoriteItems.length > 0 && <MenuCollection title="Your favourites" caption="Saved dishes, ready when you are." items={favoriteItems} />}
    {session && <View style={{ gap: theme.spacing.md }}>
      <Text style={sectionStyle(theme, colors.text)}>Order again</Text>
      {orders.isLoading && <Text style={{ color: colors.textMuted }}>Loading your recent orders…</Text>}
      {orders.isError && <Text style={{ color: colors.danger }}>Could not load your past orders.</Text>}
      {recentOrders.map((order) => <RecentOrder key={order.id} order={order} onReorder={() => quickReorder.mutate(order.id)} pending={quickReorder.isPending} />)}
      {!orders.isLoading && recentOrders.length === 0 && <Text style={{ color: colors.textMuted }}>Your past orders will appear here.</Text>}
      {reorderNotice ? <Text style={{ color: colors.textMuted }}>{reorderNotice}</Text> : null}
      {reorderNotice ? <PrimaryButton label="Review cart" onPress={() => router.push("/cart")} /> : null}
      {recentOrders.length > 0 && <Pressable onPress={() => router.push("/(customer)/orders")}><Text style={{ color: colors.primary, fontFamily: theme.typography.heading }}>View order history</Text></Pressable>}
    </View>}
    {!menu.isLoading && featured.length === 0 && popularItems.length === 0 && <Text style={{ color: colors.textMuted }}>Explore the menu for today’s dishes.</Text>}
  </Screen>;
}

function orderedItems(items: MenuItem[], ids: string[]) {
  return ids.map((id) => items.find((item) => item.id === id)).filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function MenuCollection({ title, caption, items }: { title: string; caption: string; items: MenuItem[] }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <View style={{ gap: theme.spacing.sm }}><View><Text style={sectionStyle(theme, colors.text)}>{title}</Text><Text style={{ color: colors.textMuted }}>{caption}</Text></View>{items.map((item) => <MenuItemCard key={item.id} item={item} />)}</View>;
}

function RecentOrder({ order, onReorder, pending }: { order: CustomerOrder; onReorder: () => void; pending: boolean }) {
  const { mode, theme } = useTheme(); const colors = theme.colors[mode];
  return <View style={{ padding: theme.spacing.md, borderRadius: theme.radius.md, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, gap: theme.spacing.sm }}><Text style={{ color: colors.text, fontFamily: theme.typography.heading }}>{order.order_number} · {formatDate(order.placed_at)}</Text><Text style={{ color: colors.textMuted }}>{order.status.replaceAll("_", " ")} · {order.fulfilment.replaceAll("_", " ")}</Text><PrimaryButton label={pending ? "Checking menu…" : "Reorder"} onPress={onReorder} disabled={pending} /></View>;
}

function makeReorderMessage(added: number, skipped: number, changed: number, hasIssues: boolean) {
  const result = [`${added} item line${added === 1 ? "" : "s"} added at current prices.`];
  if (changed) result.push(`${changed} line${changed === 1 ? " has" : "s have"} updated pricing.`);
  if (skipped) result.push(`${skipped} unavailable or changed line${skipped === 1 ? " was" : "s were"} skipped.`);
  if (hasIssues) result.push("Review the cart before checkout.");
  return result.join(" ");
}

function formatDate(value: string) { return new Date(value).toLocaleDateString(); }
function sectionStyle(theme: ReturnType<typeof useTheme>["theme"], color: string) { return { color, fontFamily: theme.typography.display, fontSize: theme.spacing.xl }; }
