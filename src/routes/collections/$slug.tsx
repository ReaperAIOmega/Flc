import { createFileRoute, Link } from "@tanstack/react-router";

import { formatPrice, getPublishedProduct } from "~/products";

export const Route = createFileRoute("/collections/$slug")({
  head: () => ({
    meta: [
      { title: "A piece — First Lady Creations" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  loader: async ({ params }) => await getPublishedProduct({ data: { slug: params.slug } }),
  component: ProductPage,
});

function EmptyState() {
  return (
    <section className="rounded-sm border border-ink-line bg-ink-soft/60 px-6 py-10 text-center">
      <h2 className="font-display text-xl leading-snug text-crystal">
        This piece is not on the site right now
      </h2>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-crystal-soft">
        New pieces are on their way — request a custom piece in the meantime, and Porscha Nicole will
        talk it through with you personally.
      </p>
      <Link
        to="/custom-order"
        className="mt-6 inline-flex items-center justify-center rounded-full bg-gold px-7 py-3.5 text-[0.72rem] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:bg-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
      >
        Request a Custom Piece
      </Link>
    </section>
  );
}

function ProductPage() {
  const product = Route.useLoaderData();

  return (
    <main className="min-h-dvh bg-ink pb-16">
      <header className="px-5 pt-10 pb-6">
        <div className="mx-auto w-full max-w-md">
          <Link to="/collections" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            ← The Collections
          </Link>
        </div>
      </header>

      <section className="px-5">
        <div className="mx-auto w-full max-w-md">
          {product === null ? (
            <EmptyState />
          ) : (
            <article>
              {product.photos.length > 0 ? (
                <ul className="space-y-3">
                  {product.photos.map((photo, index) => (
                    <li key={photo.id} className="overflow-hidden rounded-sm border border-ink-line">
                      <img
                        src={`/api/product-photo/${photo.id}`}
                        alt={photo.alt || product.name}
                        className="aspect-[4/5] w-full object-cover"
                        loading={index === 0 ? "eager" : "lazy"}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-6 border-t border-gold/25 pt-6">
                <p className="text-[0.55rem] uppercase tracking-[0.28em] text-gold/80">
                  {product.collection}
                </p>
                <h1 className="mt-3 font-display text-2xl leading-snug text-crystal">
                  {product.name}
                </h1>
                <p className="mt-3 text-lg text-gold-light">
                  {formatPrice(product.priceCents, product.currency)}
                </p>
                {product.description ? (
                  <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-crystal-soft">
                    {product.description}
                  </p>
                ) : null}
              </div>

              <div className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6 text-center">
                <p className="text-sm leading-relaxed text-crystal-soft">
                  Want something made just for you? Every piece can be made to order.
                </p>
                <Link
                  to="/custom-order"
                  className="mt-5 inline-flex items-center justify-center rounded-full bg-gold px-7 py-3.5 text-[0.72rem] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:bg-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
                >
                  Request a Custom Piece
                </Link>
              </div>
            </article>
          )}
        </div>
      </section>

      <footer className="mt-12 px-5">
        <div className="mx-auto w-full max-w-md border-t border-ink-line pt-8 text-center">
          <Link to="/" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            ← Back to the site
          </Link>
        </div>
      </footer>
    </main>
  );
}
