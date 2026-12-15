import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

export default function ProfileScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const { mode, theme, setMode } = useTheme();
  const colors = theme.colors[mode];

  if (!session) {
    return (
      <Screen>
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_700Bold",
            fontSize: 30,
          }}
        >
          Your profile
        </Text>
        <Text style={{ color: colors.textMuted }}>
          Sign in to save favourites, addresses and order history.
        </Text>
        <PrimaryButton
          label="Sign in or register"
          onPress={() => router.push("/auth")}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 30,
        }}
      >
        Your profile
      </Text>
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.lg,
          gap: theme.spacing.sm,
        }}
      >
        <Text style={{ color: colors.textMuted }}>Signed in as</Text>
        <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>
          {session.user.email}
        </Text>
      </View>
      <Pressable
        onPress={() => setMode(mode === "light" ? "dark" : "light")}
        style={{
          backgroundColor: colors.surface,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.lg,
        }}
      >
        <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>
          Switch to {mode === "light" ? "dark" : "light"} theme
        </Text>
      </Pressable>
      <PrimaryButton label="Sign out" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
