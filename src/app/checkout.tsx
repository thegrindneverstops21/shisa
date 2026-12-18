import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/ui/Screen";
import { PrimaryButton } from "@/components/ui/PrimaryButton";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCartStore } from "@/features/cart/cartStore";
import { cartSubtotalCents } from "@/features/cart/cartPricing";
import { useCartValidation } from "@/features/cart/useCartValidation";
import { useCheckoutStore, type Fulfilment } from "@/features/checkout/checkoutStore";
import { createOrder, getServerOrderTotal, OrderServiceError, payOrder } from "@/features/orders/orderService";
import { addTestPaymentMethod, getSavedPaymentMethods } from "@/features/payments/paymentService";
import type { SavedPaymentMethod } from "@/features/payments/paymentSchemas";
import type { CartLine } from "@/lib/types";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatCents } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

const fulfilments: Fulfilment[] = ["delivery", "collection", "dine_in"];

export default function CheckoutScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const lines = useCartStore((state) => state.lines);
  const locked = useCartStore((state) => state.locked);
  const getCheckoutKey = useCartStore((state) => state.getCheckoutKey);
  const clearCart = useCartStore((state) => state.clear);
  const setCartLocked = useCartStore((state) => state.setLocked);
  const fulfilment = useCheckoutStore((state) => state.fulfilment);
  const setFulfilment = useCheckoutStore((state) => state.setFulfilment);
  const address = useCheckoutStore((state) => state.address);
  const setAddress = useCheckoutStore((state) => state.setAddress);
  const table = useCheckoutStore((state) => state.table);
  const setTable = useCheckoutStore((state) => state.setTable);
  const promoCode = useCheckoutStore((state) => state.promoCode);
  const setPromoCode = useCheckoutStore((state) => state.setPromoCode);
  const paymentMethodId = useCheckoutStore((state) => state.paymentMethodId);
  const setPaymentMethodId = useCheckoutStore((state) => state.setPaymentMethodId);
  const attemptStarted = useCheckoutStore((state) => state.attemptStarted);
  const setAttemptStarted = useCheckoutStore((state) => state.setAttemptStarted);
  const pendingOrderId = useCheckoutStore((state) => state.pendingOrderId);
  const setPendingOrderId = useCheckoutStore((state) => state.setPendingOrderId);
  const serverTotal = useCheckoutStore((state) => state.serverTotal);
  const setServerTotal = useCheckoutStore((state) => state.setServerTotal);
  const clearPendingOrder = useCheckoutStore((state) => state.clearPendingOrder);
  const resetCheckout = useCheckoutStore((state) => state.reset);
  const [step, setStep] = useState<"details" | "review">("details");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expMonth, setExpMonth] = useState("");
  const [expYear, setExpYear] = useState("");
  const [cardError, setCardError] = useState("");
  const { mode, theme } = useTheme();
  const colors = theme.colors[mode];
  const validation = useCartValidation(lines, !attemptStarted);
  const subtotal = cartSubtotalCents(lines);
  const settings = useQuery({
    queryKey: ["restaurant-settings"],
    enabled: isSupabaseConfigured,
    queryFn: async () => {
      const { data, error: settingsError } = await supabase.from("restaurant_settings")
        .select("accepting_orders,opening_hours,delivery_enabled,collection_enabled,dine_in_enabled,delivery_fee_cents")
        .eq("id", 1).maybeSingle();
      if (settingsError) throw settingsError;
      return data;
    },
  });
  const tables = useQuery({
    queryKey: ["active-dining-tables"],
    enabled: isSupabaseConfigured && fulfilment === "dine_in",
    queryFn: async () => {
      const { data, error: tableError } = await supabase.from("dining_tables")
        .select("id,label").eq("is_active", true).order("label");
      if (tableError) throw tableError;
      return data || [];
    },
  });
  const methods = useQuery({
    queryKey: ["payment-methods", session?.user.id],
    enabled: Boolean(session && isSupabaseConfigured),
    queryFn: getSavedPaymentMethods,
  });
  const addCard = useMutation({ mutationFn: addTestPaymentMethod });
  const paymentMethods = methods.data || [];
  const selectedMethod = paymentMethods.find((method) => method.id === paymentMethodId);
  const validationIssues = (validation.data || []).flatMap((result) => result.issues.map((issue) => `${lines.find((line) => line.key === result.key)?.item.name || "Item"}: ${issue}`));
  const validationReady = Boolean(attemptStarted || (!validation.isFetching && !validation.isError && validation.data?.every((line) => !line.issues.length)));
  const deliveryEstimate = fulfilment === "delivery" ? settings.data?.delivery_fee_cents || 0 : 0;

  useEffect(() => {
    if (attemptStarted) setCartLocked(true);
  }, [attemptStarted, setCartLocked]);

  useEffect(() => {
    if (!paymentMethods.length) return;
    const methodExists = paymentMethods.some((method) => method.id === paymentMethodId);
    if (methodExists) return;
    setPaymentMethodId(paymentMethods.find((method) => method.is_default)?.id || paymentMethods[0].id);
  }, [paymentMethodId, paymentMethods, setPaymentMethodId]);

  const saveCard = async () => {
    setCardError("");
    try {
      const method = await addCard.mutateAsync({ cardNumber, expMonth, expYear });
      queryClient.setQueryData<SavedPaymentMethod[]>(["payment-methods", session?.user.id], (current) => [method, ...(current || [])]);
      setPaymentMethodId(method.id);
      setCardNumber("");
      setExpMonth("");
      setExpYear("");
    } catch (caught) {
      setCardError(caught instanceof Error ? caught.message : "Could not save this test card.");
    }
  };

  const continueToReview = () => {
    setError("");
    if (!session) { router.push("/auth"); return; }
    const invalidMessage = validateCheckoutDetails({
      fulfilment, address, table, settings: settings.data, tableCount: tables.data?.length || 0,
      paymentMethodId, validationReady, hasCartIssues: validationIssues.length > 0,
    });
    if (invalidMessage) { setError(invalidMessage); return; }
    setStep("review");
  };

  const prepareOrder = async () => {
    if (!session) { router.push("/auth"); return; }
    if (!paymentMethodId) { setError("Choose or add a test payment method."); return; }
    if (!attemptStarted) {
      const currentCart = await validation.refetch();
      const changedLines = currentCart.data?.some((line) => line.issues.length > 0);
      if (currentCart.isError || !currentCart.data || changedLines) {
        setError("The menu changed. Review the cart before placing the order.");
        return;
      }
    }
    setSubmitting(true);
    setError("");
    setAttemptStarted(true);
    setCartLocked(true);
    try {
      let orderId = pendingOrderId;
      if (!orderId) {
        orderId = await createOrder({
          checkoutKey: getCheckoutKey(), fulfilment, address, table, promoCode,
          paymentMethodId, lines,
        });
        setPendingOrderId(orderId);
      }
      if (!orderId) throw new Error("Could not recover the order ID. Retry to check its status.");
      if (!serverTotal) setServerTotal(await getServerOrderTotal(orderId));
    } catch (caught) {
      if (caught instanceof OrderServiceError && caught.stage === "create" && caught.definitive) {
        clearPendingOrder();
        setCartLocked(false);
      }
      setError(caught instanceof Error ? caught.message : "Could not prepare the order.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitPayment = async () => {
    if (!session || !pendingOrderId || !paymentMethodId) return;
    setSubmitting(true);
    setError("");
    try {
      const status = await payOrder(pendingOrderId, paymentMethodId);
      if (status === "failed") {
        setError(`The test card ending in ${selectedMethod?.last4 || "0002"} was declined. Choose another saved test card and retry.`);
        return;
      }
      clearCart(true);
      resetCheckout();
      router.replace("/(customer)/orders");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Test payment could not be processed.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalCents = serverTotal?.total_cents ?? subtotal + deliveryEstimate;

  return (
    <Screen>
      <Text style={{ color: colors.text, fontFamily: "Archivo_700Bold", fontSize: 30 }}>Checkout</Text>
      {step === "details" && !pendingOrderId ? (
        <CheckoutDetails
          fulfilment={fulfilment} setFulfilment={setFulfilment} address={address} setAddress={setAddress}
          table={table} setTable={setTable} promoCode={promoCode} setPromoCode={setPromoCode}
          settings={settings.data} settingsLoading={settings.isLoading} settingsError={settings.isError}
          tables={tables.data || []} tablesLoading={tables.isLoading} tablesError={tables.isError}
          methods={paymentMethods} methodsLoading={methods.isLoading} methodsError={methods.isError}
          selectedMethodId={paymentMethodId} setSelectedMethodId={setPaymentMethodId}
          cardNumber={cardNumber} setCardNumber={setCardNumber} expMonth={expMonth} setExpMonth={setExpMonth}
          expYear={expYear} setExpYear={setExpYear} saveCard={saveCard} cardError={cardError}
          addingCard={addCard.isPending} onReview={continueToReview} disabled={submitting || lines.length === 0}
          hasSession={Boolean(session)} subtotal={subtotal} delivery={deliveryEstimate} theme={theme} colors={colors}
          validationReady={Boolean(validationReady)}
        />
      ) : (
        <OrderReview
          lines={lines} total={serverTotal} estimate={subtotal + deliveryEstimate}
          selectedMethod={selectedMethod} methods={paymentMethods} setPaymentMethodId={setPaymentMethodId}
          cardNumber={cardNumber} setCardNumber={setCardNumber} expMonth={expMonth} setExpMonth={setExpMonth}
          expYear={expYear} setExpYear={setExpYear} saveCard={saveCard} cardError={cardError} addingCard={addCard.isPending}
          onPrepare={prepareOrder} onPay={submitPayment}
          onBack={() => setStep("details")} submitting={submitting} pendingOrder={Boolean(pendingOrderId)}
          validationIssues={validationIssues} error={error} theme={theme} colors={colors}
        />
      )}
      {step === "details" && !pendingOrderId && error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      {step === "details" && !attemptStarted && validation.isFetching && <Text style={{ color: colors.textMuted }}>Checking current menu and prices...</Text>}
      {step === "details" && !attemptStarted && validation.isError && <Text style={{ color: colors.danger }}>Could not verify the current cart. Return to the cart and retry.</Text>}
      {step === "details" && !attemptStarted && validationIssues.map((issue) => <Text key={issue} style={{ color: colors.danger }}>{issue}</Text>)}
      {step === "details" && !session && <Text style={{ color: colors.textMuted }}>Sign in to place an order. Your checkout details are saved on this device.</Text>}
    </Screen>
  );
}

function CheckoutDetails(props: CheckoutDetailsProps) {
  const { theme, colors } = props;
  const { mode } = useTheme();
  const themed = theme.colors[mode];
  return (
    <View style={{ gap: theme.spacing.md }}>
      <Text style={{ color: colors.textMuted, fontFamily: "DMSans_600SemiBold" }}>Fulfilment</Text>
      {props.settingsLoading && <Text style={{ color: colors.textMuted }}>Checking opening and ordering status...</Text>}
      {props.settingsError && <Text style={{ color: colors.danger }}>Could not load restaurant availability.</Text>}
      {props.settings?.accepting_orders === false && <Text style={{ color: colors.danger }}>SHISA is not accepting orders right now.</Text>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
        {fulfilments.map((method) => {
          const enabled = Boolean(props.settings?.[`${method}_enabled`] && props.settings.accepting_orders);
          return <Pressable key={method} disabled={!enabled} onPress={() => props.setFulfilment(method)} style={{ backgroundColor: props.fulfilment === method ? colors.primary : colors.surface, borderColor: props.fulfilment === method ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm, opacity: enabled ? 1 : 0.5 }}>
            <Text style={{ color: props.fulfilment === method ? colors.primaryText : colors.text }}>{fulfilmentLabel(method)}{enabled ? "" : " · unavailable"}</Text>
          </Pressable>;
        })}
      </View>
      {props.fulfilment === "delivery" && <TextInput value={props.address} onChangeText={props.setAddress} placeholder="Delivery address" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />}
      {props.fulfilment === "dine_in" && <TableSelector {...props} />}
      <TextInput value={props.promoCode} onChangeText={props.setPromoCode} autoCapitalize="characters" placeholder="Promotion code (optional)" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <Text style={{ color: colors.textMuted, fontFamily: "DMSans_600SemiBold" }}>Test payment method</Text>
      {!props.hasSession && <Text style={{ color: colors.textMuted }}>Sign in to view or add saved test cards.</Text>}
      {props.methodsLoading && <Text style={{ color: colors.textMuted }}>Loading saved test cards...</Text>}
      {props.methodsError && <Text style={{ color: colors.danger }}>Could not load saved test cards.</Text>}
      {props.methods.map((method) => <PaymentMethodRow key={method.id} method={method} selected={method.id === props.selectedMethodId} onPress={() => props.setSelectedMethodId(method.id)} theme={theme} colors={colors} />)}
      {props.hasSession && props.methods.length === 0 && !props.methodsLoading && <Text style={{ color: colors.textMuted }}>Add a test card to continue. No real card data is stored.</Text>}
      <TextInput value={props.cardNumber} onChangeText={props.setCardNumber} keyboardType="number-pad" autoComplete="cc-number" placeholder="Test card number" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        <TextInput value={props.expMonth} onChangeText={props.setExpMonth} keyboardType="number-pad" placeholder="MM" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
        <TextInput value={props.expYear} onChangeText={props.setExpYear} keyboardType="number-pad" placeholder="YYYY" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
      </View>
      <Text style={{ color: colors.textMuted }}>No CVV is collected. Test card 4242 succeeds; 0002 declines.</Text>
      {props.cardError ? <Text style={{ color: colors.danger }}>{props.cardError}</Text> : null}
      <PrimaryButton label={props.addingCard ? "Saving test card..." : "Add test card"} onPress={props.saveCard} disabled={props.addingCard || !props.hasSession || !props.cardNumber || !props.expMonth || !props.expYear} />
      <Text style={{ color: colors.textMuted }}>Delivery estimate: {formatCents(props.delivery)} · Cart estimate: {formatCents(props.subtotal + props.delivery)}</Text>
      <PrimaryButton label={props.hasSession ? "Review order" : "Sign in and continue"} onPress={props.onReview} disabled={props.disabled || props.settingsLoading || props.settingsError || !props.settings?.accepting_orders || !props.selectedMethodId || props.methodsLoading || props.methodsError || !props.validationReady} />
    </View>
  );
}

function TableSelector(props: CheckoutDetailsProps) {
  const { theme, colors } = props;
  if (props.tablesLoading) return <Text style={{ color: colors.textMuted }}>Loading dining tables...</Text>;
  if (props.tablesError) return <Text style={{ color: colors.danger }}>Could not load active dining tables.</Text>;
  if (!props.tables.length) return <Text style={{ color: colors.danger }}>No active dining tables are configured.</Text>;
  return <View style={{ gap: theme.spacing.sm }}>
    <Text style={{ color: colors.textMuted }}>Choose your table</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
      {props.tables.map((item) => <Pressable key={item.id} onPress={() => props.setTable(item.label)} style={{ backgroundColor: props.table === item.label ? colors.primary : colors.surface, borderColor: props.table === item.label ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.pill, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.sm }}>
        <Text style={{ color: props.table === item.label ? colors.primaryText : colors.text }}>{item.label}</Text>
      </Pressable>)}
    </View>
  </View>;
}

function PaymentMethodRow(props: {
  method: SavedPaymentMethod; selected: boolean; onPress: () => void;
  theme: ReturnType<typeof useTheme>["theme"]; colors: ThemeColors;
}) {
  const { method, selected, onPress, theme, colors } = props;
  return <Pressable onPress={onPress} style={{ backgroundColor: selected ? colors.primary : colors.surface, borderColor: selected ? colors.primary : colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.md }}>
    <Text style={{ color: selected ? colors.primaryText : colors.text, fontFamily: "DMSans_600SemiBold" }}>{method.brand} ending {method.last4} · {String(method.exp_month).padStart(2, "0")}/{method.exp_year}{method.is_default ? " · Default" : ""}</Text>
  </Pressable>;
}

function OrderReview(props: OrderReviewProps) {
  const [showAddCard, setShowAddCard] = useState(false);
  const { theme, colors } = props;
  return <View style={{ gap: theme.spacing.md }}>
    <Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold", fontSize: 22 }}>Review your order</Text>
    {props.validationIssues.map((issue) => <Text key={issue} style={{ color: colors.danger }}>{issue}</Text>)}
    {props.lines.map((line) => <View key={line.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: theme.spacing.md }}>
      <Text style={{ flex: 1, color: colors.text }}>{line.quantity} × {line.item.name}</Text>
      <Text style={{ color: colors.textMuted }}>{formatCents((line.item.price_cents + line.options.reduce((sum, option) => sum + option.price_cents, 0)) * line.quantity)}</Text>
    </View>)}
    {props.total ? <OrderTotals total={props.total} theme={theme} colors={colors} /> : <Text style={{ color: colors.textMuted }}>Estimated total {formatCents(props.estimate)}. The server will reprice your order before payment.</Text>}
    {props.methods.map((method) => <PaymentMethodRow key={method.id} method={method} selected={method.id === props.selectedMethod?.id} onPress={() => props.setPaymentMethodId(method.id)} theme={theme} colors={colors} />)}
    <Pressable onPress={() => setShowAddCard((shown) => !shown)}><Text style={{ color: colors.primary }}>Add another test card</Text></Pressable>
    {showAddCard && <View style={{ gap: theme.spacing.sm }}>
      <TextInput value={props.cardNumber} onChangeText={props.setCardNumber} keyboardType="number-pad" autoComplete="cc-number" placeholder="Test card number" placeholderTextColor={colors.textMuted} style={inputStyle(colors, theme)} />
      <View style={{ flexDirection: "row", gap: theme.spacing.sm }}>
        <TextInput value={props.expMonth} onChangeText={props.setExpMonth} keyboardType="number-pad" placeholder="MM" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
        <TextInput value={props.expYear} onChangeText={props.setExpYear} keyboardType="number-pad" placeholder="YYYY" placeholderTextColor={colors.textMuted} style={[inputStyle(colors, theme), { flex: 1 }]} />
      </View>
      <Text style={{ color: colors.textMuted }}>No CVV is collected. Raw card numbers are not saved.</Text>
      {props.cardError ? <Text style={{ color: colors.danger }}>{props.cardError}</Text> : null}
      <PrimaryButton label={props.addingCard ? "Saving test card..." : "Save test card"} onPress={props.saveCard} disabled={props.addingCard || !props.cardNumber || !props.expMonth || !props.expYear} />
    </View>}
    {props.error ? <Text style={{ color: colors.danger }}>{props.error}</Text> : null}
    {!props.pendingOrder && <PrimaryButton label="Place order and confirm server total" onPress={props.onPrepare} disabled={props.submitting || props.validationIssues.length > 0} />}
    {props.pendingOrder && props.total && <PrimaryButton label={`Pay ${formatCents(props.total.total_cents)} with test card`} onPress={props.onPay} disabled={props.submitting || !props.selectedMethod} />}
    {props.pendingOrder && !props.total && <PrimaryButton label="Retry total check" onPress={props.onPrepare} disabled={props.submitting} />}
    {!props.pendingOrder && <Pressable onPress={props.onBack} disabled={props.submitting}><Text style={{ textAlign: "center", color: colors.textMuted }}>Back to checkout details</Text></Pressable>}
  </View>;
}

function OrderTotals(props: { total: NonNullable<ReturnType<typeof useCheckoutStore.getState>["serverTotal"]>; theme: ReturnType<typeof useTheme>["theme"]; colors: ThemeColors }) {
  const { total, theme, colors } = props;
  return <View style={{ backgroundColor: colors.surface, borderRadius: theme.radius.lg, padding: theme.spacing.lg, gap: theme.spacing.sm }}>
    <Text style={{ color: colors.success, fontFamily: "DMSans_600SemiBold" }}>Server-priced total</Text>
    <SummaryRow label="Subtotal" value={total.subtotal_cents} />
    {total.delivery_cents > 0 && <SummaryRow label="Delivery" value={total.delivery_cents} />}
    {total.discount_cents > 0 && <SummaryRow label="Discount" value={-total.discount_cents} />}
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: colors.text, fontFamily: "Archivo_600SemiBold" }}>Total</Text><Text style={{ color: colors.primary, fontFamily: "Archivo_700Bold" }}>{formatCents(total.total_cents)}</Text></View>
  </View>;
}

function SummaryRow({ label, value }: { label: string; value: number }) {
  const { mode, theme } = useTheme();
  return <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
    <Text style={{ color: theme.colors[mode].textMuted }}>{label}</Text>
    <Text style={{ color: theme.colors[mode].text }}>{formatCents(value)}</Text>
  </View>;
}

type CheckoutDetailsProps = {
  fulfilment: Fulfilment; setFulfilment: (value: Fulfilment) => void;
  address: string; setAddress: (value: string) => void; table: string; setTable: (value: string) => void;
  promoCode: string; setPromoCode: (value: string) => void;
  settings?: { accepting_orders: boolean; delivery_enabled: boolean; collection_enabled: boolean; dine_in_enabled: boolean; delivery_fee_cents: number } | null;
  settingsLoading: boolean; settingsError: boolean; tables: { id: string; label: string }[]; tablesLoading: boolean; tablesError: boolean;
  methods: SavedPaymentMethod[]; methodsLoading: boolean; methodsError: boolean; selectedMethodId: string | null; setSelectedMethodId: (value: string | null) => void;
  cardNumber: string; setCardNumber: (value: string) => void; expMonth: string; setExpMonth: (value: string) => void; expYear: string; setExpYear: (value: string) => void;
  saveCard: () => void; cardError: string; addingCard: boolean; onReview: () => void; disabled: boolean; hasSession: boolean;
  subtotal: number; delivery: number; theme: ReturnType<typeof useTheme>["theme"]; colors: ThemeColors; validationReady: boolean;
};

type OrderReviewProps = {
  lines: CartLine[]; total: ReturnType<typeof useCheckoutStore.getState>["serverTotal"]; estimate: number;
  selectedMethod?: SavedPaymentMethod; methods: SavedPaymentMethod[]; setPaymentMethodId: (value: string | null) => void;
  cardNumber: string; setCardNumber: (value: string) => void; expMonth: string; setExpMonth: (value: string) => void;
  expYear: string; setExpYear: (value: string) => void; saveCard: () => void; cardError: string; addingCard: boolean;
  onPrepare: () => void; onPay: () => void; onBack: () => void; submitting: boolean; pendingOrder: boolean;
  validationIssues: string[]; error: string; theme: ReturnType<typeof useTheme>["theme"]; colors: ThemeColors;
};

type ThemeColors = { [Key in keyof ReturnType<typeof useTheme>["theme"]["colors"]["light"]]: string };

function validateCheckoutDetails(input: {
  fulfilment: Fulfilment; address: string; table: string;
  settings: CheckoutDetailsProps["settings"]; tableCount: number; paymentMethodId: string | null;
  validationReady: boolean; hasCartIssues: boolean;
}) {
  if (!input.settings || !input.settings.accepting_orders) return "SHISA is not accepting orders right now.";
  if (!input.settings[`${input.fulfilment}_enabled`]) return "That fulfilment option is unavailable.";
  if (input.fulfilment === "delivery" && !input.address.trim()) return "Enter a delivery address.";
  if (input.fulfilment === "dine_in" && (!input.table || !input.tableCount)) return "Choose an active dining table.";
  if (!input.paymentMethodId) return "Choose or add a saved test card.";
  if (!input.validationReady || input.hasCartIssues) return "Review the cart changes before checkout.";
  return null;
}

function fulfilmentLabel(method: Fulfilment) {
  if (method === "dine_in") return "Dine-in";
  return method[0].toUpperCase() + method.slice(1);
}

function inputStyle(colors: ThemeColors, theme: ReturnType<typeof useTheme>["theme"]) {
  return { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: theme.radius.md, padding: theme.spacing.lg, color: colors.text };
}
