import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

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
    <div
      className="mx-auto flex w-full max-w-[15rem] flex-col items-center gap-3 rounded-sm border border-dashed border-gold/45 bg-ink-soft/70 px-4 py-7 text-center"
      role="img"
      aria-label="Placeholder for the owner's approved First Lady Creations crown logo"
    >
      <span className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-gold/80">
        Logo
      </span>
      <span className="h-px w-8 gold-rule" aria-hidden />
      <span className="text-[0.65rem] leading-relaxed tracking-[0.12em] text-crystal-soft uppercase">
        Approved crown logo file
        <br />
        <span className="text-crystal-soft/70">to be placed here</span>
      </span>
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

function Home() {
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

          <h1 className="mt-8 font-display text-[1.75rem] leading-tight tracking-[0.14em] text-crystal uppercase sm:text-4xl">
            First Lady
            <span className="mt-1 block gold-text">Creations</span>
          </h1>

          <span aria-hidden className="mt-6 h-px w-24 gold-rule" />

          <p className="mt-6 font-display text-sm tracking-[0.08em] text-crystal sm:text-base">
            Porscha Nicole
            <span className="mt-1 block text-[0.7rem] uppercase tracking-[0.28em] text-gold">
              Founder &amp; Creative Director
            </span>
          </p>

          <p className="mt-8 font-display text-lg italic text-crystal-soft sm:text-xl">
            Where Creativity Meets Elegance
          </p>
          <p className="mt-2 text-[0.65rem] uppercase tracking-[0.4em] text-crystal-soft/80">
            Art Without Limits
          </p>

          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-9 inline-flex items-center gap-2.5 rounded-full border border-gold/50 px-6 py-3 text-[0.7rem] uppercase tracking-[0.22em] text-gold transition-colors hover:border-gold hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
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
