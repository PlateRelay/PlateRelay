import assert from "node:assert/strict";
import { Writable } from "node:stream";
import { describe, it } from "node:test";
import pino from "pino";
import { type LogLevel, localTime, pinoOptions } from "../src/common/logging.js";

function capture(level: LogLevel = "info") {
  const lines: Record<string, unknown>[] = [];
  const sink = new Writable({
    write(chunk, _enc, done) {
      lines.push(JSON.parse(String(chunk)) as Record<string, unknown>);
      done();
    },
  });
  return { log: pino(pinoOptions(level), sink), lines };
}

describe("the log", () => {
  it("writes the shared fields: a level name in capitals, a time with its offset, the service and the version", () => {
    const { log, lines } = capture();
    log.debug("hidden");
    log.warn({ daemonId: "d1" }, "daemon disconnected");
    log.fatal("gone");
    assert.deepEqual(lines.map((l) => [l.level, l.msg]), [["WARN", "daemon disconnected"], ["ERROR", "gone"]]);
    assert.match(String(lines[0].time), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}[+-]\d\d:\d\d$/);
    assert.equal(lines[0].service, "panel");
    assert.match(String(lines[0].version), /^\d+\.\d+/);
    assert.equal(lines[0].daemonId, "d1");
  });

  it("gives the same instant whatever the offset", () => {
    const at = new Date("2026-12-24T12:37:12.345Z");
    assert.equal(new Date(localTime(at)).getTime(), at.getTime());
  });

  it("hides secret fields at any depth, and keeps the rest", () => {
    const { log, lines } = capture();
    log.info({ headers: { Cookie: "pr_session=abc", accept: "x" }, printers: [{ id: 1, accessCode: "12345678" }] }, "x");
    assert.deepEqual(lines[0].headers, { Cookie: "[redacted]", accept: "x" });
    assert.deepEqual(lines[0].printers, [{ id: 1, accessCode: "[redacted]" }]);
  });

  it("keeps the values of a failed query and the signature of a link out of errors, and names the cause", () => {
    const { log, lines } = capture();
    const cause = Object.assign(new Error("duplicate key"), { code: "23505" });
    log.error({ err: new Error("Failed query: insert into x values ($1)\nparams: hunter2,\nsecond", { cause }) }, "x");
    log.error({ err: new Error("GET https://s3.example.com/b/k?X-Amz-Signature=deadbeef failed") }, "x");
    const text = JSON.stringify(lines);
    for (const secret of ["hunter2", "second", "deadbeef"]) assert.ok(!text.includes(secret), secret);
    const err = lines[0].err as { type: string; message: string; code: string; stack: string };
    assert.equal(err.code, "23505");
    assert.match(err.message, /insert into x.*duplicate key/s);
    assert.match(err.stack, / at /);
  });
});
