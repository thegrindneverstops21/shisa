import { useState } from "react";
import { Heart } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import { useFavorites } from "@/features/favorites/useFavorites";
import { useTheme } from "@/theme/ThemeProvider";

export function FavoriteButton({ menuItemId }: { menuItemId: string }) {
  const { ids, isLoading, toggle } = useFavorites();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const favorite = ids.includes(menuItemId);

  const handlePress = async () => {
    setPending(true);
    setError(false);
    try {
      await toggle(menuItemId);
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <View style={{ alignItems: "center" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={favorite ? "Remove from favourites" : "Add to favourites"}
        accessibilityState={{ checked: favorite, disabled: pending || isLoading }}
        disabled={pending || isLoading}
        onPress={handlePress}
        style={{ minWidth: theme.spacing.xxl + theme.spacing.md, minHeight: theme.spacing.xxl + theme.spacing.md, alignItems: "center", justifyContent: "center" }}
      >
        <Heart size={theme.spacing.xl} color={favorite ? colors.primary : colors.textMuted} fill={favorite ? colors.primary : "transparent"} />
      </Pressable>
      {error && <Text style={{ color: colors.danger, fontFamily: "DMSans_400Regular" }}>Could not save</Text>}
    </View>
  );
}
