import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { DAEMON_VERSION, installCommands, upgradeCommand } from "../src/daemons/release.js";

describe("daemon release", () => {
  it("installs the version in this repository", () => {
    const project = readFileSync(join(__dirname, "../../../../daemon/pyproject.toml"), "utf8");
    assert.equal(/^version = "(.+)"$/m.exec(project)?.[1], DAEMON_VERSION);
  });

  it("passes any name on as one plain argument", () => {
    const name = `Tom's $(id) "lab" \`x\` ‘y’; echo`;
    const { linux, windows } = installCommands("https://panel.test", name, "pre_x");
    const args = linux.slice(linux.indexOf("-- ") + 3);
    assert.deepEqual(execFileSync("sh", ["-c", `printf '%s\\n' ${args}`], { encoding: "utf8" }).trimEnd().split("\n"), ["--panel", "https://panel.test", "--token", "pre_x", "--name", name]);
    assert.ok(windows.endsWith(`-Name 'Tom''s $(id) "lab" \`x\` ‘‘y’’; echo'`));
  });

  it("asks for root only where it is needed", () => {
    assert.equal(upgradeCommand("linux"), `sudo platerelay upgrade --version ${DAEMON_VERSION}`);
    assert.equal(upgradeCommand("windows"), `platerelay upgrade --version ${DAEMON_VERSION}`);
  });
});
