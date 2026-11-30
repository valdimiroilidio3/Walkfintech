import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;

export function generateId(prefix?: string): string {
  const uuid = crypto.randomUUID();
  return prefix ? `${prefix}_${uuid.replace(/-/g, "").slice(0, 16)}` : uuid;
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export interface SignedSessionPayload {
  sid: string;
  uid: string;
  email: string;
  exp: number;
  n: string;
}

export function getSessionSigningSecret(): string {
  const configured = process.env.WALK_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (process.env.WALK_MODE === "production") {
    throw new Error("WALK_SESSION_SECRET é obrigatório em modo de produção.");
  }
  return crypto
    .createHash("sha256")
    .update("walk-demo-preview-session-signing-key-v1")
    .digest("hex");
}

export function signSessionToken(
  payload: Omit<SignedSessionPayload, "n">
): string {
  const full: SignedSessionPayload = {
    ...payload,
    n: crypto.randomBytes(16).toString("base64url"),
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSigningSecret())
    .update(body)
    .digest("base64url");
  return `v1.${body}.${sig}`;
}

export function verifySessionToken(token: string): SignedSessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;
  const [, body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const expected = crypto
      .createHmac("sha256", getSessionSigningSecret())
      .update(body)
      .digest();
    const actual = Buffer.from(sig, "base64url");
    if (expected.length !== actual.length) return null;
    if (!crypto.timingSafeEqual(expected, actual)) return null;

    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as Partial<SignedSessionPayload>;
    if (
      typeof parsed.sid !== "string" ||
      typeof parsed.uid !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    return parsed as SignedSessionPayload;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_COST,
    r: 8,
    p: 1,
  });
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, "hex");
  const actual = crypto.scryptSync(password, salt, expected.length, {
    N: SCRYPT_COST,
    r: 8,
    p: 1,
  });
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function parseDeviceLabel(userAgent: string): string {
  const ua = userAgent || "";
  let browser = "Navegador Web";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Dispositivo Desconhecido";
  if (/iPhone|iPad/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  return `${browser} · ${os}`;
}

export function sanitizeIp(raw: string | null): string {
  if (!raw) return "127.0.0.1";
  const first = raw.split(",")[0]?.trim() || "127.0.0.1";
  return first.slice(0, 64);
}
