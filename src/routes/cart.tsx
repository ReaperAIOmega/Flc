import { createFileRoute, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { maxQuantity, quoteCart, readCart, writeCart, type CartLine, type Offer } from "~/cart";
import { sandboxEnabled } from "~/checkout.server";
import { pageMeta, StorePage } from "~/components/Storefront";
import { markOwnerPrivate } from "~/ownerSession.server";
import { formatPrice } from "~/products";

const checkoutAllowed = createServerFn().handler(() => {
  markOwnerPrivate();
  return sandboxEnabled();
});

export const Route = createFileRoute("/cart")({
  validateSearch: (search: Record<string, unknown>): { checkout?: "returned" | "cancelled" } => ({
    checkout: search.checkout === "returned" || search.checkout === "cancelled" ? search.checkout : undefined,
  }),
  loader: () => checkoutAllowed(),
  head: () => ({ meta: pageMeta("Your Cart", "Review the pieces in your First Lady Creations cart.") }),
  component: Cart,
});

function Cart() {
  const { checkout } = Route.useSearch();
  const allowed = Route.useLoaderData();
  const [lines, setLines] = useState<CartLine[] | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef<string | null>(null);
  const quote = lines && offers ? quoteCart(lines, offers) : null;

  useEffect(() => { setLines(readCart()); }, []);
  useEffect(() => {
    if (!lines?.length) return;
    const abort = new AbortController();
    fetch("/api/checkout/quote", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines }), signal: abort.signal,
    }).then(async (response) => {
      const result = await response.json();
      if (abort.signal.aborted) return;
      if (!response.ok) setError(result.error);
      else setOffers(result.offers);
    }).catch(() => {
      if (!abort.signal.aborted) setError("Prices and availability could not be checked.");
    });
    return () => abort.abort();
  }, [lines]);

  function update(next: CartLine[]) {
    if (!writeCart(next)) { setError("Your cart could not be saved."); return; }
    setOffers(null);
    setError("");
    attempt.current = null;
    setLines(next);
  }

  async function startCheckout() {
    if (busy || !quote) return;
    setBusy(true);
    setError("");
    attempt.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/checkout/session", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: attempt.current, lines }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        if (response.status === 409) attempt.current = null;
      } else {
        window.location.assign(result.url);
      }
    } catch {
      setError("Test checkout could not be started. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return <StorePage title="Your Cart">
    <div className="store-panel store-copy">
      {checkout === "returned" && <p role="status">You returned from Stripe test checkout. The owner dashboard shows the verified payment status.</p>}
      {checkout === "cancelled" && <p role="status">Test checkout was cancelled. Your cart is saved.</p>}
      {lines === null ? <p role="status">Loading your cart…</p> :
        lines.length === 0 ? <p>Your cart is empty.</p> :
        <ul>{lines.map((line) => {
          const offer = offers?.find((item) => item.sku === line.sku);
          return <li className="store-panel store-copy" key={line.sku}>
            <h2>{offer ? `${offer.name} · ${offer.label}` : line.sku}</h2>
            {offer && <p>{formatPrice(offer.priceCents, offer.currency)} each</p>}
            {offers && (!offer || line.quantity > offer.available) && <p>Requested quantity unavailable.</p>}
            <label>Quantity for {offer?.label ?? line.sku}
              <select value={line.quantity} disabled={busy} onChange={(event) => update(lines.map((item) =>
                item.sku === line.sku ? { ...item, quantity: Number(event.target.value) } : item))}>
                {Array.from({ length: maxQuantity }, (_, i) => i + 1).map((quantity) => (
                  <option key={quantity} disabled={offer && quantity > offer.available && quantity !== line.quantity}>{quantity}</option>
                ))}
              </select>
            </label>
            <button className="store-button" type="button" disabled={busy}
              aria-label={`Remove ${offer?.name ?? line.sku} ${offer?.label ?? ""}`}
              onClick={() => update(lines.filter((item) => item.sku !== line.sku))}>Remove</button>
          </li>;
        })}</ul>}
      {quote && <p>Subtotal {formatPrice(quote.total, quote.currency)}</p>}
      {!!lines?.length && !offers && !error && <p role="status">Checking prices and availability…</p>}
      {!!lines?.length && offers && !quote && <p>Review quantities and use items in one currency before checkout.</p>}
      {error && <p role="alert">{error}</p>}
      <p className="store-muted">Online checkout is in testing. Payments and fulfillment are disabled for customers.</p>
      <div className="store-actions">
        <Link className="store-button" to="/collections" search={{}}>Browse the Shop</Link>
        {allowed && !!lines?.length && <button type="button" className="store-button primary" disabled={!quote || busy}
          onClick={startCheckout}>{busy ? "Opening checkout…" : "Open Stripe Test Checkout"}</button>}
      </div>
    </div>
  </StorePage>;
}
