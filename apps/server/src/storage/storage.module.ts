import { Controller, Get, Global, Module, Param, Query, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { Problem, notFound } from "../common/problem.js";
import { BlobStore } from "./blobs.service.js";

/**
 * Serves objects of a local backend behind signed links. Links to an S3 backend point at the
 * bucket itself, so this route refuses them.
 */
@Controller("api/v1/blobs")
class BlobsController {
  constructor(private readonly blobs: BlobStore) {}

  @Get(":backendId")
  async download(@Param("backendId") backendId: string, @Query("k") key: string, @Query("e") e: string, @Query("s") sig: string, @Query("n") name: string | undefined, @Req() req: Request, @Res() res: Response) {
    const local = this.blobs.local(backendId);
    if (!local || typeof key !== "string" || typeof sig !== "string" || !local.verify(key, Number(e), sig, name ?? "")) {
      throw new Problem(403, "FORBIDDEN", "the link is wrong or has expired");
    }
    const row = await this.blobs.byKey(backendId, key);
    /* An object never changes once written, so a browser may use its copy for as long as the link is good. */
    res.setHeader("Cache-Control", `private, max-age=${Math.max(0, Number(e) - Math.floor(Date.now() / 1000))}, immutable`);
    if (row) res.setHeader("ETag", `"${row.sha256}"`);
    if (row && !row.purgedAt && req.fresh) return res.status(304).end();
    let stream;
    try {
      stream = await local.get(key);
    } catch {
      res.removeHeader("Cache-Control");
      res.removeHeader("ETag");
      throw notFound("file");
    }
    res.setHeader("Content-Type", row?.contentType ?? "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (name) res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);
    stream.pipe(res);
  }
}

@Global()
@Module({
  controllers: [BlobsController],
  providers: [BlobStore],
  exports: [BlobStore],
})
export class StorageModule {}
