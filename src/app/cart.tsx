import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { MAX_CART_LINE_QUANTITY, useCartStore } from "@/features/cart/cartStore";
import { useCartValidation } from "@/features/cart/useCartValidation";
import { cartSubtotalCents } from "@/features/cart/cartPricing";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function CartScreen() {
  const router = useRouter();
  const { lines, locked, lastRemoved, setQuantity, remove, undoRemove, clear } = useCartStore();
  const [undoError, setUndoError] = useState("");
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const validation = useCartValidation(lines, !locked);
  const issuesByKey = new Map((validation.data || []).map((result) => [result.key, result.issues]));
  const hasCartIssues = (validation.data || []).some((result) => result.issues.length > 0);
  const canCheckout = locked || (!validation.isFetching && !validation.isError && !hasCartIssues && Boolean(validation.data));
  const subtotal = cartSubtotalCents(lines);
  const handleUndo = () => {
    if (!undoRemove()) setUndoError("That item can’t be restored above the quantity limit.");
    else setUndoError("");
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
        Your cart
      </Text>
      {lines.length === 0 && (
        <View
          style={{
            alignItems: "center",
            paddingVertical: theme.spacing.xxl,
            gap: theme.spacing.md,
          }}
        >
          <Text style={{ color: colors.textMuted }}>Nothing sizzling yet.</Text>
          <PrimaryButton
            label="Browse menu"
            onPress={() => router.push("/(customer)/menu")}
          />
        </View>
      )}
      {lastRemoved && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: theme.spacing.md }}>
          <Text style={{ flex: 1, color: colors.textMuted }}>{lastRemoved.line.item.name} removed.</Text>
          <Pressable accessibilityRole="button" disabled={locked} onPress={handleUndo}>
            <Text style={{ color: colors.primary, fontFamily: "DMSans_600SemiBold" }}>Undo</Text>
          </Pressable>
        </View>
      )}
      {undoError ? <Text style={{ color: colors.danger }}>{undoError}</Text> : null}
      {locked && <Text style={{ color: colors.textMuted }}>This cart is attached to an unpaid order. Return to checkout to continue payment.</Text>}
      {!locked && validation.isFetching && lines.length > 0 && <Text style={{ color: colors.textMuted }}>Checking current menu and prices...</Text>}
      {!locked && validation.isError && <Text style={{ color: colors.danger }}>Could not verify the cart. Try again before checkout.</Text>}
      {!locked && !validation.isFetching && !validation.isError && !validation.data && lines.length > 0 && <Text style={{ color: colors.danger }}>Connect to SHISA to verify current menu prices.</Text>}
      {lines.map((line) => (
        <View
          key={line.key}
          style={{
            backgroundColor: colors.surface,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.lg,
            gap: theme.spacing.md,
          }}
        >
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text
              style={{
                flex: 1,
                color: colors.text,
                fontFamily: "Archivo_600SemiBold",
                fontSize: 18,
              }}
            >
              {line.item.name}
            </Text>
            <Text
              style={{
                color: colors.primary,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              {formatCents(
                (line.item.price_cents +
                  (line.options || []).reduce(
                    (sum, option) => sum + option.price_cents,
                    0,
                  )) *
                  line.quantity,
              )}
            </Text>
          </View>
          {(line.options || []).length > 0 && (
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: "DMSans_400Regular",
              }}
            >
              {(line.options || []).map((option) => option.name).join(" · ")}
            </Text>
          )}
          {line.instructions ? (
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: "DMSans_400Regular",
              }}
            >
              Kitchen note: {line.instructions}
            </Text>
          ) : null}
          {(issuesByKey.get(line.key) || []).map((issue) => (
            <Text key={issue} style={{ color: colors.danger, fontFamily: "DMSans_600SemiBold" }}>{issue}</Text>
          ))}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: theme.spacing.md,
            }}
          >
            <Pressable
              disabled={locked}
              onPress={() => setQuantity(line.key, line.quantity - 1)}
              style={{
                width: 44,
                height: 44,
                borderRadius: theme.radius.pill,
                backgroundColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
              >
                −
              </Text>
            </Pressable>
            <Text
              style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
            >
              {line.quantity}
            </Text>
            <Pressable
              disabled={locked || line.quantity >= MAX_CART_LINE_QUANTITY}
              accessibilityRole="button"
              accessibilityLabel={`Increase ${line.item.name} quantity`}
              onPress={() => setQuantity(line.key, line.quantity + 1)}
              style={{
                width: 44,
                height: 44,
                borderRadius: theme.radius.pill,
                backgroundColor: colors.accent,
                alignItems: "center",
                justifyContent: "center",
                opacity: locked || line.quantity >= MAX_CART_LINE_QUANTITY ? 0.5 : 1,
              }}
            >
              <Text
                style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
              >
                +
              </Text>
            </Pressable>
            <Pressable
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${line.item.name}`}
              onPress={() => router.push({ pathname: "/food/[id]", params: { id: line.item.id, editKey: line.key } })}
              style={{ marginLeft: "auto" }}
            >
              <Text style={{ color: colors.primary, fontFamily: "DMSans_600SemiBold" }}>Edit</Text>
            </Pressable>
            <Pressable
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${line.item.name}`}
              onPress={() => remove(line.key)}
              style={{ marginLeft: theme.spacing.sm }}
            >
              <Text
                style={{
                  color: colors.danger,
                  fontFamily: "DMSans_600SemiBold",
                }}
              >
                Remove
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
      {lines.length > 0 && (
        <>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text
              style={{
                color: colors.textMuted,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              Subtotal
            </Text>
            <Text
              style={{
                color: colors.text,
                fontFamily: "Archivo_700Bold",
                fontSize: 20,
              }}
            >
              {formatCents(subtotal)}
            </Text>
          </View>
          <PrimaryButton
            label={locked ? "Continue checkout" : "Go to checkout"}
            onPress={() => router.push("/checkout")}
            disabled={!canCheckout}
          />
          <Pressable disabled={locked} onPress={() => Alert.alert(
            "Clear your cart?",
            "This removes all items from your cart.",
            [
              { text: "Keep cart", style: "cancel" },
              { text: "Clear cart", style: "destructive", onPress: clear },
            ],
          )}>
            <Text
              style={{
                textAlign: "center",
                color: colors.danger,
                fontFamily: "DMSans_600SemiBold",
              }}
            >
              Clear cart
            </Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}
