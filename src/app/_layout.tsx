import "../../global.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Archivo_600SemiBold,
  Archivo_700Bold,
  useFonts,
} from "@expo-google-fonts/archivo";
import {
  DMSans_400Regular,
  DMSans_600SemiBold,
} from "@expo-google-fonts/dm-sans";
import { Stack } from "expo-router";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { FavoritesSync } from "@/features/favorites/FavoritesSync";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { tokens } from "@/theme/tokens";
import { isSupabaseConfigured } from "@/lib/supabase";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Archivo_600SemiBold,
    Archivo_700Bold,
    DMSans_400Regular,
    DMSans_600SemiBold,
  });

  if (!isSupabaseConfigured) {
    return <View style={{ flex: 1, justifyContent: "center", padding: tokens.spacing.xl, backgroundColor: tokens.colors.light.background }}>
      <Text style={{ color: tokens.colors.light.text, fontFamily: tokens.typography.display, fontSize: tokens.spacing.xl }}>SHISA configuration required</Text>
      <Text style={{ color: tokens.colors.light.textMuted }}>Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY in the app environment, then restart.</Text>
    </View>;
  }

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: tokens.colors.light.background,
        }}
      >
        <ActivityIndicator color={tokens.colors.light.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <FavoritesSync />
            <Stack screenOptions={{ headerShown: false }} />
          </QueryClientProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
