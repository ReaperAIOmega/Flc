/** Physical materials must use the approved permanent first-party site. */
export function qrTarget(value) {
  if (!value) throw new Error('Set PUBLIC_SITE_URL to the approved permanent first-party HTTPS origin before generating signs.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hostname === 'localhost' || /(^|\.)cto\.site$/.test(url.hostname) || url.search || url.hash || url.pathname !== '/') {
    throw new Error('PUBLIC_SITE_URL must be an approved first-party HTTPS origin, with no path, query, credentials or preview domain.');
  }
  return `${url.origin}/connect`;
}
