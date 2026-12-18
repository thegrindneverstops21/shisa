import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCartStore } from "@/features/cart/cartStore";
import {
  useCheckoutStore,
  type Fulfilment,
} from "@/features/checkout/checkoutStore";
import { submitTestOrder } from "@/features/orders/orderService";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function CheckoutScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const lines = useCartStore((state) => state.lines);
  const getCheckoutKey = useCartStore((state) => state.getCheckoutKey);
  const clear = useCartStore((state) => state.clear);
  const fulfilment = useCheckoutStore((state) => state.fulfilment);
  const setFulfilment = useCheckoutStore((state) => state.setFulfilment);
  const address = useCheckoutStore((state) => state.address);
  const setAddress = useCheckoutStore((state) => state.setAddress);
  const table = useCheckoutStore((state) => state.table);
  const setTable = useCheckoutStore((state) => state.setTable);
  const resetCheckout = useCheckoutStore((state) => state.reset);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [testOutcome, setTestOutcome] = useState<"success" | "failure">(
    "success",
  );
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const settings = useQuery({
    queryKey: ["restaurant-settings"],
    enabled: isSupabaseConfigured,
    queryFn: async () => {
      const { data, error: settingsError } = await supabase
        .from("restaurant_settings")
        .select(
          "accepting_orders,delivery_enabled,collection_enabled,dine_in_enabled,delivery_fee_cents",
        )
        .eq("id", 1)
        .maybeSingle();
      if (settingsError) throw settingsError;
      return data;
    },
  });
  const subtotal = lines.reduce(
    (sum, line) =>
      sum +
      (line.item.price_cents +
        (line.options || []).reduce(
          (optionSum, option) => optionSum + option.price_cents,
          0,
        )) *
        line.quantity,
    0,
  );
  const delivery =
    fulfilment === "delivery" ? (settings.data?.delivery_fee_cents ?? 0) : 0;

  const placeOrder = async () => {
    if (!session) {
      router.push("/auth");
      return;
    }
    if (fulfilment === "delivery" && !address.trim()) {
      setError("Enter a delivery address.");
      return;
    }
    if (fulfilment === "dine_in" && !table.trim()) {
      setError("Enter your table number.");
      return;
    }
    if (!settings.data || settings.data.accepting_orders === false) {
      setError("Ordering is currently unavailable. Please try again later.");
      return;
    }
    if (!settings.data[`${fulfilment}_enabled`]) {
      setError("That fulfilment option is currently unavailable.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      if (!isSupabaseConfigured) throw new Error("Supabase is not configured.");
      const paymentStatus = await submitTestOrder({
        checkoutKey: getCheckoutKey(),
        fulfilment,
        address,
        table,
        lines,
        outcome: testOutcome,
      });
      if (paymentStatus === "failed") {
        setError("Test payment failed. Choose success to retry this order.");
        return;
      }
      clear();
      resetCheckout();
      router.replace("/(customer)/orders");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not place the order.",
      );
    } finally {
      setSubmitting(false);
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
        Checkout
      </Text>
      <Text
        style={{ color: colors.textMuted, fontFamily: "DMSans_600SemiBold" }}
      >
        Fulfilment
      </Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: theme.spacing.sm,
        }}
      >
        {(["delivery", "collection", "dine_in"] as Fulfilment[]).map(
          (option) => (
            <Pressable
              key={option}
              disabled={
                !settings.data?.[`${option}_enabled`] ||
                !settings.data.accepting_orders
              }
              onPress={() => setFulfilment(option)}
              style={{
                borderRadius: theme.radius.pill,
                borderWidth: 1,
                borderColor:
                  fulfilment === option ? colors.primary : colors.border,
                backgroundColor:
                  fulfilment === option ? colors.primary : colors.surface,
                paddingHorizontal: theme.spacing.lg,
                paddingVertical: theme.spacing.sm,
              }}
            >
              <Text
                style={{
                  color:
                    fulfilment === option ? colors.primaryText : colors.text,
                  fontFamily: "DMSans_600SemiBold",
                }}
              >
                {option === "dine_in"
                  ? "Dine-in"
                  : option[0].toUpperCase() + option.slice(1)}
              </Text>
            </Pressable>
          ),
        )}
      </View>
      {settings.isLoading && (
        <Text style={{ color: colors.textMuted }}>
          Checking fulfilment options...
        </Text>
      )}
      {settings.isError && (
        <Text style={{ color: colors.danger }}>
          Could not load fulfilment options.
        </Text>
      )}
      {fulfilment === "delivery" && (
        <TextInput
          value={address}
          onChangeText={setAddress}
          placeholder="Delivery address"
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
      )}
      {fulfilment === "dine_in" && (
        <TextInput
          value={table}
          onChangeText={setTable}
          placeholder="Table number"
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
      )}
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: theme.radius.lg,
          padding: theme.spacing.lg,
          gap: theme.spacing.sm,
        }}
      >
        <Text
          style={{
            color: colors.text,
            fontFamily: "Archivo_600SemiBold",
            fontSize: 18,
          }}
        >
          Test payment
        </Text>
        <Text style={{ color: colors.textMuted }}>
          No real card details are collected. Select a test result below.
        </Text>
        <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
          {(
            [
              ["success", "Simulate success"],
              ["failure", "Simulate failure"],
            ] as const
          ).map(([outcome, label]) => (
            <Pressable
              key={outcome}
              onPress={() => setTestOutcome(outcome)}
              style={{
                borderRadius: theme.radius.pill,
                borderWidth: 1,
                borderColor:
                  testOutcome === outcome ? colors.primary : colors.border,
                backgroundColor:
                  testOutcome === outcome ? colors.primary : colors.surface,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: theme.spacing.sm,
              }}
            >
              <Text
                style={{
                  color:
                    testOutcome === outcome ? colors.primaryText : colors.text,
                }}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: colors.textMuted }}>Subtotal</Text>
          <Text style={{ color: colors.text }}>{formatCents(subtotal)}</Text>
        </View>
        {delivery > 0 && (
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text style={{ color: colors.textMuted }}>Delivery</Text>
            <Text style={{ color: colors.text }}>{formatCents(delivery)}</Text>
          </View>
        )}
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text
            style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
          >
            Total
          </Text>
          <Text
            style={{
              color: colors.primary,
              fontFamily: "Archivo_700Bold",
              fontSize: 20,
            }}
          >
            {formatCents(subtotal + delivery)}
          </Text>
        </View>
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <PrimaryButton
        label={
          session
            ? testOutcome === "success"
              ? "Pay with test success"
              : "Try test failure"
            : "Sign in to place order"
        }
        onPress={placeOrder}
        disabled={submitting || lines.length === 0}
      />
    </Screen>
  );
}
