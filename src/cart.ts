import { skuPattern } from "~/catalog";

export type CartLine = { sku: string; quantity: number };
export type Variant = { sku: string; label: string; priceCents: number; available: number };
export type Offer = Variant & { name: string; currency: string };
export const cartKey = "flc-cart-v1";
export const maxCartLines = 20;
export const maxQuantity = 20;

export function parseLines(value: unknown): CartLine[] | null {
  if (!Array.isArray(value) || value.length > maxCartLines) return null;
  const lines: CartLine[] = [];
  const seen = new Set<string>();
  for (const line of value) {
    if (!line || typeof line.sku !== "string" || !skuPattern.test(line.sku) ||
        !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > maxQuantity ||
        seen.has(line.sku)) return null;
    seen.add(line.sku);
    lines.push({ sku: line.sku, quantity: line.quantity });
  }
  return lines;
}

export function readCart(): CartLine[] {
  try {
    return parseLines(JSON.parse(window.localStorage.getItem(cartKey) ?? "[]")) ?? [];
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]): boolean {
  if (!parseLines(lines)) return false;
  try {
    window.localStorage.setItem(cartKey, JSON.stringify(lines));
    return true;
  } catch {
    return false;
  }
}

export function quoteCart(lines: CartLine[], offers: Offer[]) {
  if (!lines.length) return null;
  const bySku = new Map(offers.map((offer) => [offer.sku, offer]));
  const items = [];
  let currency: string | undefined;
  let total = 0;
  for (const line of lines) {
    const offer = bySku.get(line.sku);
    if (!offer || offer.available < line.quantity || offer.priceCents <= 0 ||
        (currency && currency !== offer.currency)) return null;
    currency = offer.currency;
    total += offer.priceCents * line.quantity;
    if (total > 99_999_999) return null;
    items.push({ ...offer, quantity: line.quantity });
  }
  return { items, currency: currency!, total };
}
