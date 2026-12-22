import { Body, Controller, Headers, Param, Query, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import { type Ctx, type PanelRequest, ReqCtx } from "../common/ctx.js";
import type { BodyOf, ReplyOf } from "../common/contract.js";
import { Op } from "../common/op.js";
import { notFound, Problem } from "../common/problem.js";
import { DaemonsService } from "../daemons/daemons.service.js";
import { JobsService } from "../jobs/jobs.service.js";
import { DispatchService } from "../printers/dispatch.service.js";
import { SnapshotStore } from "../daemons/snapshot-store.js";
import { OverviewService } from "../overview/overview.service.js";
import { PrintersService } from "../printers/printers.service.js";
import { RealtimeService } from "../realtime/realtime.service.js";

@Controller()
export class PrintersController {
  constructor(
    private readonly printers: PrintersService,
    private readonly overviewService: OverviewService,
    private readonly realtime: RealtimeService,
    private readonly snapshots: SnapshotStore,
    private readonly jobs: JobsService,
    private readonly dispatcher: DispatchService,
    private readonly daemons: DaemonsService,
  ) {}

  @Op("getOverview")
  overview(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getOverview">> {
    return this.overviewService.overview(ctx);
  }

  @Op("getResources")
  resources(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getResources">> {
    return this.overviewService.resources(ctx);
  }

  @Op("getTodo")
  todo(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getTodo">> {
    return this.overviewService.todo(ctx);
  }

  @Op("stream")
  stream(@ReqCtx() ctx: Ctx, @Req() req: PanelRequest, @Res() res: Response) {
    this.realtime.open(ctx, res, req.get("last-event-id"));
  }

  @Op("listPrinters")
  async list(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"listPrinters">> {
    return { items: await this.printers.list(ctx) };
  }

  @Op("createPrinter", 201)
  create(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"createPrinter">): Promise<ReplyOf<"createPrinter">> {
    return this.printers.create(ctx, b);
  }

  @Op("getPrinter")
  get(@ReqCtx() ctx: Ctx, @Param("printerId") id: string): Promise<ReplyOf<"getPrinter">> {
    return this.printers.detail(ctx, id);
  }

  @Op("updatePrinter")
  update(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"updatePrinter">): Promise<ReplyOf<"updatePrinter">> {
    return this.printers.update(ctx, id, b);
  }

  @Op("deletePrinter", 204)
  async remove(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"deletePrinter">): Promise<ReplyOf<"deletePrinter">> {
    await this.printers.remove(ctx, id, b.version);
  }

  @Op("setPrinterOpen")
  setOpen(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"setPrinterOpen">): Promise<ReplyOf<"setPrinterOpen">> {
    return this.printers.setOpen(ctx, id, b);
  }

  @Op("setTrayGrams")
  trayGrams(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Param("unit") unit: string, @Param("slot") slot: string, @Body() b: BodyOf<"setTrayGrams">): Promise<ReplyOf<"setTrayGrams">> {
    return this.printers.setTrayGrams(ctx, id, Number(unit), Number(slot), b.grams);
  }

  @Op("setPrinterStar")
  star(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"setPrinterStar">): Promise<ReplyOf<"setPrinterStar">> {
    return this.printers.setStar(ctx, id, b.starred);
  }

  @Op("setPrinterAccessCode")
  accessCode(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"setPrinterAccessCode">): Promise<ReplyOf<"setPrinterAccessCode">> {
    return this.printers.setAccessCode(ctx, id, b.accessCode);
  }

  @Op("setTrayFilament", 202)
  trayFilament(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Param("unit") unit: string, @Param("slot") slot: string, @Body() b: BodyOf<"setTrayFilament">): Promise<ReplyOf<"setTrayFilament">> {
    return this.printers.setTrayFilament(ctx, id, Number(unit), Number(slot), b);
  }

  @Op("setMaintenance")
  setMaintenance(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"setMaintenance">): Promise<ReplyOf<"setMaintenance">> {
    return this.printers.setMaintenance(ctx, id, b.reason);
  }

  @Op("clearMaintenance")
  clearMaintenance(@ReqCtx() ctx: Ctx, @Param("printerId") id: string): Promise<ReplyOf<"clearMaintenance">> {
    return this.printers.clearMaintenance(ctx, id);
  }

  @Op("getPrinterStorage")
  storage(@Param("printerId") id: string): Promise<ReplyOf<"getPrinterStorage">> {
    return this.printers.storage(id);
  }

  @Op("getDispatchSuggestions")
  async suggestions(): Promise<ReplyOf<"getDispatchSuggestions">> {
    return { items: await this.dispatcher.suggestions() };
  }

  @Op("getDispatchOptions")
  options(@ReqCtx() ctx: Ctx, @Param("printerId") printerId: string, @Query() q: Record<string, string | undefined>): Promise<ReplyOf<"getDispatchOptions">> {
    return this.dispatcher.options(ctx, printerId, { orderId: q.orderId, fileId: q.fileId, plate: q.plate !== undefined ? Number(q.plate) : undefined });
  }

  @Op("dispatchOrder", 202)
  dispatch(@ReqCtx() ctx: Ctx, @Param("printerId") printerId: string, @Body() b: BodyOf<"dispatchOrder">): Promise<ReplyOf<"dispatchOrder">> {
    return this.dispatcher.dispatch(ctx, printerId, b);
  }

  @Op("printFile", 202)
  printFile(@ReqCtx() ctx: Ctx, @Param("printerId") printerId: string, @Body() b: BodyOf<"printFile">): Promise<ReplyOf<"printFile">> {
    return this.dispatcher.printFile(ctx, printerId, b);
  }

  /* ───────── jobs ───────── */

  @Op("getJob")
  job(@ReqCtx() ctx: Ctx, @Param("jobId") id: string): Promise<ReplyOf<"getJob">> {
    return this.jobs.get(ctx, id);
  }

  @Op("linkJobOrder")
  link(@ReqCtx() ctx: Ctx, @Param("jobId") id: string, @Body() b: BodyOf<"linkJobOrder">): Promise<ReplyOf<"linkJobOrder">> {
    return this.jobs.link(ctx, id, b);
  }

  @Op("skipJobParts", 202)
  skipParts(@ReqCtx() ctx: Ctx, @Param("jobId") id: string, @Body() b: BodyOf<"skipJobParts">): Promise<ReplyOf<"skipJobParts">> {
    return this.jobs.skipParts(ctx, id, b);
  }

  @Op("closeUnknownJob")
  closeUnknown(@ReqCtx() ctx: Ctx, @Param("jobId") id: string, @Body() b: BodyOf<"closeUnknownJob">): Promise<ReplyOf<"closeUnknownJob">> {
    return this.jobs.closeUnknownJob(ctx, id, b);
  }

  @Op("listDiscovered")
  async discovered(@Param("daemonId") id: string): Promise<ReplyOf<"listDiscovered">> {
    return { items: await this.daemons.discovered(id) };
  }

  /** Live video needs a media relay that this version does not have; the latest snapshot is what there is. */
  @Op("openCameraSession", 201)
  openCamera(): Promise<ReplyOf<"openCameraSession">> {
    throw new Problem(409, "STREAM_UNAVAILABLE", "live video is not available; snapshots are");
  }

  @Op("stopPrint", 202)
  async stop(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"stopPrint">): Promise<ReplyOf<"stopPrint">> {
    const out = await this.printers.stop(ctx, id, b);
    void this.realtime.commandSent(ctx, id, out.commandId, "job.stop");
    return out;
  }

  @Op("resolveError", 202)
  resolveError(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Param("errorId") errorId: string, @Body() b: BodyOf<"resolveError">): Promise<ReplyOf<"resolveError">> {
    return this.printers.command(ctx, id, "error.resolve", { errorId, action: b.action });
  }

  @Op("controlPrinter", 202)
  async control(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"controlPrinter">): Promise<ReplyOf<"controlPrinter">> {
    const out = await this.printers.command(ctx, id, "control", { action: b.action, args: b.args ?? {} });
    void this.realtime.commandSent(ctx, id, out.commandId, b.action);
    return out;
  }

  @Op("refreshPrinter", 202)
  refresh(@ReqCtx() ctx: Ctx, @Param("printerId") id: string): Promise<ReplyOf<"refreshPrinter">> {
    return this.printers.command(ctx, id, "refresh", {});
  }

  @Op("releasePrinter")
  release(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"releasePrinter">): Promise<ReplyOf<"releasePrinter">> {
    return this.printers.release(ctx, id, b);
  }

  @Op("confirmBedCleared")
  clearBed(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"confirmBedCleared">): Promise<ReplyOf<"confirmBedCleared">> {
    return this.printers.confirmBedCleared(ctx, id, b.expectedJobId);
  }

  @Op("listPrinterEvents")
  events(@Param("printerId") id: string, @Query("cursor") cursor?: string): Promise<ReplyOf<"listPrinterEvents">> {
    return this.printers.events(id, cursor);
  }

  @Op("listPrinterErrors")
  errors(@Param("printerId") id: string, @Query() q: Record<string, string | undefined>): Promise<ReplyOf<"listPrinterErrors">> {
    return this.printers.errors(id, { limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor });
  }

  @Op("listPrinterJobs")
  printerJobs(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Query() q: Record<string, string | undefined>): Promise<ReplyOf<"listPrinterJobs">> {
    return this.printers.jobs(ctx, id, { limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor });
  }

  @Op("putPrinterPresence", 204)
  async presence(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Body() b: BodyOf<"putPrinterPresence">): Promise<ReplyOf<"putPrinterPresence">> {
    await this.realtime.setPresence(ctx, id, b.streamId, true);
  }

  @Op("deletePrinterPresence", 204)
  async leave(@ReqCtx() ctx: Ctx, @Param("printerId") id: string, @Query("streamId") streamId: string): Promise<ReplyOf<"deletePrinterPresence">> {
    await this.realtime.setPresence(ctx, id, streamId, false);
  }

  /** The latest still picture the daemon uploaded. Only the newest one is kept, in memory. */
  @Op("cameraSnapshot")
  snapshot(@Param("printerId") id: string, @Headers("if-none-match") etag: string | undefined, @Res() res: Response) {
    const shot = this.snapshots.get(id);
    if (!shot) throw notFound("snapshot");
    res.set({ ETag: shot.etag, "X-Captured-At": shot.capturedAt, "Cache-Control": "private, no-cache" });
    if (etag === shot.etag) return void res.status(304).end();
    res.type("image/jpeg").send(shot.data);
  }
}
