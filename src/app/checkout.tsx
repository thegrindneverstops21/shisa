import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCartStore } from "@/features/cart/cartStore";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

type Fulfilment = "delivery" | "collection" | "dine_in";

export default function CheckoutScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const lines = useCartStore((state) => state.lines);
  const clear = useCartStore((state) => state.clear);
  const [fulfilment, setFulfilment] = useState<Fulfilment>("collection");
  const [address, setAddress] = useState("");
  const [table, setTable] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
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
  const delivery = fulfilment === "delivery" ? 3500 : 0;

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
    setSubmitting(true);
    setError("");
    try {
      if (!isSupabaseConfigured) throw new Error("Supabase is not configured.");
      const idempotencyKey = `cart-${session.user.id}-${Date.now()}`;
      const { error: rpcError } = await supabase.rpc("place_order", {
        p_idempotency_key: idempotencyKey,
        p_fulfilment: fulfilment,
        p_delivery_address: fulfilment === "delivery" ? address : null,
        p_table_number: fulfilment === "dine_in" ? table : null,
        p_instructions: "",
        p_lines: lines.map((line) => ({
          menu_item_id: line.item.id,
          quantity: line.quantity,
          option_ids: line.optionIds,
          instructions: line.instructions,
        })),
      });
      if (rpcError) throw rpcError;
      clear();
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
          No real card details are collected.
        </Text>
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
        label={session ? "Place test order" : "Sign in to place order"}
        onPress={placeOrder}
        disabled={submitting || lines.length === 0}
      />
    </Screen>
  );
}
