import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { z } from "zod";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useCheckoutStore } from "@/features/checkout/checkoutStore";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const authSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
const registerSchema = authSchema.extend({
  name: z.string().trim().min(1, "Enter your first name.").max(80),
  surname: z.string().trim().min(1, "Enter your surname.").max(80),
  contact_number: z.string().trim().min(7, "Enter a valid contact number.").max(32),
  delivery_address: z.string().trim().min(5, "Enter your delivery address.").max(240),
  password: z.string().min(8, "Use at least 8 characters.")
    .regex(/[A-Z]/, "Include an uppercase letter.")
    .regex(/[a-z]/, "Include a lowercase letter.")
    .regex(/[0-9]/, "Include a number."),
});
type AuthFields = z.infer<typeof registerSchema>;
const defaults: AuthFields = { email: "", password: "", name: "", surname: "", contact_number: "", delivery_address: "" };

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const setAddress = useCheckoutStore((state) => state.setAddress);
  const { mode: themeMode, theme } = useTheme();
  const colors = theme.colors[themeMode];
  const form = useForm<AuthFields>({ defaultValues: defaults });

  const submit = form.handleSubmit(async (values) => {
    setMessage("");
    if (!isSupabaseConfigured) { setMessage("Add your Supabase settings before signing in."); return; }
    const parsed = (mode === "register" ? registerSchema : authSchema).safeParse(values);
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message || "Check your details."); return; }
    setBusy(true);
    try {
      if (mode === "register") {
        const registration = registerSchema.parse(values);
        const { data, error } = await supabase.auth.signUp({
          email: registration.email.trim().toLowerCase(), password: registration.password,
          options: { data: { name: registration.name.trim(), surname: registration.surname.trim(), contact_number: registration.contact_number.trim(), delivery_address: registration.delivery_address.trim() } },
        });
        if (error) throw error;
        if (!data.session) { setMessage("Account created. Confirm your email, then sign in to continue checkout."); return; }
        setAddress(registration.delivery_address.trim());
      } else {
        const credentials = authSchema.parse(values);
        const { error } = await supabase.auth.signInWithPassword({ email: credentials.email.trim().toLowerCase(), password: credentials.password });
        if (error) throw error;
      }
      router.replace("/checkout");
    } catch (error) {
      setMessage(authError(error));
    } finally { setBusy(false); }
  });

  const field = (name: keyof AuthFields, label: string, secure = false, keyboardType: "default" | "email-address" | "phone-pad" = "default") => (
    <Controller control={form.control} name={name} render={({ field: control }) => (
      <TextInput value={control.value} onChangeText={control.onChange} onBlur={control.onBlur}
        placeholder={label} placeholderTextColor={colors.textMuted} autoCapitalize={name === "email" || name === "password" || name === "contact_number" ? "none" : "words"}
        keyboardType={keyboardType} secureTextEntry={secure}
        style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text }} />
    )} />
  );

  return <Screen>
    <Text style={{ color: colors.text, fontFamily: theme.typography.display, fontSize: theme.spacing.xxl }}>{mode === "login" ? "Welcome back" : "Create your SHISA account"}</Text>
    <View style={{ gap: theme.spacing.sm }}>
      {mode === "register" && <>
        {field("name", "First name")}{field("surname", "Surname")}
        {field("contact_number", "Contact number", false, "phone-pad")}
        {field("delivery_address", "Delivery address")}
      </>}
      {field("email", "Email", false, "email-address")}{field("password", "Password", true)}
    </View>
    {message ? <Text style={{ color: colors.danger }}>{message}</Text> : null}
    <PrimaryButton label={busy ? "Please wait..." : mode === "login" ? "Sign in" : "Register"} onPress={submit} disabled={busy} />
    <Pressable onPress={() => { setMode(mode === "login" ? "register" : "login"); setMessage(""); form.clearErrors(); }}>
      <Text style={{ textAlign: "center", color: colors.primary, fontFamily: theme.typography.heading }}>{mode === "login" ? "Create an account" : "Already have an account? Sign in"}</Text>
    </Pressable>
  </Screen>;
}

function authError(error: unknown) {
  if (!(error instanceof Error)) return "Authentication failed. Check your details and try again.";
  if (/invalid login credentials/i.test(error.message)) return "Email or password is incorrect.";
  if (/already registered/i.test(error.message)) return "An account already uses this email. Sign in instead.";
  if (/password/i.test(error.message)) return "Password does not meet the account requirements.";
  return "We could not complete authentication. Check your connection and try again.";
}
