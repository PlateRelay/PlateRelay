import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { type Client, FakeDaemon, IDLE, JPEG, startApp, type TestApp, until, x2dTwoPlates } from "./helpers.js";

const TRAYS = [
  { unit: 0, slot: 0, material: "PLA", subType: "GFA00", colour: "#FFFF00", extruders: [1] },
  { unit: 0, slot: 1, material: "PETG", subType: "GFG00", colour: "#FFFFFF", extruders: [2] },
];

describe("an order from submission to pickup, with a daemon on the other end", () => {
  let t: TestApp;
  let admin: Client;
  let staff: Client;
  let applicant: Client;
  let daemon: FakeDaemon;
  let printerId: string;
  let orderId: string;
  let jobRef: string;

  before(async () => {
    t = await startApp();
    admin = await t.as("ADMIN");
    staff = await t.as("STAFF");
    applicant = await t.as("APPLICANT", "Applicant A");
    daemon = await new FakeDaemon(t).enroll();
    await daemon.connect();
  });
  after(async () => {
    await daemon.close();
    await t.close();
  });

  const printer = async () => (await staff.get(`/printers/${printerId}`).expect(200)).body;
  const order = async (as: Client = staff) => (await as.get(`/orders/${orderId}`).expect(200)).body;

  it("refuses a write without an Idempotency-Key and replays one that is repeated", async () => {
    await applicant.agent.post("/api/v1/orders").send({}).expect(428);
    const key = "0123456789abcdef";
    const body = { name: "bench-2" };
    const first = await admin.agent.post("/api/v1/daemons/enrollments").set("Idempotency-Key", key).send(body).expect(201);
    const again = await admin.agent.post("/api/v1/daemons/enrollments").set("Idempotency-Key", key).send(body).expect(201);
    assert.equal(again.headers["idempotent-replayed"], "true");
    assert.deepEqual(again.body, first.body);
    await admin.agent.post("/api/v1/daemons/enrollments").set("Idempotency-Key", key).send({ name: "other" }).expect(409);
  });

  it("answers refusals as problem documents and hides what the caller may not see", async () => {
    const res = await applicant.get("/printers").expect(403);
    assert.match(res.headers["content-type"], /application\/problem\+json/);
    assert.equal(res.body.code, "FORBIDDEN");
    assert.equal(res.body.requestId, res.headers["x-request-id"]);
    await request(t.app.getHttpServer()).get("/api/v1/me").expect(401);
  });

  it("hands a printer's access code to its daemon, and registers nothing when the daemon cannot keep it", async () => {
    daemon.refuseAccessCodes = true;
    const refused = await admin.post("/printers", { daemonId: daemon.daemonId, brand: "sim", serial: "SIM-0009", host: "127.0.0.1:7139", name: "Sim 9", accessCode: "12345678" }).expect(409);
    assert.equal(refused.body.code, "PRINTER_UNREACHABLE");
    daemon.refuseAccessCodes = false;
    assert.equal((await admin.get("/printers").expect(200)).body.items.length, 0);
  });

  it("registers a printer, which stays unreachable until its daemon reports it, and then needs its bed confirmed", async () => {
    const created = await admin.post("/printers", { daemonId: daemon.daemonId, brand: "sim", serial: "SIM-0001", host: "127.0.0.1:7130", name: "Sim 1", accessCode: "12345678" }).expect(201);
    printerId = created.body.id;
    assert.equal(created.body.state, "ATTENTION");
    assert.deepEqual(created.body.reasons, ["OFFLINE"]);
    const code = daemon.received.filter((f) => f.type === "printer.access_code").at(-1);
    assert.deepEqual(code?.body, { printerId, accessCode: "12345678" });
    assert.ok(!JSON.stringify(created.body).includes("12345678"), "the access code never comes back");
    const assign = (await until("printers.assign", () => daemon.received.find((f) => f.type === "printers.assign" && (f.body.printers as unknown[]).length))) as { body: { printers: { printerId: string }[] } };
    assert.equal(assign.body.printers[0].printerId, printerId);

    await daemon.snapshot(printerId, { ...IDLE, trays: TRAYS });
    let p = await printer();
    assert.equal(p.state, "CLEARING_REQUIRED", "a printer never becomes available without someone looking at the bed");
    assert.equal(p.modelId, "N6");
    assert.equal(p.trays.length, 2);

    await staff.post(`/printers/${printerId}/clear-bed`, { expectedState: "CLEARING_REQUIRED", expectedJobId: null }).expect(200);
    p = (await admin.put(`/printers/${printerId}/open`, { version: p.version, open: true }).expect(200)).body;
    assert.equal(p.state, "AVAILABLE");
    assert.equal(p.openToApplicants, true);
  });

  it("takes an upload, a submission and a review", async () => {
    const check = (await applicant.upload("/files", {}, { field: "file", data: x2dTwoPlates(), name: "two plates.gcode.3mf" }).expect(202)).body;
    assert.equal(check.verdict, "PASS");
    assert.equal(check.plates.length, 2);
    assert.equal(check.plates[0].submittable, true);
    const form = (await applicant.get("/form").expect(200)).body;
    const submitted = await applicant.post("/orders", { fileId: check.fileId, plates: [1], colourPref: "SIMILAR", formVersionId: form.versionId, answers: [] }).expect(201);
    orderId = submitted.body.orders[0].id;
    assert.equal(submitted.body.orders[0].status, "PENDING_REVIEW");

    const other = await t.as("APPLICANT");
    await other.get(`/orders/${orderId}`).expect(404);

    const pending = await order(admin);
    assert.ok(pending.actions.includes("approveOrder"));
    const approved = (await admin.post(`/orders/${orderId}/approve`, { expectedStatus: "PENDING_REVIEW", versionId: pending.activeVersion.id }).expect(200)).body;
    assert.equal(approved.status, "QUEUED");
    assert.equal(approved.queue.position, 1);
    assert.equal(approved.queue.ahead, 0);
    assert.equal(approved.queue.bypassCount, 0);
    assert.deepEqual((await applicant.get(`/orders/by-number/${approved.number}`).expect(200)).body.id, orderId);
    await admin.post(`/orders/${orderId}/approve`, { expectedStatus: "PENDING_REVIEW", versionId: pending.activeVersion.id }).expect(409);
  });

  it("dispatches with a mapping the system proposes, and moves order and printer together", async () => {
    assert.deepEqual((await staff.get("/queue/suggestions").expect(200)).body.items, [{ printerId, orderId }]);
    const options = (await staff.get(`/printers/${printerId}/dispatch-options?orderId=${orderId}`).expect(200)).body;
    assert.equal(options.feasible, true);
    assert.deepEqual(
      options.proposal.map((x: { entry: { sliceSlot: number; tray: object } }) => [x.entry.sliceSlot, x.entry.tray]),
      [
        [1, { unit: 0, slot: 0 }],
        [2, { unit: 0, slot: 1 }],
      ],
    );
    const mapping = options.proposal.map((x: { entry: object }) => x.entry);

    /* Two filaments on one tray is a physical impossibility: refused, whatever reason is given. */
    const bad = await staff.post(`/printers/${printerId}/dispatch`, { orderId, expectedStatus: "QUEUED", expectedState: "AVAILABLE", bedType: "Textured PEI Plate", bedTypeMismatchConfirmed: true, mapping: mapping.map((m: object) => ({ ...m, tray: { unit: 0, slot: 0 }, mismatchReason: "x" })) }).expect(422);
    assert.equal(bad.body.code, "MAPPING_BLOCKED");

    const accepted = await staff.post(`/printers/${printerId}/dispatch`, { orderId, expectedStatus: "QUEUED", expectedState: "AVAILABLE", bedType: "Textured PEI Plate", bedTypeMismatchConfirmed: true, mapping }).expect(202);
    const start = await daemon.command("job.start");
    assert.equal(start.commandId, accepted.body.commandId);
    jobRef = String(start.params.jobRef);
    assert.equal((start.params.mapping as unknown[]).length, 2);

    const o = await order();
    assert.equal(o.status, "DISPATCHED");
    const p = await printer();
    assert.equal(p.state, "WORKING");
    assert.equal(p.job.jobId, jobRef);
    assert.equal(p.job.phase, "TRANSFERRING");

    /* The applicant can no longer cancel; the printer cannot take a second order. */
    assert.equal((await applicant.post(`/orders/${orderId}/cancel`, { expectedStatus: "DISPATCHED", reason: "changed my mind" }).expect(422)).body.code, "ORDER_DISPATCHED");
    await staff.post(`/printers/${printerId}/dispatch`, { orderId, expectedStatus: "QUEUED", expectedState: "AVAILABLE", mapping }).expect(409);
  });

  it("lets the daemon fetch the job's file, and nobody else", async () => {
    const start = daemon.commands("job.start")[0];
    const file = start.params.file as { fileId: string; sizeBytes: number };
    const http = request(t.app.getHttpServer());
    await http.get(`/daemon/v1/files/${file.fileId}?jobRef=${jobRef}`).expect(401);
    const res = await http.get(`/daemon/v1/files/${file.fileId}?jobRef=${jobRef}`).set("Authorization", `Bearer ${daemon.httpToken}`).buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on("data", (c: Buffer) => chunks.push(c));
      r.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    assert.equal(res.status, 200);
    assert.equal((res.body as Buffer).length, file.sizeBytes);
  });

  it("follows what the printer reports: preparing, printing, paused by an error, resumed, finished", async () => {
    await daemon.result(daemon.commands("job.start")[0].commandId, "ACCEPTED", { data: { step: "upload" } });
    await daemon.event(printerId, "job.staged", { jobRef });
    assert.equal((await printer()).job.phase, "PREPARING");
    assert.equal((await order()).status, "DISPATCHED", "only the printer's own report of the start makes it printing");

    await daemon.snapshot(printerId, { ...IDLE, trays: TRAYS, state: "PREPARING", job: { jobRef, runIdentity: "run-1", source: "PANEL", percent: 0 } });
    await daemon.event(printerId, "job.started", { jobRef, data: { runIdentity: "run-1", source: "PANEL" } });
    assert.equal((await order()).status, "PRINTING");

    await daemon.event(printerId, "job.paused", { jobRef, data: { reason: "ERROR" } });
    let p = await printer();
    assert.equal(p.state, "ATTENTION");
    assert.deepEqual(p.reasons, ["ERROR"]);
    assert.equal(p.pauseReason, "ERROR");
    await daemon.event(printerId, "job.resumed", { jobRef });
    assert.equal((await printer()).state, "WORKING");

    await daemon.snapshot(printerId, { ...IDLE, trays: TRAYS, state: "PRINTING", job: { jobRef, runIdentity: "run-1", source: "PANEL", percent: 80, remainingSeconds: 600 } });
    assert.deepEqual((await order(applicant)).progress, { percent: 80, remainingSeconds: 600 });
    const running = await order();
    assert.equal(running.parts?.jobId, jobRef);

    await daemon.event(printerId, "job.finished", { jobRef, data: { runIdentity: "run-1" } });
    /* The same report again, as after a reconnect: applied once. */
    await daemon.event(printerId, "job.finished", { jobRef, data: { runIdentity: "run-1" } });
    assert.equal((await order()).status, "PRINTED");
    p = await printer();
    assert.equal(p.state, "CLEARING_REQUIRED");
    assert.equal(p.trays[0].remainingGrams, 1000 - 111, "the gram count goes down by what the slicer planned");
    await daemon.snapshot(printerId, { ...IDLE, trays: TRAYS });
    assert.equal((await printer()).trays[0].remainingGrams, 1000 - 111, "the same spools reported again do not reset the count");
  });

  it("stores the print, which frees the printer in the same step", async () => {
    const photo = { field: "photo", data: JPEG, name: "shelf.jpg", contentType: "image/jpeg" };
    assert.equal((await staff.upload(`/orders/${orderId}/store`, { expectedStatus: "PRINTED", expectedJobId: jobRef, slot: "Z-1-1", bedCleared: "true" }, photo).expect(422)).body.code, "SLOT_UNKNOWN");
    const stored = await staff.upload(`/orders/${orderId}/store`, { expectedStatus: "PRINTED", expectedJobId: jobRef, slot: "A-1-2", bedCleared: "true" }, photo).expect(200);
    assert.equal(stored.body.status, "READY");
    assert.equal(stored.body.storage.slot, "A-1-2");
    assert.ok(stored.body.storage.photoUrl);
    assert.equal((await printer()).state, "AVAILABLE");
    assert.deepEqual((await staff.get("/pickup/slots").expect(200)).body.occupied, [{ slot: "A-1-2", orderId, orderNumber: stored.body.number }]);
  });

  it("hands the print out against a pickup code, once", async () => {
    await staff.post(`/orders/${orderId}/pickup-code`, { expectedStatus: "READY" }).expect(404);
    const first = (await applicant.post(`/orders/${orderId}/pickup-code`, { expectedStatus: "READY" }).expect(201)).body;
    const second = (await applicant.post(`/orders/${orderId}/pickup-code`, { expectedStatus: "READY" }).expect(201)).body;
    assert.match(second.code, /^PR1-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    await staff.get(`/pickup/${first.code}`).expect(404);
    const found = (await staff.get(`/pickup/${second.code.toLowerCase().replaceAll("-", "")}`).expect(200)).body;
    assert.equal(found.storageSlot, "A-1-2");
    assert.equal((await staff.post(`/pickup/${second.code}/redeem`, { expectedStatus: "READY" }).expect(200)).body.status, "COMPLETED");
    await staff.post(`/pickup/${second.code}/redeem`, { expectedStatus: "READY" }).expect(404);

    const kinds = (await applicant.get(`/orders/${orderId}/records`).expect(200)).body.items.map((r: { kind: string }) => r.kind);
    assert.deepEqual(kinds, ["order.submitted", "order.approved", "dispatch.created", "print.started", "print.paused", "print.resumed", "print.finished", "order.stored", "pickup.code_issued", "pickup.code_issued", "order.redeemed"]);
    await applicant.get(`/jobs/${jobRef}`).expect(403);
    const job = (await staff.get(`/jobs/${jobRef}`).expect(200)).body;
    assert.equal(job.outcome, "FINISHED");
    assert.equal(job.source, "PANEL");
  });

  it("marks the printers unreachable when the daemon goes away, and refuses commands meanwhile", async () => {
    await daemon.close();
    await until("printer unreachable", async () => (await printer()).reasons.includes("OFFLINE"));
    assert.equal((await staff.post(`/printers/${printerId}/refresh`, {}).expect(409)).body.code, "PRINTER_UNREACHABLE");
    await daemon.connect();
    await daemon.snapshot(printerId, { ...IDLE, trays: TRAYS });
    assert.equal((await printer()).state, "CLEARING_REQUIRED", "after losing contact nobody knows what is on the bed");
  });

  it("answers the health check at the site root", async () => {
    await request(t.app.getHttpServer()).get("/healthz").expect(200);
  });

  it("refuses a daemon that signs for another panel", async () => {
    const stranger = await new FakeDaemon(t).enroll("stranger");
    await stranger.connect({ origin: "http://other-panel.test" });
    await until("closed", () => stranger.closeCode !== null);
    assert.equal(stranger.closeCode, 4401);
  });

  it("gives out enrollment tokens a daemon accepts, each good for one use", async () => {
    const { commands } = (await admin.post("/daemons/enrollments", { name: "issued" }).expect(201)).body as { commands: { linux: string } };
    const token = /PLATERELAY_ENROLL_TOKEN=(\S+)/.exec(commands.linux)?.[1] ?? "";
    assert.match(token, /^pre_[A-Za-z0-9_-]{43}$/);
    const issued = await new FakeDaemon(t).enroll("issued", token);
    await issued.connect();
    assert.equal(issued.closeCode, null);
    await issued.close();
    await assert.rejects(new FakeDaemon(t).enroll("again", token));
  });

  it("does not add a printer whose model the daemon has no data for", async () => {
    await daemon.discovery([
      { serial: "SIM-0101", modelId: "N6", supported: true },
      { serial: "SIM-0102", modelId: "X9", supported: false },
    ]);
    const found = (await admin.get(`/daemons/${daemon.daemonId}/discovered`).expect(200)).body.items as { serial: string; supported: boolean }[];
    assert.deepEqual(found.map((f) => [f.serial, f.supported]), [["SIM-0101", true], ["SIM-0102", false]]);
    const add = (serial: string) => admin.post("/printers", { daemonId: daemon.daemonId, brand: "sim", serial, host: "127.0.0.1:7199", name: serial, accessCode: "12345678" });
    assert.equal((await add("SIM-0102").expect(422)).body.code, "MODEL_NOT_SUPPORTED");
    await add("SIM-0101").expect(201);
  });

  it("marks a daemon with an outdated protocol as needing an upgrade, and its printers only as offline", async () => {
    const old = await new FakeDaemon(t).enroll("outdated");
    await old.connect();
    const id = (await admin.post("/printers", { daemonId: old.daemonId, brand: "sim", serial: "SIM-0201", host: "127.0.0.1:7201", name: "Old", accessCode: "12345678" }).expect(201)).body.id;
    const listed = async () => (await admin.get("/daemons").expect(200)).body.items.find((d: { id: string }) => d.id === old.daemonId);
    assert.equal((await listed()).needsUpgrade, false);
    await old.close();

    /* Someone who only knows the daemon's id cannot set the mark. */
    await old.connect({ protocolVersion: "0.9", origin: "http://other-panel.test" });
    assert.equal(old.closeCode, 4401);
    assert.equal((await listed()).needsUpgrade, false);

    await old.connect({ protocolVersion: "0.9" });
    assert.equal(old.closeCode, 4426);
    assert.ok(old.received.some((f) => f.type === "upgrade_required"));
    const d = await listed();
    assert.deepEqual([d.online, d.needsUpgrade, d.protocolVersion], [false, true, "0.9"]);
    assert.deepEqual((await admin.get(`/printers/${id}`).expect(200)).body.reasons, ["OFFLINE"]);

    await old.connect();
    assert.equal((await listed()).needsUpgrade, false);
    await old.close();
  });
});

