export const categories = {
  clocks: { label: "Clocks", code: "CLOCK" },
  ornaments: { label: "Ornaments", code: "ORN" },
  dominoes: { label: "Dominoes", code: "DOM" },
  "chess-games": { label: "Chess & Games", code: "GAME" },
  "decorative-jars": { label: "Decorative Jars", code: "JAR" },
  other: { label: "Other Pieces", code: "OTHER" },
} as const;

export type Category = keyof typeof categories;
export const categoryKeys = Object.keys(categories) as Category[];
export const photoKinds = ["original", "standard-recreation", "luxury-recreation"] as const;
export const qcStatuses = ["pending", "passed", "failed"] as const;
export const requestStatuses = ["new", "reviewing", "quoted", "accepted", "closed"] as const;
export const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const skuPattern = /^FLC-(?:TMP-)?(?:CLOCK|ORN|DOM|GAME|JAR|OTHER)-[0-9]{4}(?:-[A-Z0-9]{1,12})?$/;
export const baseSkuPattern = /^FLC-(?:TMP-)?(?:CLOCK|ORN|DOM|GAME|JAR|OTHER)-[0-9]{4}$/;

export function isCategory(value: string): value is Category {
  return Object.hasOwn(categories, value);
}

export function filterProducts<T extends { name: string; description: string; collection: string; category: string }>(
  products: T[], search: string, category: string, collection: string
) {
  const terms = search.trim().toLowerCase().split(/\s+/);
  return products.filter((p) =>
    (!category || p.category === category) &&
    (!collection || p.collection === collection) &&
    terms.every((term) => [p.name, p.description, p.collection, categories[p.category as Category]?.label]
      .join(" ").toLowerCase().includes(term))
  );
}
