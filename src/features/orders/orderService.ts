import { z } from "zod";
import type { CartLine } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import type { Fulfilment, CheckoutOrderTotal } from "@/features/checkout/checkoutStore";

const orderTotalSchema = z.object({
  id: z.string().uuid(),
  subtotal_cents: z.number().int().nonnegative(),
  delivery_cents: z.number().int().nonnegative(),
  discount_cents: z.number().int().nonnegative(),
  total_cents: z.number().int().nonnegative(),
});
const paymentStatusSchema = z.enum(["paid", "failed"]);

export class OrderServiceError extends Error {
  constructor(message: string, readonly stage: "create" | "summary" | "payment", readonly definitive: boolean) {
    super(message);
  }
}

export type CreateOrderInput = {
  checkoutKey: string;
  fulfilment: Fulfilment;
  address: string;
  table: string;
  promoCode: string;
  paymentMethodId: string;
  lines: CartLine[];
};

export async function createOrder(input: CreateOrderInput) {
  const { data, error } = await supabase.rpc("place_order", {
    p_idempotency_key: input.checkoutKey,
    p_fulfilment: input.fulfilment,
    p_delivery_address: input.fulfilment === "delivery" ? input.address : null,
    p_table_number: input.fulfilment === "dine_in" ? input.table : null,
    p_instructions: "",
    p_lines: input.lines.map((line) => ({
      menu_item_id: line.item.id,
      quantity: line.quantity,
      option_ids: line.optionIds,
      instructions: line.instructions,
    })),
    p_promo_code: input.promoCode.trim() || null,
    p_payment_method_id: input.paymentMethodId,
  });
  if (error) throw new OrderServiceError(mapOrderError(error.message), "create", Boolean(error.code));
  const parsedId = z.string().uuid().safeParse(data);
  if (!parsedId.success) throw new OrderServiceError("The order could not be confirmed. Retry to check its status.", "create", false);
  return parsedId.data;
}

export async function getServerOrderTotal(orderId: string): Promise<CheckoutOrderTotal> {
  const { data, error } = await supabase.from("orders")
    .select("id,subtotal_cents,delivery_cents,discount_cents,total_cents")
    .eq("id", orderId).single();
  if (error) throw new OrderServiceError("Could not retrieve the server total. Retry to continue.", "summary", false);
  return orderTotalSchema.parse(data);
}

export async function payOrder(orderId: string, paymentMethodId: string) {
  const { data, error } = await supabase.rpc("pay_order", {
    p_order_id: orderId,
    p_payment_method_id: paymentMethodId,
  });
  if (error) throw new OrderServiceError(mapPaymentError(error.message), "payment", Boolean(error.code));
  return paymentStatusSchema.parse(data);
}

function mapOrderError(message: string) {
  if (message.includes("Promotion code is invalid")) return "That promotion code is invalid.";
  if (message.includes("Promotion has expired")) return "That promotion has expired.";
  if (message.includes("Promotion is not active")) return "That promotion is not active yet.";
  if (message.includes("promotion minimum")) return "Your order does not meet that promotion's minimum.";
  if (message.includes("usage limit")) return "That promotion has reached its use limit.";
  if (message.includes("Unavailable menu item")) return "A menu item is no longer available. Review your cart.";
  if (message.includes("Invalid selection") || message.includes("option")) return "A customisation changed. Review the item in your cart.";
  if (message.includes("address")) return "Enter a complete delivery address.";
  if (message.includes("table")) return "Choose an available dining table.";
  if (message.includes("not accepting") || message.includes("unavailable")) return "Ordering or this fulfilment option is currently unavailable.";
  return "We could not create the order. Check your details and try again.";
}

function mapPaymentError(message: string) {
  if (message.includes("expiry date has passed")) return "This saved card has expired. Add another test card.";
  if (message.includes("Order cannot be paid")) return "This order can no longer be paid.";
  if (message.includes("payment method")) return "Choose a saved test card and try again.";
  if (message.includes("unpaid") || message.includes("retried")) return "This order's payment cannot be retried.";
  return "The test payment could not be processed. Try again.";
}
