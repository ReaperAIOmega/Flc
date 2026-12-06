import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { submitLead } from "~/leads";
import { COLLECTIONS } from "~/products";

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
  component: Home,
});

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
          <p className="store-eyebrow">Stay in touch</p>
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
  return (
    <main>
      <header className="store-hero">
        <h1 className="sr-only">First Lady Creations</h1>
        <div className="store-hero-art">
          <img src="/logo-1.png" width={1536} height={1024} fetchPriority="high"
            alt="Gold FLC lettering beneath a rhinestone crown. Where Creativity Meets Elegance." />
        </div>
        <div className="store-hero-copy">
          <h2>Art Without<br className="hidden sm:block" /> Limits</h2>
          <span className="gold-rule block h-px w-28" aria-hidden="true" />
          <p className="store-founder">Porscha Nicole <span>Founder &amp; Creative Director</span></p>
          <div className="store-actions">
            <Link className="store-button primary" to="/collections">Explore the Shop</Link>
            <Link className="store-button" to="/custom-order">Request a Custom Piece</Link>
          </div>
        </div>
      </header>
      <section className="store-feature" aria-labelledby="market-heading">
        <div>
          <p className="store-eyebrow">December 19–20, 2026 · Peachtree Mall</p>
          <h2 id="market-heading">Winter Wonderland Craft &amp; Vendor Market</h2>
        </div>
        <Link className="store-button" to="/event">Market Details</Link>
      </section>
      <section className="store-section" aria-labelledby="collection-heading">
        <h2 id="collection-heading">The Collections</h2>
        <ul className="store-collection-list">
          {COLLECTIONS.map((name) => (
            <li key={name}><Link to="/collections" search={{ collection: name }}>{name} <span aria-hidden="true">↗</span></Link></li>
          ))}
        </ul>
      </section>
      <JoinTheList />
    </main>
  );
}
