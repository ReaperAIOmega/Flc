import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { type CustomOrderField, type CustomOrderInput, submitCustomOrder } from "~/customOrders";

export const Route = createFileRoute("/custom-order")({
  head: () => ({
    meta: [
      { title: "Request a Custom Piece — First Lady Creations" },
      {
        name: "description",
        content:
          "Request a custom creation from First Lady Creations. Tell us what you have in mind, the occasion and when you need it — Porscha Nicole will be in touch.",
      },
      { property: "og:title", content: "Request a Custom Piece — First Lady Creations" },
      {
        property: "og:description",
        content: "Where Creativity Meets Elegance. Art Without Limits.",
      },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#050505" },
    ],
  }),
  component: CustomOrder,
});

type FormState = {
  name: string;
  email: string;
  phone: string;
  details: string;
  occasion: string;
  neededBy: string;
  marketingConsent: boolean;
};

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  phone: "",
  details: "",
  occasion: "",
  neededBy: "",
  marketingConsent: false,
};

const FIELD_ORDER: CustomOrderField[] = [
  "name",
  "email",
  "phone",
  "details",
  "occasion",
  "neededBy",
];

const inputClass =
  "w-full rounded-sm border border-ink-line bg-ink-soft px-3.5 py-3 text-base text-crystal placeholder:text-crystal-soft/50 focus:border-gold focus:outline-2 focus:outline-offset-1 focus:outline-gold/60";

const labelClass = "block text-[0.6rem] uppercase tracking-[0.28em] text-gold/85";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs text-[#e8a0a0]">
      {message}
    </p>
  );
}

