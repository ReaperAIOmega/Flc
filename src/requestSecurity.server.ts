/** Security for native form endpoints; no dependency on the framework or database. */
export class FormRequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "FormRequestError";
  }

  response(): Response {
    return new Response(this.message, {
      status: this.status,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }
}

/** Explicit browser origin check, including same-site sibling subdomains.
 * PUBLIC_SITE_URL is operator configuration for proxies that rewrite the host.
 * Never derive an allowed origin from client-supplied forwarding headers.
 */
export const requireSameOrigin = (
  request: Request,
  publicSiteUrl = process.env.PUBLIC_SITE_URL,
): void => {
  const expected = new URL(publicSiteUrl || request.url).origin;
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  let source: string | undefined;
  try {
    source = origin ? new URL(origin).origin : referer ? new URL(referer).origin : undefined;
  } catch {
    throw new FormRequestError(403, "Please open the form on this website and try again.");
  }
  const site = request.headers.get("sec-fetch-site");
  if ((source && source !== expected) || site === "cross-site" || (!source && site !== "same-origin")) {
    throw new FormRequestError(403, "Please open the form on this website and try again.");
  }
};

/** Bound bytes while reading, even with missing or dishonest Content-Length. */
export const readBoundedForm = async (request: Request, maxBytes = 32 * 1024): Promise<FormData> => {
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maxBytes)) {
    throw new FormRequestError(413, "That form is too large. Please reduce its size and try again.");
  }
  const type = request.headers.get("content-type") || "";
  if (!/^(application\/x-www-form-urlencoded|multipart\/form-data)(;|$)/i.test(type)) {
    throw new FormRequestError(415, "Please submit the website form.");
  }
  if (!request.body) throw new FormRequestError(400, "The form is empty.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new FormRequestError(413, "That form is too large. Please reduce its size and try again.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Response(body, { headers: { "content-type": type } }).formData();
};
