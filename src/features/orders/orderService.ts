import type { CartLine } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import type { Fulfilment } from "@/features/checkout/checkoutStore";

type TestOutcome = "success" | "failure";

type SubmitTestOrderInput = {
  checkoutKey: string;
  fulfilment: Fulfilment;
  address: string;
  table: string;
  lines: CartLine[];
  outcome: TestOutcome;
};

export async function submitTestOrder(input: SubmitTestOrderInput) {
  const orderId = await createOrder(input);
  return runTestPayment(orderId, input.outcome);
}

async function createOrder(input: SubmitTestOrderInput) {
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
  });
  if (error) throw error;
  if (!data) throw new Error("The order could not be confirmed.");
  return data;
}

async function runTestPayment(orderId: string, outcome: TestOutcome) {
  const { data, error } = await supabase.functions.invoke("test-payment", {
    body: { order_id: orderId, outcome },
  });
  if (error) throw error;
  const expectedStatus = outcome === "success" ? "paid" : "failed";
  if (data?.payment_status !== expectedStatus) {
    throw new Error("The test payment result could not be confirmed.");
  }
  return data.payment_status as "paid" | "failed";
}
