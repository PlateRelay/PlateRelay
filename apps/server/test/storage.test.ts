import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AppConfig } from "../src/config/config.js";
import { openDb } from "../src/db/db.js";
import { storageBackends } from "../src/db/schema.js";
import { BlobStore } from "../src/storage/blobs.service.js";

describe("storage backends", () => {
  it("recognises the configured bucket after a restart instead of registering it again", async () => {
    const handle = await openDb("memory");
    const config = {
      dataDir: "/nonexistent",
      publicOrigin: "http://panel.test",
      secret: Buffer.from("test-secret"),
      storage: { kind: "s3", endpoint: "http://127.0.0.1:1", region: "auto", bucket: "files", accessKeyId: "id", secretAccessKey: "key", forcePathStyle: true },
    } as unknown as AppConfig;
    for (let start = 0; start < 2; start++) await new BlobStore(handle.db, config).onModuleInit();
    const rows = await handle.db.select().from(storageBackends);
    assert.deepEqual(rows.map((r) => r.state), ["ACTIVE"]);
    await handle.close();
  });
});
