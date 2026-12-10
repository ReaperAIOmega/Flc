import { createFileRoute, notFound } from "@tanstack/react-router";
import { categories, isCategory } from "~/catalog";
import { Shop, ShopUnavailable, shopSearch } from "~/components/Shop";
import { pageMeta } from "~/components/Storefront";
import { getPublishedProducts } from "~/products";

export const Route = createFileRoute("/category/$category")({
  validateSearch: shopSearch,
  loader: async ({ params }) => {
    if (!isCategory(params.category)) throw notFound();
    return { category: params.category, products: await getPublishedProducts() };
  },
  head: ({ loaderData }) => loaderData ? {
    meta: pageMeta(categories[loaderData.category].label, "Browse this category at First Lady Creations."),
  } : {},
  errorComponent: ShopUnavailable,
  component: Category,
});

function Category() {
  const { category, products } = Route.useLoaderData();
  return <Shop products={products} search={Route.useSearch()} fixedCategory={category} />;
}
