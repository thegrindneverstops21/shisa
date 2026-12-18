import type { CartLine } from "@/lib/types";

export function cartSubtotalCents(lines: CartLine[]) {
  return lines.reduce((subtotal, line) => subtotal + cartLineTotalCents(line), 0);
}

export function cartLineTotalCents(line: CartLine) {
  const optionTotal = line.options.reduce((sum, option) => sum + option.price_cents, 0);
  return (line.item.price_cents + optionTotal) * line.quantity;
}
