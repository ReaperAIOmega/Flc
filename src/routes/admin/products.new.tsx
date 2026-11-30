import { createFileRoute, Link } from "@tanstack/react-router";

import { NotConfiguredCard, PassphraseForm } from "~/components/OwnerGate";
import { ProductFields } from "~/components/ProductFields";
import { getProductGate } from "~/products";

export const Route = createFileRoute("/admin/products/new")({
  validateSearch: (search: Record<string, unknown>): { error?: string } => ({
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  head: () => ({
    meta: [
      { title: "New product — First Lady Creations" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  loader: async () => await getProductGate(),
  component: NewProduct,
});

function NewProduct() {
  const gate = Route.useLoaderData();
  const { error } = Route.useSearch();

  return (
    <main className="min-h-dvh px-5 pt-10 pb-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="border-b border-gold/25 pb-6">
          <p className="text-[0.6rem] uppercase tracking-[0.32em] text-gold/80">
            First Lady Creations
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight text-crystal">New product</h1>
          <p className="mt-2 text-sm leading-relaxed text-crystal-soft">
            Name, price, collection and at least one photo. Nothing appears on the public pages
            until you tick &ldquo;Published&rdquo;.
          </p>
        </header>

        {gate === "not-configured" ? <NotConfiguredCard what="the product manager" /> : null}

        {gate === "signed-out" ? <PassphraseForm next="/admin/products/new" error={error} /> : null}

        {gate === "ready" ? (
          <form
            method="post"
            action="/api/admin/products"
            encType="multipart/form-data"
            className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6"
          >
            <ProductFields />
          </form>
        ) : null}

        <footer className="mt-10 border-t border-ink-line pt-6">
          <Link
            to="/admin/products"
            className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80"
          >
            ← All products
          </Link>
        </footer>
      </div>
    </main>
  );
}
