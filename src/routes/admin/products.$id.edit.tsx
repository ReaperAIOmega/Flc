import { createFileRoute, Link } from "@tanstack/react-router";

import { NotConfiguredCard, PassphraseForm, UnavailableCard } from "~/components/OwnerGate";
import { ProductFields } from "~/components/ProductFields";
import { formatPrice, getAdminProduct } from "~/products";

export const Route = createFileRoute("/admin/products/$id/edit")({
  validateSearch: (search: Record<string, unknown>): { ok?: string; error?: string } => ({
    ok: typeof search.ok === "string" ? search.ok : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Edit product — First Lady Creations" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  loader: async ({ params }) => await getAdminProduct({ data: { id: params.id } }),
  component: EditProduct,
});

const OK_TEXT: Record<string, string> = {
  saved: "Your changes were saved.",
  "photo-removed": "That photo was removed.",
};

function EditProduct() {
  const view = Route.useLoaderData();
  const { ok, error } = Route.useSearch();
  const { id } = Route.useParams();

  return (
    <main className="min-h-dvh px-5 pt-10 pb-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="border-b border-gold/25 pb-6">
          <p className="text-[0.6rem] uppercase tracking-[0.32em] text-gold/80">
            First Lady Creations
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight text-crystal">
            {view.state === "ready" ? view.product.name : "Edit product"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-crystal-soft">
            {view.state === "ready"
              ? `${view.product.collection} · ${formatPrice(
                  view.product.priceCents,
                  view.product.currency
                )} · ${view.product.published ? "published" : "not published"}`
              : "Private page for Porscha Nicole."}
          </p>
        </header>

        {view.state === "not-configured" ? <NotConfiguredCard what="the product manager" /> : null}

        {view.state === "signed-out" ? (
          <PassphraseForm next={`/admin/products/${id}/edit`} error={error} />
        ) : null}

        {view.state === "unavailable" ? <UnavailableCard what="This piece" /> : null}

        {view.state === "not-found" ? (
          <section className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
            <h2 className="font-display text-xl text-crystal">That piece could not be found</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              It may have been deleted. Everything else is unchanged.
            </p>
          </section>
        ) : null}

        {view.state === "ready" ? (
          <>
            {ok && OK_TEXT[ok] ? (
              <p
                role="status"
                className="mt-6 rounded-sm border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-light"
              >
                {OK_TEXT[ok]}
              </p>
            ) : null}

            {view.product.photos.length > 0 ? (
              <section className="mt-6 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-5">
                <h2 className="text-[0.6rem] uppercase tracking-[0.28em] text-gold/85">
                  Photos ({view.product.photos.length} of 6)
                </h2>
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {view.product.photos.map((photo) => (
                    <li key={photo.id} className="rounded-sm border border-ink-line bg-ink p-2">
                      <img
                        src={`/api/product-photo/${photo.id}`}
                        alt={photo.alt || view.product.name}
                        className="aspect-[4/5] w-full rounded-sm object-cover"
                        loading="lazy"
                      />
                      <form method="post" action="/api/admin/products" className="mt-2">
                        <input type="hidden" name="intent" value="remove-photo" />
                        <input type="hidden" name="id" value={view.product.id} />
                        <input type="hidden" name="photoId" value={photo.id} />
                        <button
                          type="submit"
                          className="w-full rounded-full border border-ink-line px-2 py-1.5 text-[0.55rem] uppercase tracking-[0.18em] text-[#e8a0a0] hover:border-[#7a3b3b]"
                        >
                          Remove photo
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="mt-6 rounded-sm border border-ink-line bg-ink-soft/60 px-4 py-3 text-sm text-crystal-soft">
                This piece has no photos. Add one below before publishing it.
              </p>
            )}

            <form
              method="post"
              action="/api/admin/products"
              encType="multipart/form-data"
              className="mt-6 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6"
            >
              <ProductFields product={view.product} />
            </form>

            <section className="mt-8 rounded-sm border border-[#7a3b3b] bg-[#1a0f0f] px-5 py-5">
              <h2 className="font-display text-lg text-crystal">Delete this piece</h2>
              <p className="mt-2 text-sm leading-relaxed text-crystal-soft">
                Deleting removes the piece and its photos for good. To take it off the public pages
                without losing it, untick &ldquo;Published&rdquo; above and save instead.
              </p>
              <form method="post" action="/api/admin/products" className="mt-4">
                <input type="hidden" name="intent" value="delete" />
                <input type="hidden" name="id" value={view.product.id} />
                <button
                  type="submit"
                  className="rounded-full border border-[#7a3b3b] px-4 py-2 text-[0.6rem] uppercase tracking-[0.2em] text-[#e8a0a0] hover:bg-[#2a1414]"
                >
                  Delete permanently
                </button>
              </form>
            </section>
          </>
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
