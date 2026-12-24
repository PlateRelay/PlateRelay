import type { components } from "@platerelay/shared/api";
import { PRINTERS } from "./printers";

/* Daemons, the printers they hear on the network, and adding one of them as a printer. */

type Daemon = components["schemas"]["Daemon"];
type Discovered = components["schemas"]["DiscoveredPrinter"];
type Detail = components["schemas"]["PrinterDetail"];

const MAIN = PRINTERS[0].daemon!.id;
const FRONT = "0193a000-0000-7000-8000-000000000a02";

const daemon = (id: string, name: string, printerCount: number): Daemon => ({
  id,
  name,
  online: true,
  daemonVersion: "0.1.0",
  protocolVersion: "1.0",
  platform: "linux",
  lastSeenAt: new Date().toISOString(),
  connectedIp: "192.168.1.20",
  latencyMs: 12,
  keyFingerprint: "b39b700a3a7c1d90deb941d3db76f26150d2df5d489115b98ef2c4f49a5468c5",
  keyReplacedAt: null,
  printerCount,
  printerCounts: { available: 0, working: 0, attention: 0, clearingRequired: 0, offline: 0 },
  hostStats: null,
  needsUpgrade: false,
  adapters: [{ brand: "bambu", version: "0.1.0" }],
  version: 1,
});

const GB = 1024 ** 3;
export const DAEMONS: Daemon[] = [
  {
    ...daemon(MAIN, PRINTERS[0].daemon!.name, PRINTERS.length),
    daemonVersion: "0.3.2",
    keyFingerprint: "8bbe5086b49b90a9bb1ce50783e77b6b93006aa652d0ce9c700ffd957e8e81ab",
    printerCounts: { available: 3, working: 4, attention: 1, clearingRequired: 1, offline: 0 },
    hostStats: { reportedAt: new Date().toISOString(), cpuPercent: 12, load1: 0.4, load5: 0.3, load15: 0.2, memUsedBytes: 1.2 * GB, memTotalBytes: 3.8 * GB, diskFreeBytes: 18 * GB, diskTotalBytes: 32 * GB, uptimeSeconds: 86_400, os: "Linux", arch: "arm64" },
  },
  {
    ...daemon(FRONT, "前台电脑", 1),
    platform: "windows",
    daemonVersion: "0.3.1",
    needsUpgrade: true,
    connectedIp: "192.168.1.41",
    latencyMs: 8,
    keyFingerprint: "787d5860e0efb9b276ddccdc199fb90aa7edf58e835b07272d774715f6de4136",
    printerCounts: { available: 1, working: 0, attention: 0, clearingRequired: 0, offline: 0 },
  },
  {
    ...daemon("0193a000-0000-7000-8000-000000000a03", "备用机", 1),
    platform: "docker",
    daemonVersion: "0.3.2",
    online: false,
    connectedIp: null,
    latencyMs: null,
    lastSeenAt: new Date(Date.now() - 20 * 3600_000).toISOString(),
    keyFingerprint: "461a383796a5d111f32a0dc9b1b4eef073331343a7faf2ac6d8150ce2b53089c",
    printerCounts: { available: 0, working: 0, attention: 0, clearingRequired: 0, offline: 1 },
  },
];

export function enrollment() {
  const token = `pre_${Math.random().toString(36).slice(2, 18)}`;
  const panel = location.origin;
  const name = "daemon-3";
  const release = "https://github.com/PlateRelay/PlateRelay/releases/download/v0.1.0";
  return {
    id: crypto.randomUUID(),
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    commands: {
      linux: `curl -fsSL ${release}/install.sh | sudo sh -s -- --panel '${panel}' --token ${token} --name '${name}'`,
      windows: `& ([scriptblock]::Create((irm ${release}/install.ps1))) -Panel '${panel}' -Token ${token} -Name '${name}'`,
      docker: `docker run -d --name platerelay-daemon --restart unless-stopped --network host -e PLATERELAY_ENROLL_TOKEN=${token} -v platerelay-daemon:/data ghcr.io/platerelay/daemon:0.1.0 run --panel '${panel}' --name '${name}'`,
    },
  };
}

const seen = new Date(Date.now() - 20_000).toISOString();
const heard = (serial: string, host: string, modelId: string, name: string, more: Partial<Discovered> = {}): Discovered => ({
  brand: "bambu",
  serial,
  host,
  modelId,
  modelName: `Bambu Lab ${modelId}`,
  name,
  supported: true,
  lastSeenAt: seen,
  claimedBy: null,
  rebind: null,
  ...more,
});

const x2d = PRINTERS.find((p) => p.name === "X2D-01")!;
const DISCOVERED: Discovered[] = [
  heard("00M09A3C1200127", "192.168.0.108", "X2D", "3DP-00M-127"),
  heard("01P00A2B0700044", "192.168.0.112", "P1S", "3DP-01P-044"),
  heard("00M09A3C1100058", "192.168.0.115", "X2D", "3DP-00M-058", {
    rebind: { printerId: "0193a000-0000-7000-8000-000000000199", name: "X2D-04", daemonName: "旧主机", note: "靠窗第二台" },
  }),
  heard("03900B3A2300019", "192.168.0.131", "A9", "3DP-039-019", { modelName: null, supported: false }),
  heard(x2d.serial, x2d.host, "X2D", "3DP-00M-031", { claimedBy: { daemonId: MAIN, daemonName: DAEMONS[0].name, printerId: x2d.id, printerName: x2d.name } }),
  heard("094K0B1D0400208", "192.168.0.120", "H2D", "3DP-00K-208", {
    claimedBy: { daemonId: FRONT, daemonName: "前台电脑", printerId: "0193a000-0000-7000-8000-000000000198", printerName: "H2D-02" },
  }),
];

export const discovered = (daemonId: string) => (DAEMONS.some((d) => d.id === daemonId) ? DISCOVERED : null);

/** Adds a printer like an idle P1S with the given details; a rebind keeps the old ID. */
export function addPrinter(body: { daemonId: string; brand: string; serial: string; host: string; name: string; note?: string | null }): Detail | "taken" {
  const found = DISCOVERED.find((d) => d.serial === body.serial);
  if (found?.claimedBy || PRINTERS.some((p) => p.serial === body.serial)) return "taken";
  const d = DAEMONS.find((x) => x.id === body.daemonId)!;
  const template = PRINTERS.find((p) => p.name === "P1S-05")!;
  const modelId = found?.modelId ?? "P1S";
  const printer: Detail = structuredClone({
    ...template,
    id: found?.rebind?.printerId ?? crypto.randomUUID(),
    name: body.name,
    serial: body.serial,
    host: body.host,
    note: body.note === undefined ? (found?.rebind?.note ?? null) : body.note || null,
    daemon: { id: d.id, name: d.name, online: true, deleted: false },
    modelId,
    modelName: `Bambu Lab ${modelId}`,
    openToApplicants: false,
    job: null,
    createdAt: new Date().toISOString(),
    version: 1,
  });
  PRINTERS.push(printer);
  if (found) Object.assign(found, { rebind: null, claimedBy: { daemonId: d.id, daemonName: d.name, printerId: printer.id, printerName: printer.name } });
  return printer;
}
