import { createHash } from "node:crypto";
import { statfs } from "node:fs/promises";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { isDeepStrictEqual } from "node:util";
import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { and, eq, isNull, sql } from "drizzle-orm";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { uuidv7 } from "../common/uuid.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { blobs, storageBackends } from "../db/schema.js";
import { LocalDiskStorage } from "./local-disk.storage.js";
import { S3Storage } from "./s3.storage.js";
import type { ObjectStorage } from "./storage.js";

export type BlobCategory = "files" | "previews" | "store-photos" | "end-photos" | "timelapses" | "avatars" | "site-images";

export const BLOB_ROUTE = "/api/v1/blobs";

/**
 * File storage. Every stored object has a row in `blobs` naming the backend that holds it, so
 * objects stay readable where they were written when the active backend changes. New objects go
 * to the one active backend; v1 configures it from the environment (a local directory by default).
 */
@Injectable()
export class BlobStore implements OnModuleInit {
  private readonly log = new Logger("Storage");
  private readonly backends = new Map<string, ObjectStorage>();
  private activeId: string | null = null;

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Finds the configured backend by its location, or registers it, and makes it the active one. */
  async onModuleInit() {
    const c = this.config.storage;
    const location = c.kind === "s3" ? { endpoint: c.endpoint, region: c.region, bucket: c.bucket, prefix: "", pathStyle: c.forcePathStyle } : { directory: join(this.config.dataDir, "storage") };
    const kind = c.kind === "s3" ? ("S3" as const) : ("LOCAL" as const);
    const id = await this.db.transaction(async (tx) => {
      const rows = await tx.select().from(storageBackends).for("update");
      /* Compared by value: the database returns the keys of a stored object in its own order. */
      const same = rows.find((r) => r.kind === kind && isDeepStrictEqual(r.location, location));
      const active = rows.find((r) => r.state === "ACTIVE");
      if (same && active?.id === same.id) return same.id;
      if (active) await tx.update(storageBackends).set({ state: "READ_ONLY" }).where(eq(storageBackends.id, active.id));
      if (same) {
        await tx.update(storageBackends).set({ state: "ACTIVE", retiredAt: null }).where(eq(storageBackends.id, same.id));
        return same.id;
      }
      const [row] = await tx
        .insert(storageBackends)
        .values({ name: kind === "LOCAL" ? "本地目录" : c.kind === "s3" ? c.bucket : "S3", kind, location, fromEnv: true, state: "ACTIVE" })
        .returning({ id: storageBackends.id });
      return row.id;
    });
    this.activeId = id;
    for (const r of await this.db.select().from(storageBackends)) {
      if (r.id === id) this.backends.set(r.id, c.kind === "s3" ? new S3Storage(c) : new LocalDiskStorage((location as { directory: string }).directory, this.config.secret, `${this.config.publicOrigin}${BLOB_ROUTE}/${r.id}`));
      else if (r.kind === "LOCAL") this.backends.set(r.id, new LocalDiskStorage((r.location as { directory: string }).directory, this.config.secret, `${this.config.publicOrigin}${BLOB_ROUTE}/${r.id}`));
      /* An S3 backend that is no longer the configured one has no credentials here: its objects cannot be read until it is configured again. */
    }
    this.log.log(`file storage: ${kind === "LOCAL" ? (location as { directory: string }).directory : c.kind === "s3" ? `${c.endpoint}/${c.bucket}` : ""}`);
  }

  private backend(id: string): ObjectStorage {
    const b = this.backends.get(id);
    if (!b) throw new Error(`storage backend ${id} is not available`);
    return b;
  }

  /** The local backend that serves a signed link, when the link points at one. */
  local(backendId: string): LocalDiskStorage | undefined {
    const b = this.backends.get(backendId);
    return b instanceof LocalDiskStorage ? b : undefined;
  }

  /** Writes the object, then registers it. An object written without a row (a crash in between) is an orphan the clean-up can find. */
  async put(category: BlobCategory, data: Uint8Array, contentType: string, tx: Tx = this.db): Promise<string> {
    const backendId = this.activeId!;
    const id = uuidv7();
    const key = `${category}/${id}`;
    await this.backend(backendId).put(key, data, contentType);
    await tx.insert(blobs).values({ id, backendId, key, category, sha256: createHash("sha256").update(data).digest("hex"), sizeBytes: data.byteLength, contentType });
    return id;
  }

  async row(blobId: string, tx: Tx = this.db) {
    const [b] = await tx.select().from(blobs).where(eq(blobs.id, blobId));
    return b;
  }

  /** A short-lived link a browser can open; null when the object is gone. Permission checks happen before calling this. */
  async url(blobId: string | null | undefined, ttlSeconds = 300, downloadName?: string): Promise<string | null> {
    if (!blobId) return null;
    const b = await this.row(blobId);
    if (!b || b.purgedAt || !this.backends.has(b.backendId)) return null;
    return this.backend(b.backendId).signedUrl(b.key, ttlSeconds, downloadName);
  }

  async byKey(backendId: string, key: string) {
    const [b] = await this.db.select().from(blobs).where(and(eq(blobs.backendId, backendId), eq(blobs.key, key)));
    return b;
  }

  async read(blobId: string): Promise<Readable> {
    const b = await this.row(blobId);
    if (!b || b.purgedAt) throw new Error(`blob ${blobId} is gone`);
    return this.backend(b.backendId).get(b.key);
  }

  /** Deletes the object; the row stays with purged_at set. */
  async purge(blobId: string, tx: Tx = this.db) {
    const b = await this.row(blobId, tx);
    if (!b || b.purgedAt) return;
    await this.backend(b.backendId).delete(b.key);
    await tx.update(blobs).set({ purgedAt: new Date() }).where(eq(blobs.id, blobId));
  }

  /** Writes, reads back and deletes a small object. Null when the backend is not known here. */
  async test(backendId: string): Promise<{ ok: boolean; detail: string | null } | null> {
    const b = this.backends.get(backendId);
    if (!b) return null;
    const key = `probe/${uuidv7()}`;
    try {
      await b.put(key, Buffer.from("platerelay"), "text/plain");
      const chunks: Buffer[] = [];
      for await (const c of await b.get(key)) chunks.push(Buffer.from(c as Uint8Array));
      await b.delete(key);
      return Buffer.concat(chunks).toString() === "platerelay" ? { ok: true, detail: null } : { ok: false, detail: "read back different bytes" };
    } catch (e) {
      return { ok: false, detail: (e as Error).message };
    }
  }

  /** What the active local backend holds, and how full its disk is. */
  async usage() {
    const c = this.config.storage;
    const directory = c.kind === "s3" ? `${c.endpoint}/${c.bucket}` : join(this.config.dataDir, "storage");
    const [{ used, count }] = await this.db
      .select({ used: sql<number>`coalesce(sum(${blobs.sizeBytes}), 0)::bigint`, count: sql<number>`count(*)::int` })
      .from(blobs)
      .where(and(eq(blobs.backendId, this.activeId!), isNull(blobs.purgedAt)));
    let diskUsedBytes: number | null = null;
    let diskTotalBytes: number | null = null;
    if (c.kind !== "s3") {
      try {
        const s = await statfs(this.config.dataDir);
        diskTotalBytes = s.blocks * s.bsize;
        diskUsedBytes = (s.blocks - s.bfree) * s.bsize;
      } catch {
        /* Not readable on this platform: shown as unknown. */
      }
    }
    return { kind: "LOCAL" as const, directory, usedBytes: Number(used), fileCount: count, diskUsedBytes, diskTotalBytes };
  }
}
