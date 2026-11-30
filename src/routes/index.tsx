import { createFileRoute } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";

import { submitLead } from "~/leads";
import { getPublishedProductCount } from "~/products";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "First Lady Creations — Where Creativity Meets Elegance" },
      {
        name: "description",
        content:
          "First Lady Creations — custom creations by Porscha Nicole, Founder & Creative Director. Art Without Limits.",
      },
      { property: "og:title", content: "First Lady Creations" },
      {
        property: "og:description",
        content: "Where Creativity Meets Elegance. Art Without Limits.",
      },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  // The collections link only appears once the owner has published a piece.
  loader: async (): Promise<{ publishedCount: number }> => {
    try {
      return { publishedCount: await getPublishedProductCount() };
    } catch (error) {
      console.error("published product count could not be read", {
        name: error instanceof Error ? error.name : "UnknownError",
      });
      return { publishedCount: 0 };
    }
  },
  component: Home,
});

const INSTAGRAM_URL = "https://www.instagram.com/firstladycreations_/";

const COLLECTIONS = [
  "Heritage",
  "After Dark",
  "Signature",
  "Everyday Luxe",
  "Forever",
] as const;

function LogoSlot() {
  return (
    <div className="mx-auto w-full max-w-[19rem]">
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

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="font-display text-[0.65rem] uppercase tracking-[0.4em] text-gold">
      {children}
    </p>
  );
}

function PhotoArea({ label }: { label: string }) {
  return (
    <div
      className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-crystal/20 bg-ink-soft px-3 text-center"
      role="img"
      aria-label={`Photography placeholder — ${label}, awaiting the owner's photography`}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1}
        className="h-6 w-6 text-crystal/30"
      >
        <rect x="3" y="5" width="18" height="14" rx="1.5" />
        <circle cx="12" cy="12" r="3.25" />
      </svg>
      <span className="text-[0.6rem] uppercase leading-relaxed tracking-[0.18em] text-crystal-soft/70">
        Awaiting
        <br />
        owner&rsquo;s photography
      </span>
    </div>
  );
}

/**
 * "Join the list": a short email form. With JavaScript it submits in place;
 * without it — or before hydration — the browser posts the same two fields to
 * `/api/join-list`, which validates, rate limits and stores exactly as the
 * hydrated path does. The method is explicit so an address can never ride in a
 * query string. The consent box starts unticked and the form is sent either way.
 */
