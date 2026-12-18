import { supabase } from "@/lib/supabase";
import { savedPaymentMethodSchema, testCardInputSchema } from "./paymentSchemas";

export async function getSavedPaymentMethods() {
  const { data, error } = await supabase.from("payment_methods")
    .select("id,brand,last4,exp_month,exp_year,is_default")
    .order("is_default", { ascending: false }).order("created_at");
  if (error) throw new Error("Could not load saved test cards.");
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;
  return savedPaymentMethodSchema.array().parse(data || []).filter((method) =>
    method.exp_year > currentYear || (method.exp_year === currentYear && method.exp_month >= currentMonth),
  );
}

export async function addTestPaymentMethod(input: {
  cardNumber: string; expMonth: string; expYear: string;
}) {
  const parsed = testCardInputSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "Check the card details.");
  const { data, error } = await supabase.rpc("add_payment_method", {
    p_card_number: parsed.data.cardNumber,
    p_exp_month: parsed.data.expMonth,
    p_exp_year: parsed.data.expYear,
  });
  if (error) throw new Error(mapCardError(error.message));
  return savedPaymentMethodSchema.parse(mapAddedMethod(data));
}

function mapAddedMethod(data: unknown) {
  const row = zodArrayHead(data);
  return { ...row, id: row.method_id };
}

function zodArrayHead(data: unknown) {
  if (!Array.isArray(data) || data.length === 0) throw new Error("The test card was not saved.");
  const row = data[0];
  if (typeof row !== "object" || row === null) throw new Error("The test card response was invalid.");
  return row as Record<string, unknown>;
}

function mapCardError(message: string) {
  if (message.includes("failed validation")) return "Check the card number.";
  if (message.includes("expiry date has passed")) return "This card has expired.";
  if (message.includes("valid test card number")) return "Enter a valid test card number.";
  return "Could not save this test card. Check the details and try again.";
}
