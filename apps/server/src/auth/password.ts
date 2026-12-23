import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/* scrypt from node:crypto: no native addon to build on Windows. */
const N = 16384, R = 8, P = 1, LEN = 32;

/*
 * Each hash takes one of the few threads file access also runs on, and 16 MB. Two at a time leaves
 * the panel responsive while many people, or one guesser, sign in at once; the others queue.
 */
const MAX_RUNNING = 2;
let running = 0;
const waiting: (() => void)[] = [];

async function derive(...args: Parameters<typeof deriveNow>): Promise<Buffer> {
  if (running >= MAX_RUNNING) await new Promise<void>((go) => waiting.push(go));
  else running++;
  try {
    return await deriveNow(...args);
  } finally {
    /* The place passes straight to the next in line, if there is one. */
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

const deriveNow = (password: string, salt: Buffer, n: number, r: number, p: number) =>
  new Promise<Buffer>((ok, fail) => scrypt(password.normalize("NFKC"), salt, LEN, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? fail(e) : ok(k))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, key] = stored.split("$");
  if (alg !== "scrypt" || !key) return false;
  const want = Buffer.from(key, "base64url");
  const got = await derive(password, Buffer.from(salt, "base64url"), Number(n), Number(r), Number(p));
  return got.length === want.length && timingSafeEqual(got, want);
}