function JoinTheList() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setMessage("");

    try {
      const result = await submitLead({ data: { email, marketingConsent: consent } });
      if (result.ok) {
        setStatus("sent");
        setEmail("");
        setConsent(false);
        return;
      }
      setStatus("error");
      setMessage(result.message);
    } catch {
      setStatus("error");
      setMessage("Your email could not be added just now. Please try again in a moment.");
    }
  };

  return (
    <section aria-labelledby="join-heading" className="mt-14 px-5">
      <div className="mx-auto w-full max-w-md rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-7">
        <div className="text-center">
          <SectionLabel>Stay in touch</SectionLabel>
          <h2
            id="join-heading"
            className="mt-3 font-display text-xl tracking-[0.1em] text-crystal uppercase"
          >
            Join the list
          </h2>
          <span aria-hidden className="mx-auto mt-4 block h-px w-16 gold-rule" />
          <p className="mt-5 text-sm leading-relaxed text-crystal-soft">
            Leave your email and you will hear about new collections, events and the pieces
            Porscha brings to the market.
          </p>
        </div>

        {status === "sent" ? (
          <div
            aria-live="polite"
            className="mt-6 rounded-sm border border-gold/45 bg-ink px-4 py-5 text-center"
          >
            <p className="text-sm leading-relaxed text-crystal">
              Thank you — you are on the list. If you ticked the box, you will hear from First Lady
              Creations by email.
            </p>
          </div>
        ) : (
          <form
            method="post"
            action="/api/join-list"
            onSubmit={onSubmit}
            noValidate
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="lead-email"
                className="block text-[0.6rem] uppercase tracking-[0.28em] text-gold/85"
              >
                Email
              </label>
              <input
                id="lead-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60"
              />
            </div>

            {/* Unticked by default, and never required: the address is saved either way. */}
            <div className="flex items-start gap-3">
              <input
                id="lead-consent"
                name="marketingConsent"
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#c9a227] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              />
              <label htmlFor="lead-consent" className="text-xs leading-relaxed text-crystal-soft">
                Yes, email me occasional news, new collections and offers from First Lady
                Creations. This is optional — you can ask to come off the list at any time.
              </label>
            </div>

            <div aria-live="polite">
              {status === "error" && message ? (
                <div className="rounded-sm border border-[#7a3b3b] bg-[#1a0f0f] px-4 py-3">
                  <p className="text-sm text-[#f0b8b8]">{message}</p>
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={status === "sending"}
              className="w-full rounded-full border border-gold/60 bg-gold/10 px-6 py-3.5 text-[0.7rem] uppercase tracking-[0.24em] text-gold transition-colors hover:border-gold hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "sending" ? "Adding you…" : "Join the list"}
            </button>

            <p className="text-center text-[0.65rem] leading-relaxed text-crystal-soft/70">
              We only use your address to keep in touch about First Lady Creations.
            </p>
          </form>
        )}
      </div>
    </section>
  );
}

function Home() {
  const { publishedCount } = Route.useLoaderData();

  return (
    <main className="min-h-dvh bg-ink pb-16">
      {/* Digital business card — header */}
      <header className="relative overflow-hidden px-5 pt-12 pb-10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,rgba(201,162,39,0.16),transparent_65%)]"
        />

        <div className="relative mx-auto flex w-full max-w-md flex-col items-center text-center">
          <LogoSlot />

          {/* The master logo already carries the business name and tagline, so they
              are kept for screen readers and search rather than shown twice. */}
          <h1 className="sr-only">First Lady Creations</h1>
          <p className="sr-only">Where Creativity Meets Elegance</p>

          <span aria-hidden className="mt-6 h-px w-24 gold-rule" />

          <p className="mt-6 font-display text-sm tracking-[0.08em] text-crystal sm:text-base">
            Porscha Nicole
            <span className="mt-1 block text-[0.7rem] uppercase tracking-[0.28em] text-gold">
              Founder &amp; Creative Director
            </span>
          </p>

          <p className="mt-6 text-[0.7rem] uppercase tracking-[0.4em] text-crystal-soft/80">
            Art Without Limits
          </p>

          <a
            href="/custom-order"
            className="mt-9 inline-flex items-center justify-center rounded-full bg-gold px-7 py-3.5 text-[0.72rem] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:bg-gold-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
          >
            Request a Custom Piece
          </a>

          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-4 inline-flex items-center gap-2.5 rounded-full border border-gold/50 px-6 py-3 text-[0.7rem] uppercase tracking-[0.22em] text-gold transition-colors hover:border-gold hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              className="h-4 w-4"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
            </svg>
            @firstladycreations_
          </a>

          {publishedCount > 0 ? (
            <a
              href="/collections"
              className="mt-4 text-[0.68rem] uppercase tracking-[0.24em] text-gold/85 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              View the Collections
            </a>
          ) : null}
        </div>
      </header>

      {/* Collections */}
      <section aria-labelledby="collections-heading" className="px-5 pt-4">
        <div className="mx-auto w-full max-w-md">
          <div className="flex flex-col items-center text-center">
            <SectionLabel>The Collections</SectionLabel>
            <h2
              id="collections-heading"
              className="mt-3 font-display text-xl tracking-[0.1em] text-crystal uppercase"
            >
              Five Collections
            </h2>
            <span aria-hidden className="mt-4 h-px w-16 gold-rule" />
          </div>

          <ul className="mt-9 grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-6">
            {COLLECTIONS.map((collection, index) => (
              <li key={collection}>
                <article className="rounded-sm border border-ink-line bg-ink-soft/60 p-3">
                  <PhotoArea label={collection} />
                  <div className="px-1 pt-4 pb-1">
                    <p className="text-[0.55rem] uppercase tracking-[0.3em] text-gold/70">
                      {String(index + 1).padStart(2, "0")}
                    </p>
                    <h3 className="mt-1.5 font-display text-base uppercase tracking-[0.2em] text-crystal">
                      {collection}
                    </h3>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <JoinTheList />

      {/* Footer */}
      <footer className="mt-14 px-5">
        <div className="mx-auto w-full max-w-md border-t border-ink-line pt-8 text-center">
          <p className="font-display text-sm tracking-[0.18em] text-crystal uppercase">
            First Lady Creations
          </p>
          <p className="mt-2 text-[0.6rem] uppercase tracking-[0.3em] text-crystal-soft/70">
            Where Creativity Meets Elegance
          </p>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-5 inline-block text-[0.65rem] tracking-[0.2em] text-gold/90 underline-offset-4 hover:underline"
          >
            @firstladycreations_
          </a>
        </div>
      </footer>
    </main>
  );
}
