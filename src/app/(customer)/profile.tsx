import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  getProfile,
  profileSchema,
  saveProfile,
  getSavedAddresses,
  addSavedAddress,
  deleteSavedAddress,
  type ProfileValues,
} from "@/features/profile/profileService";
import { getSavedPaymentMethods } from "@/features/payments/paymentService";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useTheme } from "@/theme/ThemeProvider";

const profileFormSchema = profileSchema.extend({
  email: z.email("Enter a valid email."),
});
type ProfileForm = ProfileValues & { email: string };
const blank: ProfileForm = {
  name: "",
  surname: "",
  contact_number: "",
  delivery_address: "",
  email: "",
};

export default function ProfileScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const { mode, theme, setMode } = useTheme();
  const colors = theme.colors[mode];
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const form = useForm<ProfileForm>({ defaultValues: blank });
  const deliveryAddress = form.watch("delivery_address");
  const profile = useQuery({
    queryKey: ["profile", userId],
    enabled: Boolean(userId && isSupabaseConfigured),
    queryFn: () => getProfile(userId || ""),
  });
  const addresses = useQuery({
    queryKey: ["saved-addresses", userId],
    enabled: Boolean(userId && isSupabaseConfigured),
    queryFn: getSavedAddresses,
  });
  const cards = useQuery({
    queryKey: ["payment-methods", userId],
    enabled: Boolean(userId && isSupabaseConfigured),
    queryFn: getSavedPaymentMethods,
  });

  useEffect(() => {
    if (profile.data)
      form.reset({
        ...profile.data,
        email: form.getValues("email") || session?.user.email || "",
      });
  }, [profile.data, session?.user.email, form]);

  const save = useMutation({
    mutationFn: async (values: ProfileForm) => {
      const { email, ...profileValues } = values;
      await saveProfile(userId || "", profileValues);
      if (email.trim().toLowerCase() !== session?.user.email?.toLowerCase()) {
        const { error: emailError } = await supabase.auth.updateUser({
          email: email.trim().toLowerCase(),
        });
        if (emailError) throw emailError;
        return "A confirmation link was sent to your new email address.";
      }
      return "Profile saved.";
    },
    onSuccess: async (message, values) => {
      queryClient.setQueryData(["profile", userId], {
        name: values.name,
        surname: values.surname,
        contact_number: values.contact_number,
        delivery_address: values.delivery_address,
      });
      setNotice(message);
      setError("");
      await queryClient.invalidateQueries({
        queryKey: ["saved-addresses", userId],
      });
    },
    onError: () =>
      setError(
        "Could not save your profile. Check your details and try again.",
      ),
  });

  const addAddress = useMutation({
    mutationFn: () =>
      addSavedAddress(
        addressLabel || "Home",
        form.getValues("delivery_address"),
      ),
    onSuccess: async () => {
      setAddressLabel("");
      setNotice("Address saved.");
      await queryClient.invalidateQueries({
        queryKey: ["saved-addresses", userId],
      });
    },
    onError: (caught) =>
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not save the address.",
      ),
  });
  const removeAddress = useMutation({
    mutationFn: deleteSavedAddress,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["saved-addresses", userId] }),
    onError: () => setError("Could not remove this address. Try again."),
  });

  const submit = form.handleSubmit((values) => {
    const parsed = profileFormSchema.safeParse(values);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message || "Check your profile details.",
      );
      return;
    }
    setError("");
    setNotice("");
    save.mutate(parsed.data);
  });
  const signOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError("Could not sign out. Try again.");
  };

  if (!session)
    return (
      <Screen>
        <Text style={titleStyle(theme, colors.text)}>Your profile</Text>
        <Text style={{ color: colors.textMuted }}>
          Sign in to manage your account.
        </Text>
        <PrimaryButton
          label="Sign in or register"
          onPress={() => router.push("/auth")}
        />
      </Screen>
    );

  const field = (
    name: keyof ProfileForm,
    label: string,
    keyboardType: "default" | "email-address" | "phone-pad" = "default",
    multiline = false,
  ) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field: control }) => (
        <ProfileInput
          label={label}
          value={control.value}
          onChangeText={control.onChange}
          onBlur={control.onBlur}
          keyboardType={keyboardType}
          multiline={multiline}
        />
      )}
    />
  );

  return (
    <Screen>
      <Text style={titleStyle(theme, colors.text)}>Your profile</Text>
      <Text style={{ color: colors.textMuted }}>
        Signed in as {session.user.email}
      </Text>
      {profile.isLoading && (
        <Text style={{ color: colors.textMuted }}>Loading profile…</Text>
      )}
      {!isSupabaseConfigured && (
        <Text style={{ color: colors.danger }}>
          Connect Supabase to manage your profile.
        </Text>
      )}
      {profile.isError && (
        <>
          <Text style={{ color: colors.danger }}>
            Could not load your profile.
          </Text>
          <PrimaryButton label="Retry" onPress={() => profile.refetch()} />
        </>
      )}
      {profile.data && (
        <View style={{ gap: theme.spacing.md }}>
          {field("name", "First name")}
          {field("surname", "Surname")}
          {field("email", "Email", "email-address")}
          {field("contact_number", "Contact number", "phone-pad")}
          {field("delivery_address", "Delivery address", "default", true)}
          {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
          {notice ? (
            <Text style={{ color: colors.success }}>{notice}</Text>
          ) : null}
          <PrimaryButton
            label={save.isPending ? "Saving…" : "Save profile"}
            onPress={submit}
            disabled={save.isPending}
          />
          <Text style={sectionStyle(theme, colors.text)}>Saved addresses</Text>
          <TextInput
            value={addressLabel}
            onChangeText={setAddressLabel}
            placeholder="Address label (optional)"
            placeholderTextColor={colors.textMuted}
            style={inputStyle(theme, colors)}
          />
          <PrimaryButton
            label="Save delivery address"
            onPress={() => addAddress.mutate()}
            disabled={addAddress.isPending || !deliveryAddress.trim()}
          />
          {addresses.isLoading && (
            <Text style={{ color: colors.textMuted }}>Loading addresses…</Text>
          )}
          {addresses.isError && (
            <Text style={{ color: colors.danger }}>
              Could not load saved addresses.
            </Text>
          )}
          {addresses.data?.length === 0 && (
            <Text style={{ color: colors.textMuted }}>
              No saved addresses yet.
            </Text>
          )}
          {addresses.data?.map((address) => (
            <View
              key={address.id}
              style={rowStyle(theme, colors.surface, colors.border)}
            >
              <Pressable
                style={{ flex: 1 }}
                onPress={() =>
                  form.setValue("delivery_address", address.line, {
                    shouldDirty: true,
                  })
                }
              >
                <Text
                  style={{
                    color: colors.text,
                    fontFamily: theme.typography.heading,
                  }}
                >
                  {address.label}
                  {address.is_default ? " · Default" : ""}
                </Text>
                <Text style={{ color: colors.textMuted }}>{address.line}</Text>
              </Pressable>
              <Pressable onPress={() => removeAddress.mutate(address.id)}>
                <Text style={{ color: colors.danger }}>Remove</Text>
              </Pressable>
            </View>
          ))}
          <Text style={sectionStyle(theme, colors.text)}>
            Saved test payment methods
          </Text>
          {cards.isLoading && (
            <Text style={{ color: colors.textMuted }}>
              Loading payment methods…
            </Text>
          )}
          {cards.isError && (
            <Text style={{ color: colors.danger }}>
              Could not load payment methods.
            </Text>
          )}
          {cards.data?.length === 0 && (
            <Text style={{ color: colors.textMuted }}>
              No saved test cards.
            </Text>
          )}
          {cards.data?.map((card) => (
            <View
              key={card.id}
              style={rowStyle(theme, colors.surface, colors.border)}
            >
              <Text
                style={{
                  color: colors.text,
                  fontFamily: theme.typography.body,
                }}
              >
                {card.brand} ending {card.last4}
                {card.is_default ? " · Default" : ""}
              </Text>
              <Text style={{ color: colors.textMuted }}>
                Expires {String(card.exp_month).padStart(2, "0")}/
                {card.exp_year}
              </Text>
            </View>
          ))}
        </View>
      )}
      <Pressable
        onPress={() => setMode(mode === "light" ? "dark" : "light")}
        style={rowStyle(theme, colors.surface, colors.border)}
      >
        <Text
          style={{ color: colors.text, fontFamily: theme.typography.heading }}
        >
          Switch to {mode === "light" ? "dark" : "light"} theme
        </Text>
      </Pressable>
      <PrimaryButton label="Sign out" onPress={signOut} />
    </Screen>
  );
}

