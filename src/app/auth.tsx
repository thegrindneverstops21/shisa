import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { z } from "zod";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const credentialsSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
const registrationSchema = z.object({
  name: z.string().trim().min(1, "Enter your first name."),
  surname: z.string().trim().min(1, "Enter your surname."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
});

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const themeState = useTheme();
  const colors = themeState.theme.colors[themeState.mode];
  const theme = themeState.theme;

  const submit = async () => {
    setError("");
    setNotice("");
    if (!isSupabaseConfigured) {
      setError("Add your Supabase environment values before signing in.");
      return;
    }
    const credentials = credentialsSchema.safeParse({
      email: email.trim().toLowerCase(),
      password,
    });
    if (!credentials.success) {
      setError(
        credentials.error.issues[0]?.message || "Check your sign-in details.",
      );
      return;
    }
    const registration =
      mode === "register"
        ? registrationSchema.safeParse({ name, surname, password })
        : null;
    if (registration && !registration.success) {
      setError(
        registration.error.issues[0]?.message ||
          "Check your registration details.",
      );
      return;
    }
    setLoading(true);
    try {
      if (mode === "register") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: credentials.data.email,
          password: credentials.data.password,
          options: {
            data: {
              name: registration?.data.name,
              surname: registration?.data.surname,
            },
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice("Check your email to confirm your account, then sign in.");
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: credentials.data.email,
          password: credentials.data.password,
        });
        if (signInError) throw signInError;
      }
      router.replace("/checkout");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Authentication failed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Text
        style={{
          color: colors.text,
          fontFamily: "Archivo_700Bold",
          fontSize: 30,
        }}
      >
        {mode === "login" ? "Welcome back" : "Create your SHISA account"}
      </Text>
      {mode === "register" && (
        <View style={{ gap: theme.spacing.sm }}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name"
            placeholderTextColor={colors.textMuted}
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: theme.radius.md,
              padding: theme.spacing.lg,
              color: colors.text,
            }}
          />
          <TextInput
            value={surname}
            onChangeText={setSurname}
            placeholder="Surname"
            placeholderTextColor={colors.textMuted}
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: theme.radius.md,
              padding: theme.spacing.lg,
              color: colors.text,
            }}
          />
        </View>
      )}
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="Email"
        placeholderTextColor={colors.textMuted}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.md,
          padding: theme.spacing.lg,
          color: colors.text,
        }}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Password"
        placeholderTextColor={colors.textMuted}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.md,
          padding: theme.spacing.lg,
          color: colors.text,
        }}
      />
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      {notice ? <Text style={{ color: colors.success }}>{notice}</Text> : null}
      <PrimaryButton
        label={mode === "login" ? "Sign in" : "Register"}
        onPress={submit}
        disabled={loading || !email || !password}
      />
      <Pressable
        onPress={() => {
          setMode(mode === "login" ? "register" : "login");
          setError("");
          setNotice("");
        }}
      >
        <Text
          style={{
            textAlign: "center",
            color: colors.primary,
            fontFamily: "DMSans_600SemiBold",
          }}
        >
          {mode === "login"
            ? "Create an account"
            : "Already have an account? Sign in"}
        </Text>
      </Pressable>
    </Screen>
  );
}
