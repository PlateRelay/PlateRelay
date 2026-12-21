import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { type Client, startApp, type TestApp } from "./helpers.js";

describe("values in the URL that are not what the contract says", () => {
  let t: TestApp;
  let admin: Client;
  let applicant: Client;

  before(async () => {
    t = await startApp();
    admin = await t.as("ADMIN");
    applicant = await t.as("APPLICANT", "Applicant A");
  });
  after(() => t.close());

  it("treats an id that is not well formed as naming nothing", async () => {
    assert.equal((await admin.get("/orders/not-an-id").expect(404)).body.code, "NOT_FOUND");
    assert.equal((await admin.get("/printers/123").expect(404)).body.code, "NOT_FOUND");
  });

  it("still checks permission first, so a malformed id tells an outsider nothing", async () => {
    assert.equal((await applicant.get("/printers/123/events").expect(403)).body.code, "FORBIDDEN");
  });

  it("refuses a query value of the wrong type with the parameter it was about", async () => {
    const body = (await admin.get("/orders?limit=lots").expect(400)).body;
    assert.equal(body.code, "BAD_REQUEST");
    assert.equal(body.errors[0].path, "/limit");
    await admin.get("/orders?limit=0").expect(400);
    await admin.get("/orders?submittedFrom=yesterday").expect(400);
  });

  it("matches nothing for a status that does not exist instead of failing", async () => {
    const body = (await admin.get("/orders?status=NOPE").expect(200)).body;
    assert.deepEqual(body.items, []);
    assert.equal(body.total, 0);
    await admin.get("/orders?status=QUEUED,NOPE").expect(200);
    assert.deepEqual((await applicant.get("/orders/mine?status=NOPE").expect(200)).body.items, []);
  });

  it("answers a malformed cursor as a bad request, not a server fault", async () => {
    assert.equal((await applicant.get("/orders/mine?cursor=xyz").expect(400)).body.code, "BAD_REQUEST");
  });
});
