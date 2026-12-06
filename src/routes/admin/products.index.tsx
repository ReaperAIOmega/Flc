import { createFileRoute, Link } from "@tanstack/react-router";

import { getAdminProducts, formatPrice } from "~/products";

export const Route = createFileRoute("/admin/products/")({
  validateSearch: (search: Record<string, unknown>): { ok?: string; error?: string } => ({
    ok: typeof search.ok === "string" ? search.ok : undefined,
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Products — First Lady Creations" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  loader: async () => await getAdminProducts(),
  component: AdminProducts,
});

const OK_TEXT: Record<string, string> = {
  created: "The piece was added.",
  deleted: "The piece was deleted, along with its photos.",
};

const ERROR_TEXT: Record<string, string> = {
  signin: "Your owner session has ended. Please unlock the page again.",
};

const inputClass =
  "w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60";

const Badge = ({ on, onText, offText }: { on: boolean; onText: string; offText: string }) => (
  <span
    className={`inline-flex items-center rounded-full border px-3 py-1 text-[0.55rem] uppercase tracking-[0.18em] ${
      on ? "border-gold/50 bg-gold/10 text-gold" : "border-ink-line bg-ink text-crystal-soft/70"
    }`}
  >
    {on ? onText : offText}
  </span>
);

function AdminProducts() {
  const view = Route.useLoaderData();
  const { ok, error } = Route.useSearch();

  return (
    <main className="min-h-dvh px-5 pt-10 pb-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="border-b border-gold/25 pb-6">
          <p className="text-[0.6rem] uppercase tracking-[0.32em] text-gold/80">
            First Lady Creations
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight text-crystal">Products</h1>
          <p className="mt-2 text-sm leading-relaxed text-crystal-soft">
            {view.state === "signed-in"
              ? "Every piece you have added. Published pieces appear on the public collections pages."
              : "Private page for Porscha Nicole."}
          </p>
        </header>

        {view.state === "not-configured" ? (
          <section className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
            <h2 className="font-display text-xl text-crystal">This page is not configured yet</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              No owner passphrase has been set for this site, so the product manager stays closed.
              As soon as the passphrase is set, this page will ask for it and then show your
              products.
            </p>
          </section>
        ) : null}

        {view.state === "signed-out" ? (
          <section className="mt-8">
            <form
              method="post"
              action="/api/admin/session"
              className="rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6"
            >
              <input type="hidden" name="next" value="/admin/products" />
              <label
                htmlFor="passphrase"
                className="block text-[0.6rem] uppercase tracking-[0.28em] text-gold/85"
              >
                Owner passphrase
              </label>
              <input
                id="passphrase"
                name="passphrase"
                type="password"
                autoComplete="current-password"
                required
                className={`mt-2 ${inputClass}`}
              />
              {error ? (
                <p role="alert" className="mt-3 text-sm text-[#e8a0a0]">
                  {ERROR_TEXT[error] ?? "That did not work. Please try again."}
                </p>
              ) : null}
              <button
                type="submit"
                className="mt-5 w-full rounded-full border border-gold/60 bg-gold/10 px-6 py-3.5 text-[0.7rem] uppercase tracking-[0.24em] text-gold transition-colors hover:border-gold hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                Unlock products
              </button>
            </form>
          </section>
        ) : null}

        {view.state === "signed-in" ? (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[0.65rem] uppercase tracking-[0.24em] text-crystal-soft">
                {view.products.length === 0
                  ? "No pieces yet"
                  : `${view.products.length} ${view.products.length === 1 ? "piece" : "pieces"}`}
              </p>
              <div className="flex items-center gap-2">
                <Link
                  to="/admin/products/new"
                  className="rounded-full bg-gold px-4 py-2 text-[0.6rem] uppercase tracking-[0.2em] text-ink transition-colors hover:bg-gold-light"
                >
                  New product
                </Link>
                <form method="post" action="/api/admin/logout">
                  <button
                    type="submit"
                    className="rounded-full border border-ink-line px-4 py-2 text-[0.6rem] uppercase tracking-[0.24em] text-crystal-soft transition-colors hover:border-gold/60 hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    Sign out
                  </button>
                </form>
              </div>
            </div>

            {ok && OK_TEXT[ok] ? (
              <p
                role="status"
                className="mt-4 rounded-sm border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-gold-light"
              >
                {OK_TEXT[ok]}
              </p>
            ) : null}

            {view.products.length === 0 ? (
              <div className="mt-4 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
                <p className="text-sm leading-relaxed text-crystal-soft">
                  No pieces have been added yet. Use &ldquo;New product&rdquo; to add your first
                  one — name, price, collection and at least one photo.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
                  Until something is published, the public collections pages show an honest empty
                  state, and the landing page keeps its single custom-order button.
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {view.products.map((product) => (
                  <li
                    key={product.id}
                    className="rounded-sm border border-ink-line bg-ink-soft/60 px-4 py-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h2 className="font-display text-lg text-crystal">{product.name}</h2>
                      <p className="text-sm text-gold-light">
                        {formatPrice(product.priceCents, product.currency)}
                      </p>
                    </div>
                    <p className="mt-1 text-[0.6rem] uppercase tracking-[0.2em] text-crystal-soft/80">
                      {product.collection} · {product.photoCount}{" "}
                      {product.photoCount === 1 ? "photo" : "photos"} · updated {product.updated}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge on={product.published} onText="Published" offText="Unpublished" />
                      <Badge
                        on={product.eventStock}
                        onText="At the event"
                        offText="Not at the event"
                      />
                      {product.stockCount !== null ? (
                        <span className="inline-flex items-center rounded-full border border-ink-line px-3 py-1 text-[0.55rem] uppercase tracking-[0.18em] text-crystal-soft">
                          Stock {product.stockCount}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Link
                        to="/admin/products/$id/edit"
                        params={{ id: product.id }}
                        className="text-[0.65rem] uppercase tracking-[0.2em] text-gold underline-offset-4 hover:underline"
                      >
                        Edit
                      </Link>
                      <form method="post" action="/api/admin/products">
                        <input type="hidden" name="intent" value="delete" />
                        <input type="hidden" name="id" value={product.id} />
                        <button
                          type="submit"
                          className="text-[0.65rem] uppercase tracking-[0.2em] text-[#e8a0a0] underline-offset-4 hover:underline"
                        >
                          Delete
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {view.state === "unavailable" ? (
          <section className="mt-8 rounded-sm border border-[#7a3b3b] bg-[#1a0f0f] px-5 py-6">
            <h2 className="font-display text-xl text-crystal">Your products could not be loaded</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              Something went wrong while reading your products. Nothing has been changed or lost —
              please reload the page and try again.
            </p>
          </section>
        ) : null}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink-line pt-6">
          <Link to="/admin/operations" search={{}} className="block mb-4 text-sm text-gold-light underline">
            Store Operations
          </Link>

          <Link to="/" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            ← Back to the site
          </Link>
          <Link
            to="/admin/requests"
            className="text-[0.65rem] uppercase tracking-[0.24em] text-crystal-soft/80"
          >
            Custom order requests
          </Link>
        </footer>
      </div>
    </main>
  );
}
