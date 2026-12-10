import { createFileRoute, Link } from "@tanstack/react-router";

import { getOwnerView, type OwnerRequest } from "~/adminRequests";

export const Route = createFileRoute("/admin/requests")({
  validateSearch: (
    search: Record<string, unknown>
  ): { error?: string; offset?: number } => {
    const rawOffset = Number(search.offset);
    return {
      error: typeof search.error === "string" ? search.error : undefined,
      offset: Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Custom Order Requests — First Lady Creations" },
      // A private page: keep it out of search engines entirely.
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  // Only the page offset is in the URL — never a customer value.
  loaderDeps: ({ search }) => ({ offset: search.offset ?? 0 }),
  loader: async ({ deps }) => await getOwnerView({ data: { offset: deps.offset } }),
  component: AdminRequests,
});

const ERROR_TEXT: Record<string, string> = {
  invalid: "That passphrase is not correct. Please try again.",
  rate: "Too many attempts from this connection. Please wait 15 minutes and try again.",
  unconfigured: "This page is not set up yet.",
  unavailable: "The passphrase could not be checked just now. Please try again.",
};

const inputClass =
  "w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60";

function AdminRequests() {
  const view = Route.useLoaderData();
  const { error } = Route.useSearch();

  return (
    <main className="min-h-dvh px-5 pt-10 pb-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="border-b border-gold/25 pb-6">
          <p className="text-[0.6rem] uppercase tracking-[0.32em] text-gold/80">
            First Lady Creations
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight text-crystal">
            Custom order requests
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-crystal-soft">
            {view.state === "signed-in"
              ? "Every request sent from the custom-order form, newest first. This page is read-only."
              : "Private page for Porscha Nicole."}
          </p>
        </header>

        {view.state === "not-configured" ? (
          <section className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
            <h2 className="font-display text-xl text-crystal">This page is not configured yet</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              No owner passphrase has been set for this site, so the requests page stays closed. As
              soon as the passphrase is set, this page will ask for it and then show the requests.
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
                  {ERROR_TEXT[error] ?? ERROR_TEXT.invalid}
                </p>
              ) : null}
              <button
                type="submit"
                className="mt-5 w-full rounded-full border border-gold/60 bg-gold/10 px-6 py-3.5 text-[0.7rem] uppercase tracking-[0.24em] text-gold transition-colors hover:border-gold hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                Unlock requests
              </button>
            </form>
          </section>
        ) : null}

        {view.state === "signed-in" ? (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a href={`/api/admin/operations?export=requests-page&offset=${view.offset}`} className="inline-flex min-h-11 items-center px-3 text-sm text-gold underline focus-visible:outline-2 focus-visible:outline-gold">Export this page as CSV</a>
              <p className="text-[0.65rem] uppercase tracking-[0.24em] text-crystal-soft">
                {view.total === 0
                  ? "No requests yet"
                  : `${view.total} ${view.total === 1 ? "request" : "requests"}`}
              </p>
              {/* A plain form, so signing out needs no JavaScript. GET cannot sign out. */}
              <form method="post" action="/api/admin/logout">
                <button
                  type="submit"
                  className="rounded-full border border-ink-line px-4 py-2 text-[0.6rem] uppercase tracking-[0.24em] text-crystal-soft transition-colors hover:border-gold/60 hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  Sign out
                </button>
              </form>
            </div>

            {view.requests.length === 0 ? (
              <div className="mt-4 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
                <p className="text-sm leading-relaxed text-crystal-soft">
                  Nothing has come in through the custom-order form yet. Requests appear here as
                  soon as a customer sends one.
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-4">
                {view.requests.map((request) => (
                  <RequestCard key={request.id} request={request} />
                ))}
              </ul>
            )}

            {view.hasNewer || view.hasOlder ? (
              <nav className="mt-6 flex items-center justify-between gap-3">
                {view.hasNewer ? (
                  <Link
                    to="/admin/requests"
                    search={{ offset: Math.max(0, view.offset - view.pageSize) }}
                    className="text-[0.6rem] uppercase tracking-[0.24em] text-gold/85 underline-offset-4 hover:underline"
                  >
                    &larr; Newer
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-[0.6rem] uppercase tracking-[0.2em] text-crystal-soft/70">
                  {view.offset + 1}&ndash;{view.offset + view.requests.length} of {view.total}
                </span>
                {view.hasOlder ? (
                  <Link
                    to="/admin/requests"
                    search={{ offset: view.offset + view.pageSize }}
                    className="text-[0.6rem] uppercase tracking-[0.24em] text-gold/85 underline-offset-4 hover:underline"
                  >
                    Older &rarr;
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}
          </section>
        ) : null}

        {view.state === "unavailable" ? (
          <section className="mt-8 rounded-sm border border-[#7a3b3b] bg-[#1a0f0f] px-5 py-6">
            <h2 className="font-display text-xl text-crystal">The requests could not be loaded</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              Something went wrong while reading the requests. Nothing has been changed or lost —
              please reload the page and try again.
            </p>
          </section>
        ) : null}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink-line pt-6">
          <Link to="/admin/operations" search={{}} className="block mb-4 text-sm text-gold-light underline">
            Store Operations
          </Link>

          <Link to="/admin/leads" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            Mailing list &rarr;
          </Link>
          <Link to="/" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            ← Back to the site
          </Link>
        </footer>
      </div>
    </main>
  );
}

function RequestCard({ request }: { request: OwnerRequest }) {
  return (
    <li className="rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl text-crystal">{request.name}</h2>
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-crystal-soft/80">
          {request.received}
        </p>
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-crystal-soft/80">Email</dt>
          <dd>
            <a href={`mailto:${request.email}`} className="break-all text-gold-light underline-offset-4 hover:underline">
              {request.email}
            </a>
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-crystal-soft/80">Phone</dt>
          <dd className="text-crystal">
            {request.phone ? (
              <a href={`tel:${request.phone.replace(/[^0-9+]/g, "")}`} className="text-gold-light underline-offset-4 hover:underline">
                {request.phone}
              </a>
            ) : (
              <span className="text-crystal-soft/70">Not given</span>
            )}
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-crystal-soft/80">Occasion</dt>
          <dd className="text-crystal">{request.occasion}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-crystal-soft/80">Needed by</dt>
          <dd className="text-crystal">{request.neededBy}</dd>
        </div>
      </dl>

      <p className="mt-4 whitespace-pre-line border-l border-gold/25 pl-4 text-sm leading-relaxed text-crystal">
        {request.details}
      </p>

      <p
        className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.2em] ${
          request.marketingConsent
            ? "border-gold/50 bg-gold/10 text-gold"
            : "border-ink-line bg-ink text-crystal-soft/80"
        }`}
      >
        {request.marketingConsent
          ? `Marketing consent given${request.marketingConsentAt ? ` · ${request.marketingConsentAt}` : ""}`
          : "No marketing consent"}
      </p>
    </li>
  );
}
