import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * The owner session cookie's value and attributes, with no request context and
 * no database — so the format rules can be tested on their own.
 *
 * The value is `<expiry>.<signature>`: an epoch-millisecond expiry and a
 * base64url HMAC-SHA256 of that expiry. Anything else is refused before any
 * comparison happens.
 */

export const SESSION_COOKIE_NAME = "flc_owner_session";
export const SESSION_HOURS = 12;

/** base64url of a 32-byte HMAC-SHA256: exactly 43 characters, no padding. */
const SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const EXPIRY_PATTERN = /^\d{1,16}$/;

/** The key the cookie is signed with: derived from the secret, never stored. */
const keyFor = (secret: string): Buffer =>
  createHash("sha256").update(`flc-owner-session:${secret}`).digest();

export const signSession = (expiresAt: number, secret: string): string =>
  createHmac("sha256", keyFor(secret)).update(String(expiresAt)).digest("base64url");

/**
 * True only for a cookie this server signed, in exactly the expected format,
 * that has not expired. Any extra segment, padding, or stray character is a
 * refusal — there is no suffix tolerance.
 */
export const readSession = (value: string | null, secret: string, now = Date.now()): boolean => {
  if (!value) return false;

  const parts = value.split(".");
  if (parts.length !== 2) return false;

  const [expiresRaw, signature] = parts;
  if (!EXPIRY_PATTERN.test(expiresRaw) || !SIGNATURE_PATTERN.test(signature)) return false;

  const expiresAt = Number(expiresRaw);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;

  const given = Buffer.from(signature, "base64url");
  const expected = Buffer.from(signSession(expiresAt, secret), "base64url");
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/** One cookie value out of a Cookie header, or null. */
export const cookieValue = (header: string | null, name = SESSION_COOKIE_NAME): string | null => {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
};

/** The attributes every owner-session cookie carries, set or cleared. */
const cookieAttributes = (host: string, maxAge: number): string[] => {
  const parts = ["Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAge}`];
  // `Secure` is dropped on plain-http localhost only; every real host keeps it.
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) parts.push("Secure");
  return parts;
};

/** The httpOnly, signed session cookie. */
export const sessionCookie = (host: string, secret: string): string => {
  const expiresAt = Date.now() + SESSION_HOURS * 3600_000;
  const value = `${expiresAt}.${signSession(expiresAt, secret)}`;
  return [`${SESSION_COOKIE_NAME}=${value}`, ...cookieAttributes(host, SESSION_HOURS * 3600)].join(
    "; "
  );
};

/** The cookie that signs the owner out: same attributes, empty value, max-age 0. */
export const clearSessionCookie = (host: string): string =>
  [`${SESSION_COOKIE_NAME}=`, ...cookieAttributes(host, 0)].join("; ");
