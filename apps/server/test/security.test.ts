import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { after, before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import request from "supertest";
import { AttemptLimiter, MinuteLimiter } from "../src/auth/attempt-limiter.js";
import { ConfigError, loadConfig } from "../src/config/config.js";
import { peerIp } from "../src/daemons/gateway.js";
import { auditLog, idempotencyKeys } from "../src/db/schema.js";
import { linkExpiry } from "../src/storage/storage.js";
import { type Client, startApp, type TestApp } from "./helpers.js";

describe("the wait between password tries", () => {
  it("starts at the third failure, doubles, stops growing at 15 minutes, and is cleared by a success", () => {
    const l = new AttemptLimiter();
    let now = 1_000_000;
    assert.equal(l.take("a", now).waitMs, 0);
    assert.equal(l.take("a", now).waitMs, 0);
    assert.equal(l.take("a", now).waitMs, 0);
    const waits: number[] = [];
    for (let i = 0; i < 13; i++) {
      const { waitMs } = l.take("a", now);
      waits.push(waitMs / 1000);
      now += waitMs;
      assert.equal(l.take("a", now).waitMs, 0);
    }
    assert.deepEqual(waits, [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 900, 900, 900]);
    assert.equal(l.take("b", now).waitMs, 0, "another name is not affected");
    l.clear("a");
    assert.equal(l.take("a", now).n, 1);
  });

  it("limits calls per minute and starts over in the next one", () => {
    const l = new MinuteLimiter(2);
    assert.deepEqual([l.take("x", 100_000), l.take("x", 100_000), l.take("y", 100_000)], [0, 0, 0]);
    assert.equal(l.take("x", 110_000), 50_000);
    assert.equal(l.take("x", 160_000), 0);
  });
});

describe("signing in and passwords", () => {
  let t: TestApp;
  const login = (username: string, password: string, cookie?: string) => {
    const r = request(t.app.getHttpServer()).post("/api/v1/auth/login");
    return (cookie ? r.set("Cookie", cookie) : r).send({ username, password });
  };
  const cookiesOf = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[]).map((c) => c.split(";")[0]);
  const nameOf = async (c: Client) => (await c.get("/me").expect(200)).body.user.username as string;

  before(async () => void (t = await startApp()));
  after(() => t.close());

  it("lets only a few of many guesses sent at once reach the password check", async () => {
    const name = await nameOf(await t.as("APPLICANT"));
    const all = await Promise.all(Array.from({ length: 30 }, () => login(name, "wrong-password")));
    assert.equal(all.filter((r) => r.status === 401).length, 3);
    const refused = all.filter((r) => r.status === 429);
    assert.equal(refused.length, 27);
    assert.equal(refused[0].body.code, "RATE_LIMITED");
    assert.ok(Number(refused[0].headers["retry-after"]) >= 1);
    const rows = await t.db.select().from(auditLog).where(eq(auditLog.action, "auth.lockout"));
    assert.equal(rows.length, 1);
  });

  it("treats a name that does not exist the same", async () => {
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await login("nobody-here", "wrong-password")).status);
    assert.deepEqual(statuses, [401, 401, 401, 429]);
  });

  it("does not keep the owner out on a browser they signed in on before", async () => {
    const name = await nameOf(await t.as("APPLICANT"));
    const device = cookiesOf(await login(name, "password1").expect(200)).find((c) => c.startsWith("pr_device="))!;
    for (let i = 0; i < 4; i++) await login(name, "wrong-password");
    await login(name, "password1").expect(429);
    await login(name, "password1", device).expect(200);
    await login(name, "password1", `${device}x`).expect(429);
  });

  it("signs out the other devices when the password changes, and keeps this one", async () => {
    const here = await t.as("APPLICANT");
    const name = await nameOf(here);
    const elsewhere = cookiesOf(await login(name, "password1").expect(200)).join("; ");
    const me = () => request(t.app.getHttpServer()).get("/api/v1/me").set("Cookie", elsewhere);
    await me().expect(200);
    await here.put("/me/password", { current: "password1", next: "password2" }).expect(204);
    await me().expect(401);
    await here.get("/me").expect(200);
    await login(name, "password2").expect(200);
  });

  it("slows down guessing the current password from a signed-in browser", async () => {
    const c = await t.as("APPLICANT");
    for (let i = 0; i < 3; i++) await c.put("/me/password", { current: "wrong-password", next: "password2" }).expect(422);
    await c.put("/me/password", { current: "password1", next: "password2" }).expect(429);
  });

  it("keeps no readable enrollment token, and still answers a retry with the same one", async () => {
    const admin = await t.as("ADMIN");
    const key = randomUUID();
    const send = () => admin.agent.post("/api/v1/daemons/enrollments").set("Idempotency-Key", key).send({ name: "bench" });
    const first = await send().expect(201);
    assert.match(first.body.commands.linux, /pre_/);
    const [row] = await t.db.select().from(idempotencyKeys).where(eq(idempotencyKeys.key, key));
    assert.equal(row.statusCode, 201);
    assert.equal(row.response, null);
    const again = await send().expect(201);
    assert.equal(again.headers["idempotent-replayed"], "true");
    assert.deepEqual(again.body, first.body);
  });
});

