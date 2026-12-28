/**
 * Content-Disposition value that is safe for any file name. Header values
 * must be Latin-1, so an Arabic name goes in the RFC 5987 `filename*` part.
 */
export function contentDisposition(
  type: "inline" | "attachment",
  fileName: string
): string {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
