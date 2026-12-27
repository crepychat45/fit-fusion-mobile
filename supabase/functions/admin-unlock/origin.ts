// Sites where an admin may register or use a device biometric. A WebAuthn key
// is bound to the exact site it was created on, so each site keeps its own.
const BUILT_IN = [
  "https://fitxfusion.lovable.app",
  "https://id-preview--7c0c0ca1-5e79-4cf3-b1ce-b9b34af55603.lovable.app",
  "http://localhost:8080", // local development only; a key made here works nowhere else
];

export type Site = { origin: string; rpId: string };

/** Returns the site for an allowed browser origin, or null for anything else. */
export function allowedSite(originHeader: string | null | undefined, extraOrigins = ""): Site | null {
  if (!originHeader) return null;
  let url: URL;
  try {
    url = new URL(originHeader);
  } catch {
    return null;
  }
  if (url.origin !== originHeader) return null; // paths, credentials or odd spellings are refused
  const extra = extraOrigins.split(",").map((value) => value.trim()).filter((value) => value.startsWith("https://"));
  if (![...BUILT_IN, ...extra].includes(url.origin)) return null;
  return { origin: url.origin, rpId: url.hostname };
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function toBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
    out += ALPHABET[a >> 2] + ALPHABET[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (i + 1 < bytes.length) out += ALPHABET[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (i + 2 < bytes.length) out += ALPHABET[c & 63];
  }
  return out;
}

export function fromBase64Url(value: string): Uint8Array {
  const clean = value.replace(/[^A-Za-z0-9\-_]/g, "");
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0, bits = 0, index = 0;
  for (const char of clean) {
    buffer = (buffer << 6) | ALPHABET.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[index++] = (buffer >> bits) & 255;
    }
  }
  return bytes;
}
