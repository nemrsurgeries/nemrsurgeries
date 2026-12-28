/**
 * Codes printed on issued PDFs: 16 characters of Crockford base32 (80 random
 * bits), which has no look-alike letters, so they can be typed from paper.
 */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CODE_LENGTH = 16;

export function generateDocumentCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => ALPHABET[b % 32]).join("");
}

/** Accepts what people type (lower case, dashes, O for 0); null if not a code. */
export function parseDocumentCode(input: string): string | null {
  const code = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  return code.length === CODE_LENGTH &&
    Array.from(code).every((c) => ALPHABET.includes(c))
    ? code
    : null;
}

export function formatDocumentCode(code: string): string {
  return code.match(/.{1,4}/g)?.join("-") ?? code;
}
