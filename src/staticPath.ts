import { resolve, sep } from "node:path";

/** Resolve only public descendants; reject encoded traversal and Windows separators. */
export const staticAssetPath = (root: string, pathname: string): string | null => {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (!decoded.startsWith("/") || /[\\\0:]/.test(decoded)) return null;
  const segments = decoded.split("/");
  if (segments.some((part) => part.startsWith("."))) return null;
  const base = resolve(root);
  const candidate = resolve(base, `.${decoded}`);
  return candidate.startsWith(base + sep) ? candidate : null;
};