function ProfileInput(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur: () => void;
  keyboardType: "default" | "email-address" | "phone-pad";
  multiline: boolean;
}) {
  const { theme, mode } = useTheme();
  const colors = theme.colors[mode];
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <Text
        style={{ color: colors.text, fontFamily: theme.typography.heading }}
      >
        {props.label}
      </Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        onBlur={props.onBlur}
        placeholder={props.label}
        placeholderTextColor={colors.textMuted}
        autoCapitalize={
          props.keyboardType === "email-address" ? "none" : "words"
        }
        keyboardType={props.keyboardType}
        multiline={props.multiline}
        style={{
          ...inputStyle(theme, colors),
          minHeight: props.multiline
            ? theme.spacing.xxl * 2
            : theme.spacing.xxl + theme.spacing.md,
          textAlignVertical: props.multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

function inputStyle(
  theme: ReturnType<typeof useTheme>["theme"],
  colors: { surface: string; border: string; text: string },
) {
  return {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    color: colors.text,
  };
}
function rowStyle(
  theme: ReturnType<typeof useTheme>["theme"],
  backgroundColor: string,
  borderColor: string,
) {
  return {
    backgroundColor,
    borderColor,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
  };
}
function titleStyle(
  theme: ReturnType<typeof useTheme>["theme"],
  color: string,
) {
  return {
    color,
    fontFamily: theme.typography.display,
    fontSize: theme.spacing.xxl,
  };
}
function sectionStyle(
  theme: ReturnType<typeof useTheme>["theme"],
  color: string,
) {
  return {
    color,
    fontFamily: theme.typography.heading,
    fontSize: theme.spacing.xl,
  };
}
