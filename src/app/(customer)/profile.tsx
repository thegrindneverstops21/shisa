import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { getProfile, profileSchema, saveProfile, type ProfileValues } from "@/features/profile/profileService";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const emptyProfile: ProfileValues = {
  name: "",
  surname: "",
  contact_number: "",
  delivery_address: "",
};

export default function ProfileScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const [values, setValues] = useState(emptyProfile);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { mode, theme, setMode } = useTheme();
  const colors = theme.colors[mode];
  const profile = useQuery({
    queryKey: ["profile", userId],
    enabled: Boolean(userId && isSupabaseConfigured),
    queryFn: () => userId ? getProfile(userId) : Promise.resolve(emptyProfile),
  });
  const save = useMutation({
    mutationFn: (next: ProfileValues) => saveProfile(userId || "", next),
    onSuccess: (_, next) => {
      queryClient.setQueryData(["profile", userId], next);
      setValues(next);
      setError("");
      setNotice("Profile saved.");
    },
    onError: () => setError("Could not save your profile. Try again."),
  });

  useEffect(() => {
    if (profile.data) setValues(profile.data);
  }, [profile.data]);

  const update = (field: keyof ProfileValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setNotice("");
  };
  const saveChanges = () => {
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check your profile details.");
      return;
    }
    save.mutate(parsed.data);
  };
  const signOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError("Could not sign out. Try again.");
  };

  if (!session) {
    return (
      <Screen>
        <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 30 }}>Your profile</Text>
        <Text style={{ color: colors.textMuted }}>Sign in to save your details and sync favourites across devices.</Text>
        <PrimaryButton label="Sign in or register" onPress={() => router.push("/auth")} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 30 }}>Your profile</Text>
      <Text style={{ color: colors.textMuted }}>Signed in as {session.user.email}</Text>
      {!isSupabaseConfigured && <Text style={{ color: colors.danger }}>Connect Supabase to save profile details.</Text>}
      {profile.isLoading && <Text style={{ color: colors.textMuted }}>Loading profile...</Text>}
      {profile.isError && <Text style={{ color: colors.danger }}>Could not load your profile details.</Text>}
      {profile.isError && <PrimaryButton label="Retry" onPress={() => profile.refetch()} />}
      {isSupabaseConfigured && !profile.isLoading && !profile.isError && (
        <View style={{ gap: theme.spacing.md }}>
          <ProfileInput label="First name" value={values.name} onChangeText={(value) => update("name", value)} />
          <ProfileInput label="Surname" value={values.surname} onChangeText={(value) => update("surname", value)} />
          <ProfileInput label="Contact number" value={values.contact_number} onChangeText={(value) => update("contact_number", value)} keyboardType="phone-pad" />
          <ProfileInput label="Delivery address" value={values.delivery_address} onChangeText={(value) => update("delivery_address", value)} multiline />
          {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
          {notice ? <Text style={{ color: colors.success }}>{notice}</Text> : null}
          <PrimaryButton label={save.isPending ? "Saving..." : "Save profile"} onPress={saveChanges} disabled={save.isPending || profile.isLoading} />
        </View>
      )}
      <Pressable
        onPress={() => setMode(mode === "light" ? "dark" : "light")}
        style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg }}
      >
        <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>
          Switch to {mode === "light" ? "dark" : "light"} theme
        </Text>
      </Pressable>
      <PrimaryButton label="Sign out" onPress={signOut} />
    </Screen>
  );
}

function ProfileInput({
  label,
  value,
  onChangeText,
  keyboardType,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: "default" | "phone-pad";
  multiline?: boolean;
}) {
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        multiline={multiline}
        style={{
          minHeight: theme.spacing.xxl + theme.spacing.md,
          textAlignVertical: multiline ? "top" : "center",
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: theme.radius.md,
          padding: theme.spacing.md,
          color: colors.text,
          fontFamily: "DMSans_400Regular",
        }}
      />
    </View>
  );
}
