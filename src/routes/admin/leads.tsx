import { createFileRoute, Link } from "@tanstack/react-router";

import { getLeadView, type OwnerLead } from "~/leads";

export const Route = createFileRoute("/admin/leads")({
  validateSearch: (search: Record<string, unknown>): { error?: string; offset?: number } => {
    const rawOffset = Number(search.offset);
    return {
      error: typeof search.error === "string" ? search.error : undefined,
      offset: Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Mailing List — First Lady Creations" },
      // A private page: keep it out of search engines entirely.
      { name: "robots", content: "noindex, nofollow" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  // Only the page offset is in the URL — never an address.
  loaderDeps: ({ search }) => ({ offset: search.offset ?? 0 }),
  loader: async ({ deps }) => await getLeadView({ data: { offset: deps.offset } }),
  component: AdminLeads,
});

const ERROR_TEXT: Record<string, string> = {
  invalid: "That passphrase is not correct. Please try again.",
  rate: "Too many attempts from this connection. Please wait 15 minutes and try again.",
  unconfigured: "This page is not set up yet.",
  unavailable: "The passphrase could not be checked just now. Please try again.",
};

const inputClass =
  "w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60";

function AdminLeads() {
  const view = Route.useLoaderData();
  const { error } = Route.useSearch();

  return (
    <main className="min-h-dvh px-5 pt-10 pb-16">
      <div className="mx-auto w-full max-w-2xl">
        <header className="border-b border-gold/25 pb-6">
          <p className="text-[0.6rem] uppercase tracking-[0.32em] text-gold/80">
            First Lady Creations
          </p>
          <h1 className="mt-3 font-display text-3xl leading-tight text-crystal">Mailing list</h1>
          <p className="mt-2 text-sm leading-relaxed text-crystal-soft">
            {view.state === "signed-in"
              ? "Everyone who joined the list, newest first. This page is read-only and sends nothing."
              : "Private page for Porscha Nicole."}
          </p>
        </header>

        {view.state === "not-configured" ? (
          <section className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
            <h2 className="font-display text-xl text-crystal">This page is not configured yet</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              No owner passphrase has been set for this site, so the mailing list stays closed. As
              soon as the passphrase is set, this page will ask for it and then show the list.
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
              <input type="hidden" name="next" value="/admin/leads" />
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
                Unlock the list
              </button>
            </form>
          </section>
        ) : null}

        {view.state === "signed-in" ? (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a href={`/api/admin/operations?export=leads&offset=${view.offset}`} className="inline-flex min-h-11 items-center px-3 text-sm text-gold underline focus-visible:outline-2 focus-visible:outline-gold">Export this page as CSV</a>
              <p className="text-[0.65rem] uppercase tracking-[0.24em] text-crystal-soft">
                {view.total === 0
                  ? "No one has joined yet"
                  : `${view.total} ${view.total === 1 ? "address" : "addresses"}`}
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

            {view.leads.length === 0 ? (
              <div className="mt-4 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
                <p className="text-sm leading-relaxed text-crystal-soft">
                  No one has joined the list yet. Addresses appear here as soon as a visitor sends
                  the form on the home page.
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {view.leads.map((lead) => (
                  <LeadRow key={lead.id} lead={lead} />
                ))}
              </ul>
            )}

            {view.hasNewer || view.hasOlder ? (
              <nav className="mt-6 flex items-center justify-between gap-3">
                {view.hasNewer ? (
                  <Link
                    to="/admin/leads"
                    search={{ offset: Math.max(0, view.offset - view.pageSize) }}
                    className="text-[0.6rem] uppercase tracking-[0.24em] text-gold/85 underline-offset-4 hover:underline"
                  >
                    &larr; Newer
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-[0.6rem] uppercase tracking-[0.2em] text-crystal-soft/70">
                  {view.offset + 1}&ndash;{view.offset + view.leads.length} of {view.total}
                </span>
                {view.hasOlder ? (
                  <Link
                    to="/admin/leads"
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
            <h2 className="font-display text-xl text-crystal">The list could not be loaded</h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
              Something went wrong while reading the list. Nothing has been changed or lost —
              please reload the page and try again.
            </p>
          </section>
        ) : null}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink-line pt-6">
          <Link
            to="/admin/requests"
            className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80"
          >
            Custom order requests &rarr;
          </Link>
          <Link to="/" className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/80">
            &larr; Back to the site
          </Link>
        </footer>
      </div>
    </main>
  );
}

function LeadRow({ lead }: { lead: OwnerLead }) {
  return (
    <li className="rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <a
          href={`mailto:${lead.email}`}
          className="break-all text-sm text-gold-light underline-offset-4 hover:underline"
        >
          {lead.email}
        </a>
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-crystal-soft/80">
          {lead.joined}
        </p>
      </div>

      <p
        className={`mt-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.2em] ${
          lead.marketingConsent
            ? "border-gold/50 bg-gold/10 text-gold"
            : "border-ink-line bg-ink text-crystal-soft/80"
        }`}
      >
        {lead.marketingConsent
          ? `Consent given${lead.marketingConsentAt ? ` · ${lead.marketingConsentAt}` : ""}`
          : "No marketing consent"}
      </p>
    </li>
  );
}
