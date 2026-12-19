import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { MenuItemCard } from "@/components/menu/MenuItemCard";
import { useAuth } from "@/features/auth/AuthProvider";
import { useFavorites } from "@/features/favorites/useFavorites";
import { getMenuItems } from "@/features/menu/menuService";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";
import { PrimaryButton } from "@/components/ui/PrimaryButton";

export default function FavoritesScreen() {
  const { session } = useAuth();
  const {
    ids,
    isLoading: favoritesLoading,
    isError: favoritesError,
    syncError,
    retrySync,
  } = useFavorites();
  const menu = useQuery({ queryKey: ["menu"], queryFn: getMenuItems });
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const items = useMemo(
    () => (menu.data || []).filter((item) => ids.includes(item.id)),
    [ids, menu.data],
  );
  const loading = menu.isLoading || favoritesLoading;

  return (
    <Screen>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 30,
        }}
      >
        Favourites
      </Text>
      {!session && (
        <Text style={{ color: colors.textMuted }}>
          Saved on this device. Sign in to keep them with your account.
        </Text>
      )}
      {session && !isSupabaseConfigured && (
        <Text style={{ color: colors.danger }}>
          Connect Supabase to load account favourites.
        </Text>
      )}
      {loading && (
        <Text style={{ color: colors.textMuted }}>Loading favourites...</Text>
      )}
      {(menu.isError || favoritesError) && (
        <Text style={{ color: colors.danger }}>
          Could not load all favourites.
        </Text>
      )}
      {syncError && (
        <View>
          <Text style={{ color: colors.danger }}>
            Guest favourites are still saved here, but have not synced to your
            account.
          </Text>
          <PrimaryButton label="Retry sync" onPress={retrySync} />
        </View>
      )}
      {!loading && !menu.isError && !favoritesError && items.length === 0 && (
        <Text style={{ color: colors.textMuted }}>
          Tap the heart on a dish to save it here.
        </Text>
      )}
      {items.map((item) => (
        <MenuItemCard key={item.id} item={item} />
      ))}
    </Screen>
  );
}
