import type { Offer } from "~/cart";
import { sql } from "~/db";

export async function catalogOffers(skus: string[]): Promise<Offer[]> {
  if (skus.length === 0) return [];
  const rows = await sql()`
    select sku, label, price_cents, available, name, currency
    from flc_public_variants where sku = any (${skus}::text[])
  `;
  return rows.map((r) => ({
    sku: r.sku, label: r.label, priceCents: r.price_cents, available: r.available,
    name: r.name, currency: r.currency,
  }));
}
