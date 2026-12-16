import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { useGuestFavoritesStore } from "./guestFavoritesStore";
import { getFavoriteIds, setFavorite } from "./favoritesService";
import { isSupabaseConfigured } from "@/lib/supabase";

export function useFavorites() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const guestIds = useGuestFavoritesStore((state) => state.ids);
  const hasHydrated = useGuestFavoritesStore((state) => state.hasHydrated);
  const syncError = useGuestFavoritesStore((state) => state.syncError);
  const retrySync = useGuestFavoritesStore((state) => state.retrySync);
  const toggleGuest = useGuestFavoritesStore((state) => state.toggle);
  const queryKey = ["favorites", userId] as const;
  const favorites = useQuery({
    queryKey,
    enabled: Boolean(userId && isSupabaseConfigured),
    queryFn: () => userId ? getFavoriteIds(userId) : Promise.resolve([]),
  });
  const ids = userId && isSupabaseConfigured
    ? [...new Set([...(favorites.data || []), ...guestIds])]
    : guestIds;

  const toggle = useCallback(async (menuItemId: string) => {
    if (!userId || !isSupabaseConfigured) {
      toggleGuest(menuItemId);
      return;
    }
    const previous = queryClient.getQueryData<string[]>(queryKey) || [];
    const favorite = !previous.includes(menuItemId);
    const next = favorite ? [...previous, menuItemId] : previous.filter((id) => id !== menuItemId);
    queryClient.setQueryData(queryKey, next);
    try {
      await setFavorite(userId, menuItemId, favorite);
    } catch (error) {
      queryClient.setQueryData(queryKey, previous);
      throw error;
    }
  }, [queryClient, queryKey, toggleGuest, userId]);

  return {
    ids,
    isLoading: userId ? favorites.isLoading : !hasHydrated,
    isError: Boolean(userId && favorites.isError),
    syncError: Boolean(userId && guestIds.length > 0 && syncError),
    retrySync,
    toggle,
  };
}
