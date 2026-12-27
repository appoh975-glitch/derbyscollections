import crypto from "crypto";
import { NextRequest } from "next/server";

const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface AttemptBucket {
  count: number;
  resetAt: number;
}

const failedAttemptsByIp = new Map<string, AttemptBucket>();

function getServerMasterSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.PAYSTACK_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PIN ||
    "derbys-collection-admin-security-key-v1"
  );
}

function getAesKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`derbys-aes:${getServerMasterSecret()}`)
    .digest();
}

function getHmacKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(`derbys-hmac:${getServerMasterSecret()}`)
    .digest();
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

export function checkPinRateLimit(ip: string): {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
} {
  const now = Date.now();
  const bucket = failedAttemptsByIp.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    failedAttemptsByIp.delete(ip);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: RATE_LIMIT_MAX_ATTEMPTS,
    };
  }
  if (bucket.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      remaining: 0,
    };
  }
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - bucket.count),
  };
}

export function recordFailedPinAttempt(ip: string): {
  locked: boolean;
  remaining: number;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const existing = failedAttemptsByIp.get(ip);
  const bucket: AttemptBucket =
    existing && now < existing.resetAt
      ? { count: existing.count + 1, resetAt: existing.resetAt }
      : { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
  failedAttemptsByIp.set(ip, bucket);
  const remaining = Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - bucket.count);
  return {
    locked: bucket.count >= RATE_LIMIT_MAX_ATTEMPTS,
    remaining,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function clearFailedPinAttempts(ip: string): void {
  failedAttemptsByIp.delete(ip);
}

/**
 * AES-256-GCM seal / unseal for storing admin credentials server-side
 */
export function sealAdminVault(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getAesKey(), iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function unsealAdminVault(sealed: string): string | null {
  try {
    const parts = String(sealed || "").split(".");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, encB64] = parts;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getAesKey(),
      Buffer.from(ivB64, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(encB64, "base64url")),
      decipher.final(),
    ]);
    return dec.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Signed + encrypted 12-hour Admin Session Token so raw PIN never lives in browser storage
 */
export function createAdminSessionToken(
  pin: string,
  ttlHours = 12
): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ttlHours * 60 * 60 * 1000;
  const payload = JSON.stringify({ p: pin, exp: expiresAt });
  const sealed = sealAdminVault(payload);
  const sig = crypto
    .createHmac("sha256", getHmacKey())
    .update(sealed)
    .digest("base64url");
  return { token: `${sealed}.${sig}`, expiresAt };
}

export function verifyAdminSessionToken(token: string): string | null {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 4) return null;
    const sealed = `${parts[0]}.${parts[1]}.${parts[2]}`;
    const sig = parts[3];
    const expectedSig = crypto
      .createHmac("sha256", getHmacKey())
      .update(sealed)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return null;
    }
    const raw = unsealAdminVault(sealed);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { p?: string; exp?: number };
    if (!parsed.p || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.p;
  } catch {
    return null;
  }
}

export function resolveAdminPinFromRequest(req: NextRequest): {
  pin: string;
  viaToken: boolean;
} {
  const token = req.headers.get("x-admin-token") || "";
  if (token) {
    const verifiedPin = verifyAdminSessionToken(token);
    if (verifiedPin) {
      return { pin: verifiedPin, viaToken: true };
    }
  }
  const pin = req.headers.get("x-admin-pin") || "";
  return { pin, viaToken: false };
}

/**
 * Stateless HMAC-signed WebAuthn Challenge (2-minute TTL)
 */
export function createWebAuthnChallenge(): {
  challenge: string;
  challengeToken: string;
} {
  const challenge = crypto.randomBytes(32).toString("base64url");
  const exp = Date.now() + 2 * 60 * 1000;
  const body = `${challenge}.${exp}`;
  const sig = crypto
    .createHmac("sha256", getHmacKey())
    .update(`webauthn:${body}`)
    .digest("base64url");
  return { challenge, challengeToken: `${body}.${sig}` };
}

export function verifyWebAuthnChallengeToken(
  challengeToken: string
): string | null {
  try {
    const parts = String(challengeToken || "").split(".");
    if (parts.length !== 3) return null;
    const [challenge, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!challenge || !Number.isFinite(exp) || Date.now() > exp) return null;
    const expected = crypto
      .createHmac("sha256", getHmacKey())
      .update(`webauthn:${challenge}.${expStr}`)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return challenge;
  } catch {
    return null;
  }
}

/**
 * Cryptographic ES256 (ECDSA P-256) WebAuthn hardware assertion verification
 */
export function verifyEs256WebAuthnAssertion(params: {
  publicKeySpkiBase64: string;
  authenticatorDataBase64: string;
  clientDataJSONBase64: string;
  signatureBase64: string;
  expectedChallenge: string;
  expectedOrigin: string;
}): { ok: boolean; error?: string } {
  try {
    const clientDataBuf = Buffer.from(params.clientDataJSONBase64, "base64url");
    const clientData = JSON.parse(clientDataBuf.toString("utf8")) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };

    if (clientData.type !== "webauthn.get") {
      return { ok: false, error: "Invalid WebAuthn ceremony type." };
    }
    if (clientData.challenge !== params.expectedChallenge) {
      return { ok: false, error: "Biometric challenge mismatch or expired." };
    }

    const reqHost = new URL(params.expectedOrigin).hostname;
    const clientHost = clientData.origin
      ? new URL(clientData.origin).hostname
      : "";
    if (!clientHost || clientHost !== reqHost) {
      return { ok: false, error: "Biometric origin mismatch." };
    }

    const authDataBuf = Buffer.from(
      params.authenticatorDataBase64,
      "base64url"
    );
    if (authDataBuf.length < 37) {
      return { ok: false, error: "Malformed authenticator data." };
    }

    const flags = authDataBuf[32];
    const userPresent = Boolean(flags & 0x01);
    const userVerified = Boolean(flags & 0x04);
    if (!userPresent || !userVerified) {
      return {
        ok: false,
        error: "Device biometric verification (Fingerprint / Face ID) required.",
      };
    }

    const clientDataHash = crypto
      .createHash("sha256")
      .update(clientDataBuf)
      .digest();
    const signedData = Buffer.concat([authDataBuf, clientDataHash]);

    const spkiBuf = Buffer.from(params.publicKeySpkiBase64, "base64url");
    const publicKey = crypto.createPublicKey({
      key: spkiBuf,
      format: "der",
      type: "spki",
    });

    const signatureBuf = Buffer.from(params.signatureBase64, "base64url");
    const verified = crypto.verify(
      "sha256",
      signedData,
      publicKey,
      signatureBuf
    );

    if (!verified) {
      return { ok: false, error: "Biometric hardware signature invalid." };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: (err as Error)?.message || "Biometric verification failed.",
    };
  }
}

export const ADMIN_SECURITY_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "X-Robots-Tag": "noindex, nofollow",
};