function CustomOrder() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<CustomOrderField, string>>>({});

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setMessage("");
    setFieldErrors({});

    const payload: CustomOrderInput = {
      name: form.name,
      email: form.email,
      phone: form.phone,
      details: form.details,
      occasion: form.occasion,
      neededBy: form.neededBy,
      marketingConsent: form.marketingConsent,
    };

    try {
      const result = await submitCustomOrder({ data: payload });
      if (result.ok) {
        setStatus("sent");
        setForm(EMPTY_FORM);
        return;
      }
      setStatus("error");
      setMessage(result.message);
      setFieldErrors(result.fieldErrors ?? {});
    } catch {
      setStatus("error");
      setMessage("Your request could not be sent just now. Please try again in a moment.");
    }
  };

  const errorSummary =
    status === "error"
      ? FIELD_ORDER.filter((field) => fieldErrors[field]).map((field) => fieldErrors[field])
      : [];

  return (
    <main className="min-h-dvh px-5 pt-10 pb-16">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-[0.6rem] uppercase tracking-[0.28em] text-crystal-soft transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
        >
          <span aria-hidden>&larr;</span> Back
        </Link>

        <header className="mt-8 text-center">
          <p className="text-[0.55rem] uppercase tracking-[0.4em] text-crystal-soft/70">
            First Lady Creations
          </p>
          <h1 className="mt-3 font-display text-2xl uppercase tracking-[0.14em] text-crystal">
            Request a <span className="gold-text">Custom Piece</span>
          </h1>
          <span aria-hidden className="mx-auto mt-4 block h-px w-20 gold-rule" />
          <p className="mt-5 text-sm leading-relaxed text-crystal-soft">
            Tell us what you have in mind and when you need it. Porscha Nicole reviews every
            request personally and will reply by email.
          </p>
        </header>

        {status === "sent" ? (
          <section
            aria-live="polite"
            className="mt-10 rounded-sm border border-gold/45 bg-ink-soft/80 px-5 py-8 text-center"
          >
            <h2 className="font-display text-lg uppercase tracking-[0.18em] text-gold">
              Request received
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-crystal">
              Thank you — your custom-order request has been saved. We will be in touch by email
              within a few days to talk through the details.
            </p>
            <Link
              to="/"
              className="mt-6 inline-block text-[0.6rem] uppercase tracking-[0.28em] text-gold underline-offset-4 hover:underline"
            >
              Back to First Lady Creations
            </Link>
          </section>
        ) : (
          /* A real HTML form: with JavaScript it submits in place; without it (or
             before hydration) the browser posts these fields to the server route,
             which validates, rate limits and stores exactly as the hydrated path
             does. The method is explicit so customer details can never ride in a
             query string. */
          <form
            method="post"
            action="/api/custom-order"
            onSubmit={onSubmit}
            noValidate
            className="mt-9 space-y-6"
          >
            <div>
              <label htmlFor="name" className={labelClass}>
                Your name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "name-error" : undefined}
                className={`mt-2 ${inputClass}`}
              />
              <FieldError id="name-error" message={fieldErrors.name} />
            </div>

            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => set("email", event.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                className={`mt-2 ${inputClass}`}
              />
              <FieldError id="email-error" message={fieldErrors.email} />
            </div>

            <div>
              <label htmlFor="phone" className={labelClass}>
                Phone <span className="normal-case tracking-normal text-crystal-soft/60">(optional)</span>
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(event) => set("phone", event.target.value)}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
                className={`mt-2 ${inputClass}`}
              />
              <FieldError id="phone-error" message={fieldErrors.phone} />
            </div>

            <div>
              <label htmlFor="details" className={labelClass}>
                What would you like made?
              </label>
              <textarea
                id="details"
                name="details"
                required
                rows={5}
                maxLength={2000}
                value={form.details}
                onChange={(event) => set("details", event.target.value)}
                placeholder="The piece, the colours, the size, anything you already have in mind."
                aria-invalid={Boolean(fieldErrors.details)}
                aria-describedby={fieldErrors.details ? "details-error" : undefined}
                className={`mt-2 resize-y ${inputClass}`}
              />
              <FieldError id="details-error" message={fieldErrors.details} />
            </div>

            <div>
              <label htmlFor="occasion" className={labelClass}>
                Occasion
              </label>
              <input
                id="occasion"
                name="occasion"
                type="text"
                required
                placeholder="Birthday, wedding, gala, just because…"
                value={form.occasion}
                onChange={(event) => set("occasion", event.target.value)}
                aria-invalid={Boolean(fieldErrors.occasion)}
                aria-describedby={fieldErrors.occasion ? "occasion-error" : undefined}
                className={`mt-2 ${inputClass}`}
              />
              <FieldError id="occasion-error" message={fieldErrors.occasion} />
            </div>

            <div>
              <label htmlFor="neededBy" className={labelClass}>
                Needed by
              </label>
              <input
                id="neededBy"
                name="neededBy"
                type="date"
                required
                value={form.neededBy}
                onChange={(event) => set("neededBy", event.target.value)}
                aria-invalid={Boolean(fieldErrors.neededBy)}
                aria-describedby={fieldErrors.neededBy ? "neededBy-error" : undefined}
                className={`mt-2 ${inputClass}`}
              />
              <FieldError id="neededBy-error" message={fieldErrors.neededBy} />
            </div>

            {/* Marketing consent lives on its own, unticked, and never gates the request. */}
            <div className="rounded-sm border border-ink-line bg-ink-soft/50 px-4 py-4">
              <div className="flex items-start gap-3">
                <input
                  id="marketingConsent"
                  name="marketingConsent"
                  type="checkbox"
                  checked={form.marketingConsent}
                  onChange={(event) => set("marketingConsent", event.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#c9a227] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                />
                <label htmlFor="marketingConsent" className="text-sm leading-relaxed text-crystal-soft">
                  Yes, send me occasional news, new collections and offers from First Lady
                  Creations. This is optional — your request is sent either way.
                </label>
              </div>
            </div>

            <div aria-live="polite">
              {status === "error" && message ? (
                <div className="rounded-sm border border-[#7a3b3b] bg-[#1a0f0f] px-4 py-3">
                  <p className="text-sm text-[#f0b8b8]">{message}</p>
                  {errorSummary.length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#f0b8b8]/90">
                      {errorSummary.map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={status === "sending"}
              className="w-full rounded-full border border-gold/60 bg-gold/10 px-6 py-3.5 text-[0.7rem] uppercase tracking-[0.24em] text-gold transition-colors hover:border-gold hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === "sending" ? "Sending…" : "Send my request"}
            </button>

            <p className="text-center text-[0.65rem] leading-relaxed text-crystal-soft/70">
              We only use your details to reply about this request. No payment is taken here.
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
