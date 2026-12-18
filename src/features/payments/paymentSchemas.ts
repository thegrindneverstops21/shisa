import { z } from "zod";

export const savedPaymentMethodSchema = z.object({
  id: z.string().uuid(),
  brand: z.string().min(1),
  last4: z.string().regex(/^\d{4}$/),
  exp_month: z.number().int().min(1).max(12),
  exp_year: z.number().int().min(2000),
  is_default: z.boolean(),
});

export const testCardInputSchema = z.object({
  cardNumber: z.string().trim().min(1, "Enter a test card number.").regex(/^[0-9 -]+$/, "Use digits, spaces or hyphens only.").refine(isLuhnValid, "Check the card number."),
  expMonth: z.string().regex(/^(0?[1-9]|1[0-2])$/, "Enter a month from 1 to 12.").transform(Number),
  expYear: z.string().regex(/^\d{4}$/, "Enter a four-digit expiry year.").transform(Number),
}).superRefine((value, context) => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (value.expYear < year || (value.expYear === year && value.expMonth < month)) {
    context.addIssue({ code: "custom", path: ["expYear"], message: "This card has expired." });
  }
});

export type SavedPaymentMethod = z.infer<typeof savedPaymentMethodSchema>;

export function isLuhnValid(cardNumber: string) {
  const digits = cardNumber.replace(/[ -]/g, "");
  if (!/^\d{12,19}$/.test(digits)) return false;
  let total = 0;
  let doubleDigit = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (doubleDigit) digit = digit * 2 > 9 ? digit * 2 - 9 : digit * 2;
    total += digit;
    doubleDigit = !doubleDigit;
  }
  return total % 10 === 0;
}
