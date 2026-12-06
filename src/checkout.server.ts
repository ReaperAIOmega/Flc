import Stripe from "stripe";
import { uuidPattern } from "~/catalog";
import { parseLines, quoteCart, type CartLine } from "~/cart";
import { catalogOffers } from "~/db-catalog.server";
import { sql } from "~/db";
import { privateJson, requestText } from "~/http.server";
import { isOwnerSignedIn } from "~/ownerSession.server";

function sandboxConfig() {
  const key = process.env.STRIPE_SANDBOX_KEY ?? "";
  const secret = process.env.STRIPE_SANDBOX_WEBHOOK_SECRET ?? "";
  const origin = process.env.FLC_SANDBOX_ORIGIN ?? "";
  if (process.env.FLC_SANDBOX_CHECKOUT !== "enabled" || !/^rk_test_[A-Za-z0-9]+$/.test(key) ||
      !/^whsec_[A-Za-z0-9]+$/.test(secret)) return null;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.origin !== origin) return null;
  } catch {
    return null;
  }
  return { key, origin, secret };
}

function paymentClient(key: string) {
  return new Stripe(key, { maxNetworkRetries: 1, timeout: 10_000, httpClient: Stripe.createFetchHttpClient() });
}

export function sandboxEnabled() {
  return isOwnerSignedIn() && sandboxConfig() !== null;
}

type Snapshot = NonNullable<ReturnType<typeof quoteCart>>["items"];

function sameCart(items: Snapshot, lines: CartLine[]) {
  return items.length === lines.length && lines.every((line) => items.some(
    (item) => item.sku === line.sku && item.quantity === line.quantity
  ));
}

export async function sandboxCheckout(request: Request, id: string, lines: CartLine[]) {
  if (!isOwnerSignedIn()) return privateJson({ error: "Owner sign-in is required for test checkout." }, 403);
  const config = sandboxConfig();
  if (!config) return privateJson({ error: "Test checkout is unavailable." }, 503);
  if (request.headers.get("origin") !== config.origin) return privateJson({ error: "Invalid checkout origin." }, 403);

  const query = sql();
  let [order] = await query`select *, created_at > now() - interval '23 hours' as retryable from flc_test_orders where id = ${id}`;
  if (!order) {
    const quote = quoteCart(lines, await catalogOffers(lines.map((line) => line.sku)));
    if (!quote) return privateJson({ error: "Review the cart quantities, availability, and currency before continuing." }, 409);
    const currency = quote.currency.toLowerCase();
    await query`
      insert into flc_test_orders (id, lines, currency, amount_cents)
      values (${id}, ${JSON.stringify(quote.items)}::jsonb, ${currency}, ${quote.total})
      on conflict (id) do nothing
    `;
    [order] = await query`select *, true as retryable from flc_test_orders where id = ${id}`;
  }
  const items = order.lines as Snapshot;
  if (!order.retryable || !sameCart(items, lines) || !["starting", "open"].includes(order.status)) {
    return privateJson({ error: "This test attempt is closed. Refresh the cart to start again." }, 409);
  }
  const client = paymentClient(config.key);
  const session = order.session_id
    ? await client.checkout.sessions.retrieve(order.session_id)
    : await client.checkout.sessions.create({
      mode: "payment",
      integration_identifier: "flc-sandbox-jxnfqvka",
      adaptive_pricing: { enabled: false },
      success_url: `${config.origin}/cart?checkout=returned`,
      cancel_url: `${config.origin}/cart?checkout=cancelled`,
      client_reference_id: id,
      line_items: items.map(({ quantity, name, label, priceCents }) => ({
        quantity,
        price_data: {
          currency: order.currency,
          unit_amount: priceCents,
          product_data: { name: `${name} · ${label}` },
        },
      })),
    }, { idempotencyKey: `flc-test-${id}` });

  if (session.livemode || !session.id.startsWith("cs_test_") ||
      session.client_reference_id !== id || session.amount_total !== order.amount_cents ||
      session.currency !== order.currency) {
    return privateJson({ error: "The sandbox session could not be confirmed." }, 502);
  }
  if (session.status !== "open" || !session.url || new URL(session.url).origin !== "https://checkout.stripe.com") {
    return privateJson({ error: "This test session is closed. Refresh the cart to start again." }, 409);
  }
  const updated = await query`
    update flc_test_orders set session_id = ${session.id}, status = 'open'
    where id = ${id} and status in ('starting','open')
      and (session_id is null or session_id = ${session.id}) returning id
  `;
  return updated.length ? privateJson({ url: session.url }) :
    privateJson({ error: "This test session is already closed." }, 409);
}

export async function sandboxWebhook(request: Request) {
  const config = sandboxConfig();
  if (!config) return privateJson({ error: "Sandbox webhook unavailable." }, 503);
  const sig = request.headers.get("stripe-signature");
  if (!sig) return privateJson({ error: "A signature is required." }, 400);
  let event: Stripe.Event;
  try {
    const body = await requestText(request, 256 * 1024);
    if (body === null) return privateJson({ error: "Unreadable event body." }, 400);
    event = await paymentClient(config.key).webhooks.constructEventAsync(body, sig, config.secret);
  } catch {
    return privateJson({ error: "Invalid event signature." }, 400);
  }

  let status: string;
  switch (event.type) {
    case "checkout.session.completed": status = event.data.object.payment_status === "paid" ? "paid" : "pending"; break;
    case "checkout.session.async_payment_succeeded":
      if (event.data.object.payment_status !== "paid") return privateJson({ received: true });
      status = "paid"; break;
    case "checkout.session.async_payment_failed": status = "failed"; break;
    case "checkout.session.expired": status = "expired"; break;
    default: return privateJson({ received: true });
  }
  const session = event.data.object;
  if (event.livemode || session.livemode || !session.id.startsWith("cs_test_") ||
      !session.client_reference_id || !uuidPattern.test(session.client_reference_id)) {
    return privateJson({ received: true });
  }
  await sql()`
    update flc_test_orders set session_id = ${session.id}, status = ${status}
    where id = ${session.client_reference_id}
      and amount_cents = ${session.amount_total} and currency = ${session.currency}
      and (session_id is null or session_id = ${session.id})
      and (status in ('starting','open','pending') or (${status} = 'paid' and status = 'failed'))
  `;
  return privateJson({ received: true });
}

export async function readCartPayload(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const text = await requestText(request, 4096);
  if (text === null) return null;
  try {
    const payload = JSON.parse(text);
    const lines = parseLines(payload?.lines);
    return lines ? { lines, id: payload.id } : null;
  } catch {
    return null;
  }
}
