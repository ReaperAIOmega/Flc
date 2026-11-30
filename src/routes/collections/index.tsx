import { createFileRoute, Link } from "@tanstack/react-router";

import { formatPrice, getPublishedProducts, type PublicProduct } from "~/products";

export const Route = createFileRoute("/collections/")({
  head: () => ({
    meta: [
      { title: "The Collections — First Lady Creations" },
      {
        name: "description",
        content:
          "Heritage, After Dark, Signature, Everyday Luxe and Forever — pieces by First Lady Creations, Porscha Nicole.",
      },
      { property: "og:title", content: "The Collections — First Lady Creations" },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  loader: async () => await getPublishedProducts(),
  component: Collections,
});

function LogoSlot() {
  return (
    <div className="mx-auto w-full max-w-[15rem]">
      <img
        src="/logo-1.png"
        width={1536}
        height={1024}
        alt="First Lady Creations — gold FLC calligraphy beneath a diamond crown, in an oval border, with the tagline Where Creativity Meets Elegance"
        className="h-auto w-full select-none mix-blend-screen"
        draggable={false}
      />
    </div>
  );
}

function EmptyState() {
  return (
    <section className="rounded-sm border border-ink-line bg-ink-soft/60 px-6 py-10 text-center">
      <h2 className="font-display text-xl leading-snug text-crystal">
        New pieces are on their way
      </h2>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-crystal-soft">
        Request a custom piece in the meantime — Porscha Nicole takes on commissions personally.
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

function ProductCard({ product }: { product: PublicProduct }) {
  const cover = product.photos[0];

  return (
    <li className="overflow-hidden rounded-sm border border-ink-line bg-ink-soft/60">
      <Link to="/collections/$slug" params={{ slug: product.slug }} className="block">
        {cover ? (
          <img
            src={`/api/product-photo/${cover.id}`}
            alt={cover.alt || product.name}
            className="aspect-[4/5] w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex aspect-[4/5] w-full items-center justify-center bg-ink px-4 text-center">
            <span className="text-[0.6rem] uppercase tracking-[0.18em] text-crystal-soft/70">
              Photo coming soon
            </span>
          </div>
        )}
        <div className="px-4 pt-4 pb-5">
          <p className="text-[0.55rem] uppercase tracking-[0.28em] text-gold/80">
            {product.collection}
          </p>
          <h2 className="mt-2 font-display text-lg leading-snug text-crystal">{product.name}</h2>
          <p className="mt-2 text-sm text-gold-light">
            {formatPrice(product.priceCents, product.currency)}
          </p>
        </div>
      </Link>
    </li>
  );
}

function Collections() {
  const products = Route.useLoaderData();

  return (
    <main className="min-h-dvh bg-ink pb-16">
      <header className="relative overflow-hidden px-5 pt-10 pb-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(201,162,39,0.16),transparent_65%)]"
        />
        <div className="relative mx-auto flex w-full max-w-md flex-col items-center text-center">
          <LogoSlot />
          <h1 className="sr-only">First Lady Creations — The Collections</h1>
          <span aria-hidden className="mt-6 h-px w-20 gold-rule" />
          <p className="mt-6 font-display text-[0.7rem] uppercase tracking-[0.4em] text-gold">
            The Collections
          </p>
        </div>
      </header>

      <section aria-labelledby="pieces-heading" className="px-5">
        <div className="mx-auto w-full max-w-md">
          <h2 id="pieces-heading" className="sr-only">
            Pieces
          </h2>

          {products.length === 0 ? (
            <EmptyState />
          ) : (
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ul>
          )}

          <div className="mt-10 text-center">
            <Link
              to="/custom-order"
              className="inline-flex items-center justify-center rounded-full border border-gold/50 px-6 py-3 text-[0.7rem] uppercase tracking-[0.22em] text-gold transition-colors hover:border-gold hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              Request a Custom Piece
            </Link>
          </div>
        </div>
      </section>

      <footer className="mt-12 px-5">
        <div className="mx-auto w-full max-w-md border-t border-ink-line pt-8 text-center">
          <Link to="/" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            ← Back to the site
          </Link>
          <p className="mt-4 text-[0.6rem] uppercase tracking-[0.3em] text-crystal-soft/70">
            Art Without Limits
          </p>
        </div>
      </footer>
    </main>
  );
}
