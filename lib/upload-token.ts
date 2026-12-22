import crypto from "node:crypto";

/**
 * Stateless, time-limited upload tokens for the public /u page.
 * Signed with NEXTAUTH_SECRET so no database is needed. The token only
 * grants upload-into-inbox; it never exposes existing files.
 */
const SECRET = process.env.NEXTAUTH_SECRET || "";

export const UPLOAD_TTL_OPTIONS = [15, 30, 60] as const;

export function createUploadToken(ttlMinutes: number): { token: string; expiresAt: number } {
  const exp = Date.now() + ttlMinutes * 60_000;
  const payload = Buffer.from(JSON.stringify({ exp })).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return { token: `${payload}.${sig}`, expiresAt: exp };
}

/** Returns the expiry (ms) if valid and not expired, otherwise null. */
export function verifyUploadToken(token: string | undefined | null): number | null {
  if (!token || !SECRET) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { exp: number };
    if (typeof exp !== "number" || Date.now() >= exp) return null;
    return exp;
  } catch {
    return null;
  }
}
