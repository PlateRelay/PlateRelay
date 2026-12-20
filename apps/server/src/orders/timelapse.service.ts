import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import type { Schemas } from "../common/contract.js";
import { notFound, Problem } from "../common/problem.js";
import { DB, type Db } from "../db/db.js";
import { blobs, printJobs, timelapses } from "../db/schema.js";
import { BlobStore } from "../storage/blobs.service.js";

const LINK_SECONDS = 300;

/** Time-lapse videos of an order's prints, in the order they were recorded. */
@Injectable()
export class TimelapseService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly blobStore: BlobStore,
  ) {}

  async list(orderId: string): Promise<Schemas["Timelapse"][]> {
    const rows = await this.db
      .select({ id: timelapses.id, part: timelapses.part, createdAt: timelapses.createdAt, sizeBytes: blobs.sizeBytes })
      .from(timelapses)
      .innerJoin(printJobs, eq(printJobs.id, timelapses.jobId))
      .innerJoin(blobs, eq(blobs.id, timelapses.blobId))
      .where(eq(printJobs.orderId, orderId))
      .orderBy(asc(timelapses.createdAt), asc(timelapses.part));
    return rows.map((r) => ({ id: r.id, part: r.part, sizeBytes: r.sizeBytes, createdAt: r.createdAt.toISOString() }));
  }

  async url(orderId: string, timelapseId: string): Promise<string> {
    const [t] = await this.db
      .select({ blobId: timelapses.blobId })
      .from(timelapses)
      .innerJoin(printJobs, eq(printJobs.id, timelapses.jobId))
      .where(and(eq(timelapses.id, timelapseId), eq(printJobs.orderId, orderId)));
    if (!t) throw notFound("timelapse");
    const url = await this.blobStore.url(t.blobId, LINK_SECONDS);
    if (!url) throw new Problem(410, "FILE_EXPIRED", "the video is no longer kept");
    return url;
  }
}
