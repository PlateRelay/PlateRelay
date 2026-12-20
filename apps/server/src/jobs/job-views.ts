import { Inject, Injectable } from "@nestjs/common";
import { eq, inArray } from "drizzle-orm";
import { can, type Ctx, userIdOf } from "../common/ctx.js";
import type { Schemas } from "../common/contract.js";
import { DB, type Db, type Tx } from "../db/db.js";
import { files, orders, orderVersions, printers, printJobs, users } from "../db/schema.js";
import { BlobStore } from "../storage/blobs.service.js";
import type { JobRow } from "./job-engine.js";

const NOBODY: Schemas["Person"] = { id: null, name: "", avatarUrl: null };

/** Print jobs as the API shows them, cut to what the caller may see. */
@Injectable()
export class JobViews {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly blobs: BlobStore,
  ) {}

  async views(ctx: Ctx, rows: JobRow[], tx: Tx = this.db): Promise<Schemas["Job"][]> {
    if (!rows.length) return [];
    const me = userIdOf(ctx);
    const staff = can(ctx, "order:view:any");
    const seeNames = can(ctx, "order:submitter-name:view-others");
    const ids = <T>(f: (j: JobRow) => T | null | undefined) => [...new Set(rows.map(f).filter((x): x is T => x != null))];
    const printerRows = await tx.select({ id: printers.id, name: printers.name }).from(printers).where(inArray(printers.id, ids((j) => j.printerId)));
    const orderIds = ids((j) => j.orderId);
    const orderRows = orderIds.length ? await tx.select({ id: orders.id, number: orders.number, ownerId: orders.ownerId }).from(orders).where(inArray(orders.id, orderIds)) : [];
    const versionIds = ids((j) => j.versionId);
    const versionRows = versionIds.length ? await tx.select({ id: orderVersions.id, n: orderVersions.n }).from(orderVersions).where(inArray(orderVersions.id, versionIds)) : [];
    const fileIds = ids((j) => j.fileId);
    const fileRows = fileIds.length ? await tx.select({ id: files.id, fileName: files.fileName }).from(files).where(inArray(files.id, fileIds)) : [];
    const peopleIds = [...new Set([...ids((j) => j.dispatchedBy), ...ids((j) => j.linkedBy), ...orderRows.map((o) => o.ownerId)])];
    const people = peopleIds.length ? await tx.select({ id: users.id, name: users.displayName }).from(users).where(inArray(users.id, peopleIds)) : [];
    const person = (id: string | null, always = false): Schemas["Person"] | null => {
      if (!id) return null;
      const p = people.find((x) => x.id === id);
      if (!p) return null;
      return always || seeNames || id === me ? { id: p.id, name: p.name, avatarUrl: null } : NOBODY;
    };

    return Promise.all(
      rows.map(async (j) => {
        const o = orderRows.find((x) => x.id === j.orderId);
        const mine = !!o && o.ownerId === me;
        const lp = j.lastProgress as { percent: number; layer: number | null; totalLayers: number | null; reportedAt: string } | null;
        return {
          id: j.id,
          source: j.source,
          printer: { id: j.printerId, name: printerRows.find((p) => p.id === j.printerId)?.name ?? "" },
          runIdentity: j.runIdentity,
          order: o ? { id: o.id, number: o.number, owner: person(o.ownerId) ?? NOBODY, versionN: versionRows.find((v) => v.id === j.versionId)?.n ?? 0 } : null,
          attempt: j.attempt,
          fileName: staff || mine ? (fileRows.find((f) => f.id === j.fileId)?.fileName ?? j.deviceName ?? null) : null,
          plateIndex: j.plateIndex,
          phase: j.phase,
          pausedFrom: j.pausedFrom as "PREPARING" | "PRINTING" | null,
          pauseReason: j.pauseReason,
          outcome: j.outcome,
          failReason: j.failReason,
          observedAt: j.observedAt.toISOString(),
          dispatchedAt: j.dispatchedAt?.toISOString() ?? null,
          dispatchedBy: staff ? person(j.dispatchedBy, true) : null,
          printOptions: (j.printOptions as Schemas["PrintOptions"] | null) ?? null,
          timelapse: j.timelapse,
          startedAt: j.startedAt?.toISOString() ?? null,
          endedAt: j.endedAt?.toISOString() ?? null,
          lastProgress: lp ? { percent: lp.percent, layer: lp.layer ?? null, totalLayers: lp.totalLayers ?? null, reportedAt: lp.reportedAt } : null,
          closure: j.closedAt && j.closureReason ? { at: j.closedAt.toISOString(), reason: j.closureReason as "TECHNICAL_END" | "NO_LONGER_CURRENT" } : null,
          link: j.linkedAt && j.linkBasis ? { at: j.linkedAt.toISOString(), by: staff ? person(j.linkedBy, true) : null, basis: j.linkBasis as "VERIFIED" | "OPERATOR_CONFIRMED" } : null,
          parts: (j.parts as Schemas["Part"][] | null) ?? null,
          skippedParts: j.skippedParts,
          endPhoto: j.endPhotoBlobId && j.endPhotoAt && (staff || mine) ? { capturedAt: j.endPhotoAt.toISOString(), url: (await this.blobs.url(j.endPhotoBlobId)) ?? "" } : null,
        };
      }),
    );
  }

  async view(ctx: Ctx, j: JobRow, tx: Tx = this.db): Promise<Schemas["Job"]> {
    return (await this.views(ctx, [j], tx))[0];
  }

  async byId(jobId: string, tx: Tx = this.db): Promise<JobRow | undefined> {
    const [j] = await tx.select().from(printJobs).where(eq(printJobs.id, jobId));
    return j;
  }
}
