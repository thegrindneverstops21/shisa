import type { CartLine } from "@/lib/types";

export function cartSubtotalCents(lines: CartLine[]) {
  return lines.reduce((subtotal, line) => {
    const optionTotal = line.options.reduce((sum, option) => sum + option.price_cents, 0);
    return subtotal + (line.item.price_cents + optionTotal) * line.quantity;
  }, 0);
}
