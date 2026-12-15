import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useCartStore } from "@/features/cart/cartStore";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

export default function CartScreen() {
  const router = useRouter();
  const { lines, setQuantity, remove, clear } = useCartStore();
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
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: theme.spacing.md,
            }}
          >
            <Pressable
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
              onPress={() => setQuantity(line.key, line.quantity + 1)}
              style={{
                width: 44,
                height: 44,
                borderRadius: theme.radius.pill,
                backgroundColor: colors.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{ color: colors.text, fontFamily: "DMSans_600SemiBold" }}
              >
                +
              </Text>
            </Pressable>
            <Pressable
              onPress={() => remove(line.key)}
              style={{ marginLeft: "auto" }}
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
            label="Go to checkout"
            onPress={() => router.push("/checkout")}
          />
          <Pressable onPress={clear}>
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
