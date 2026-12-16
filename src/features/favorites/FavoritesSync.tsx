import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/AuthProvider";
import { isSupabaseConfigured } from "@/lib/supabase";
import { mergeFavoriteIds, setFavorite } from "./favoritesService";
import { useGuestFavoritesStore } from "./guestFavoritesStore";

export function FavoritesSync() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const guestIds = useGuestFavoritesStore((state) => state.ids);
  const hasHydrated = useGuestFavoritesStore((state) => state.hasHydrated);
  const retryToken = useGuestFavoritesStore((state) => state.retryToken);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured || !hasHydrated || guestIds.length === 0) return;
    let active = true;
    mergeFavoriteIds(userId, guestIds).then(async () => {
      if (!active) return;
      const currentIds = useGuestFavoritesStore.getState().ids;
      const removedDuringSync = guestIds.filter((id) => !currentIds.includes(id));
      await Promise.all(removedDuringSync.map((id) => setFavorite(userId, id, false)));
      useGuestFavoritesStore.getState().removeSynced(guestIds);
      useGuestFavoritesStore.getState().setSyncError(false);
      await queryClient.invalidateQueries({ queryKey: ["favorites", userId] });
    }).catch(() => useGuestFavoritesStore.getState().setSyncError(true));
    return () => { active = false; };
  }, [guestIds, hasHydrated, queryClient, retryToken, userId]);

  return null;
}
