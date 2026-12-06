import { createFileRoute } from "@tanstack/react-router";
import { Shop, ShopUnavailable, shopSearch } from "~/components/Shop";
import { pageMeta } from "~/components/Storefront";
import { getPublishedProducts } from "~/products";

export const Route = createFileRoute("/collections/")({
  validateSearch: shopSearch,
  head: () => ({ meta: pageMeta("The Shop", "Search pieces and browse the First Lady Creations collections.") }),
  loader: () => getPublishedProducts(),
  errorComponent: ShopUnavailable,
  component: () => <Shop products={Route.useLoaderData()} search={Route.useSearch()} />,
});
