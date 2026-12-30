import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const AES_ALGO = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function deriveKey(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!raw) {
    throw new Error(
      "TOKEN_ENCRYPTION_KEY is not configured on the server."
    );
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return createHash("sha256").update(raw, "utf8").digest();
}

export function isTokenEncryptionConfigured(): boolean {
  return Boolean((process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "").length >= 16);
}

/**
 * Encrypts a UTF-8 plaintext secret using AES-256-GCM.
 * Output format: base64(iv).base64(authTag).base64(ciphertext)
 */
export function encryptSecret(plaintext: string): string {
  const key = deriveKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(AES_ALGO, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

/**
 * Decrypts a value produced by encryptSecret(). Throws if tampered or wrong key.
 */
export function decryptSecret(payload: string): string {
  const key = deriveKey();
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted token format.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Corrupted encrypted token payload.");
  }
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(dataB64, "base64url");
  if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Invalid encrypted token parameters.");
  }
  const decipher = createDecipheriv(AES_ALGO, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export interface OAuthStatePayload {
  userId: string;
  workspaceId: string;
  nonce: string;
  issuedAt: number;
}

const STATE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes

function signState(dataB64: string): string {
  const key = deriveKey();
  return createHmac("sha256", key).update(dataB64).digest("base64url");
}

/**
 * Creates an HMAC-SHA256 signed OAuth state token bound to userId, workspaceId,
 * a cryptographic nonce (for one-time replay protection via HttpOnly cookie),
 * and an issuedAt timestamp.
 */
export function createOAuthState(userId: string, workspaceId: string): {
  state: string;
  nonce: string;
} {
  const nonce = randomBytes(16).toString("base64url");
  const payload: OAuthStatePayload = {
    userId,
    workspaceId,
    nonce,
    issuedAt: Date.now(),
  };
  const dataB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signState(dataB64);
  return { state: `${dataB64}.${sig}`, nonce };
}

/**
 * Verifies signature (constant-time), expiry, expected nonce, userId, and workspaceId.
 */
export function verifyOAuthState(
  state: string,
  expectedNonce: string,
  expectedUserId: string,
  expectedWorkspaceId: string,
  nowMs: number = Date.now()
): OAuthStatePayload {
  const parts = state.split(".");
  if (parts.length !== 2) {
    throw new Error("Invalid OAuth state format.");
  }
  const [dataB64, sig] = parts;
  if (!dataB64 || !sig) {
    throw new Error("Malformed OAuth state.");
  }

  const expectedSig = signState(dataB64);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error("OAuth state signature verification failed.");
  }

  const payload = JSON.parse(
    Buffer.from(dataB64, "base64url").toString("utf8")
  ) as OAuthStatePayload;

  if (!payload || typeof payload.issuedAt !== "number") {
    throw new Error("Invalid OAuth state payload.");
  }
  if (nowMs - payload.issuedAt > STATE_MAX_AGE_MS || payload.issuedAt > nowMs + 60_000) {
    throw new Error("OAuth state has expired. Please try connecting again.");
  }
  if (!expectedNonce || payload.nonce !== expectedNonce) {
    throw new Error("OAuth state nonce mismatch (possible CSRF or replay).");
  }
  if (payload.userId !== expectedUserId || payload.workspaceId !== expectedWorkspaceId) {
    throw new Error("OAuth state does not match the active user or workspace.");
  }

  return payload;
}