describe("links to stored files", () => {
  it("stay the same for a while and are good for one to two times the asked time", () => {
    const start = 1_800_000_000_000;
    assert.equal(linkExpiry(300, start), linkExpiry(300, start + 299_000));
    for (const at of [0, 1, 150, 299]) {
      const left = linkExpiry(300, start + at * 1000) - (start / 1000 + at);
      assert.ok(left > 300 && left <= 600, String(left));
    }
  });
});

describe("configuration", () => {
  const GOOD = { NODE_ENV: "production", DATABASE_URL: "postgresql://localhost/x", PLATERELAY_SECRET: "x".repeat(32), PLATERELAY_PUBLIC_ORIGIN: "https://print.example.com/" };

  it("refuses to start in production with something missing, and names all of it", () => {
    assert.throws(
      () => loadConfig({ NODE_ENV: "production" }),
      (e: Error) => e instanceof ConfigError && ["DATABASE_URL", "PLATERELAY_SECRET", "PLATERELAY_PUBLIC_ORIGIN"].every((k) => e.message.includes(k)),
    );
    for (const bad of ["http://print.example.com", "https://print.example.com/panel", "print.example.com"]) assert.throws(() => loadConfig({ ...GOOD, PLATERELAY_PUBLIC_ORIGIN: bad }), ConfigError, bad);
    assert.throws(() => loadConfig({ ...GOOD, PLATERELAY_SECRET: "short" }), (e: Error) => !e.message.includes("short\n") && /PLATERELAY_SECRET/.test(e.message));
  });

  it("starts with everything in place, with Secure cookies, and stays lenient in development", () => {
    const c = loadConfig(GOOD);
    assert.equal(c.publicOrigin, "https://print.example.com");
    assert.equal(c.secureCookies, true);
    assert.equal(loadConfig({ PLATERELAY_SECRET: "dev" }).secureCookies, false);
  });

  it("names the variable when a number or the object storage is set wrong", () => {
    const load = (env: NodeJS.ProcessEnv) => () => loadConfig({ PLATERELAY_SECRET: "dev", ...env });
    for (const [key, bad] of [["PORT", "70000"], ["PORT", "http"], ["PLATERELAY_PARSE_WORKERS", "0"], ["PLATERELAY_PARSE_QUEUE", "1.5"], ["PLATERELAY_UPLOAD_MAX_MB", "-1"], ["PLATERELAY_STORAGE", "ftp"], ["PLATERELAY_LOG_LEVEL", "INFO"]])
      assert.throws(load({ [key]: bad }), (e: Error) => e instanceof ConfigError && e.message.includes(key), `${key}=${bad}`);
    assert.throws(load({ PLATERELAY_STORAGE: "oss" }), (e: Error) => e instanceof ConfigError && e.message.includes("PLATERELAY_S3_ENDPOINT"));
    const s3 = { PLATERELAY_STORAGE: "oss", PLATERELAY_S3_ENDPOINT: "https://oss-cn-beijing.example.com", PLATERELAY_S3_BUCKET: "b", PLATERELAY_S3_ACCESS_KEY_ID: "id", PLATERELAY_S3_SECRET_ACCESS_KEY: "key" };
    const { storage } = load(s3)();
    assert.ok(storage.kind === "s3" && storage.region === "oss-cn-beijing" && storage.bucket === "b" && !storage.forcePathStyle);
  });

  it("understands how reverse proxies are given", () => {
    const of = (v?: string) => loadConfig({ PLATERELAY_SECRET: "dev", PLATERELAY_TRUST_PROXY: v }).trustedProxies;
    assert.deepEqual(of(), ["loopback"]);
    assert.equal(of("1"), 1);
    assert.deepEqual(of("127.0.0.1, 172.16.0.0/12,uniquelocal"), ["127.0.0.1", "172.16.0.0/12", "uniquelocal"]);
    for (const bad of ["true", "10.0.0.0/33", "nginx", "10.0.0.1,"]) assert.throws(() => of(bad), ConfigError, bad);
  });

  it("believes a forwarded address only from a trusted proxy", () => {
    const req = (remoteAddress: string, xff?: string) => ({ headers: xff ? { "x-forwarded-for": xff } : {}, socket: { remoteAddress } }) as unknown as IncomingMessage;
    const loopback = (a: string) => a === "127.0.0.1";
    assert.equal(peerIp(req("203.0.113.5", "1.2.3.4"), loopback), "203.0.113.5");
    assert.equal(peerIp(req("127.0.0.1", "1.2.3.4, 203.0.113.5"), loopback), "203.0.113.5");
    assert.equal(peerIp(req("127.0.0.1"), loopback), "127.0.0.1");
    assert.equal(peerIp(req("10.0.0.2", "1.2.3.4, 203.0.113.5"), (_a, hop) => hop < 1), "203.0.113.5");
  });
});
