import { createServerFn } from "@tanstack/react-start";

import {
  adminProductEditor,
  adminProductsView,
  ownerGate,
  publishedProduct,
  publishedProductCount,
  publishedProducts,
} from "~/products.server";

/**
 * What the browser may import: the product shapes, the five collection names
 * and the server functions that fetch them. The database, the photo bucket and
 * the owner session live in `products.server.ts`, which never reaches the
 * browser.
 */

export const COLLECTIONS = [
  "Heritage",
  "After Dark",
  "Signature",
  "Everyday Luxe",
  "Forever",
] as const;

export type Collection = (typeof COLLECTIONS)[number];

export const CURRENCIES = ["USD", "CAD", "GBP", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const isCollection = (value: unknown): value is Collection =>
  typeof value === "string" && (COLLECTIONS as readonly string[]).includes(value);

export const isCurrency = (value: unknown): value is Currency =>
  typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);

/** Cents in, what the owner typed out. Falls back to plain dollars if a code is unknown. */
export const formatPrice = (cents: number, currency: string): string => {
  const amount = Number.isFinite(cents) ? cents / 100 : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: isCurrency(currency) ? currency : "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
};

/** What the public pages need about one photo. */
export type PublicPhoto = { id: string; alt: string };

/** A published product, as `/collections` and `/collections/:slug` show it. */
export type PublicProduct = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  currency: string;
  description: string;
  collection: string;
  photos: PublicPhoto[];
};

/** One row of the owner's product list. */
export type AdminProductSummary = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  currency: string;
  collection: string;
  published: boolean;
  eventStock: boolean;
  stockCount: number | null;
  photoCount: number;
  updated: string;
};

export type AdminProductsView =
  | { state: "not-configured" }
  | { state: "signed-out" }
  | { state: "unavailable" }
  | { state: "signed-in"; products: AdminProductSummary[] };

export type AdminProductDetail = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  currency: string;
  description: string;
  collection: string;
  published: boolean;
  eventStock: boolean;
  stockCount: number | null;
  photos: PublicPhoto[];
};

export type AdminProductEditorView =
  | { state: "not-configured" }
  | { state: "signed-out" }
  | { state: "unavailable" }
  | { state: "not-found" }
  | { state: "ready"; product: AdminProductDetail };

/** The owner's list of every product, published or not. */
export const getAdminProducts = createServerFn().handler(
  async (): Promise<AdminProductsView> => await adminProductsView()
);

/** Shut, signed out, or through — the gate the two product forms ask for. */
export type OwnerGateView = "not-configured" | "signed-out" | "ready";

export const getProductGate = createServerFn().handler(
  async (): Promise<OwnerGateView> => ownerGate()
);

/** One product for the edit form, photos included. */
export const getAdminProduct = createServerFn()
  .validator((data: unknown): { id: string } => ({
    id: String((data as { id?: unknown } | null | undefined)?.id ?? ""),
  }))
  .handler(async ({ data }): Promise<AdminProductEditorView> => await adminProductEditor(data.id));

/** Every published product, newest first — the public grid. */
export const getPublishedProducts = createServerFn().handler(
  async (): Promise<PublicProduct[]> => await publishedProducts()
);

/** One published product by slug, or null. */
export const getPublishedProduct = createServerFn()
  .validator((data: unknown): { slug: string } => ({
    slug: String((data as { slug?: unknown } | null | undefined)?.slug ?? ""),
  }))
  .handler(async ({ data }): Promise<PublicProduct | null> => await publishedProduct(data.slug));

/** How many products are published, so the landing page knows whether to link. */
export const getPublishedProductCount = createServerFn().handler(
  async (): Promise<number> => await publishedProductCount()
);
