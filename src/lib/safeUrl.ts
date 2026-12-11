/**
 * Ensures user-entered external links (Raw Video, Script, Edited Video) only
 * use safe http/https schemes, blocking javascript:, data:, and vbscript: XSS.
 */
export function sanitizeExternalUrl(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    // Allow bare domain/path links like "f.io/abc" by prefixing https://
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return "";
  }
}
