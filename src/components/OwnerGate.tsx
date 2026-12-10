/**
 * The three cards the owner's product pages share: the passphrase gate (the
 * same session as `/admin/requests`, never a second login), the
 * "not configured yet" note, and the "could not be loaded" note.
 */

export const ownerInputClass =
  "mt-2 w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60";

const ERROR_TEXT: Record<string, string> = {
  invalid: "That passphrase is not correct. Please try again.",
  rate: "Too many attempts from this connection. Please wait 15 minutes and try again.",
  unconfigured: "This page is not set up yet.",
  unavailable: "The passphrase could not be checked just now. Please try again.",
  signin: "Your owner session has ended. Please unlock the page again.",
};

export function PassphraseForm({ next, error }: { next: string; error?: string }) {
  return (
    <section className="mt-8">
      <form
        method="post"
        action="/api/admin/session"
        className="rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6"
      >
        <input type="hidden" name="next" value={next} />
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
          className={ownerInputClass}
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
          Unlock owner access
        </button>
      </form>
    </section>
  );
}

export function NotConfiguredCard({ what }: { what: string }) {
  return (
    <section className="mt-8 rounded-sm border border-ink-line bg-ink-soft/60 px-5 py-6">
      <h2 className="font-display text-xl text-crystal">This page is not configured yet</h2>
      <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
        No owner passphrase has been set for this site, so {what} stays closed. As soon as the
        passphrase is set, this page will ask for it.
      </p>
    </section>
  );
}

export function UnavailableCard({ what }: { what: string }) {
  return (
    <section className="mt-8 rounded-sm border border-[#7a3b3b] bg-[#1a0f0f] px-5 py-6">
      <h2 className="font-display text-xl text-crystal">{what} could not be loaded</h2>
      <p className="mt-3 text-sm leading-relaxed text-crystal-soft">
        Something went wrong while reading it. Nothing has been changed or lost — please reload the
        page and try again.
      </p>
    </section>
  );
}
