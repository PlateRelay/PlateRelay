import { Body, Controller, Param, Query, Res, UploadedFile, UseInterceptors } from "@nestjs/common";
import type { Response } from "express";
import { type Ctx, ReqCtx } from "../common/ctx.js";
import type { BodyOf, FormFieldsOf, ReplyOf } from "../common/contract.js";
import { Op } from "../common/op.js";
import { validationFailed } from "../common/problem.js";
import { UploadInterceptor } from "../common/upload.js";
import { FilesService } from "../files/files.service.js";
import { OrdersService } from "../orders/orders.service.js";
import { PickupService } from "../orders/pickup.service.js";
import { JobsService } from "../jobs/jobs.service.js";
import { TimelapseService } from "../orders/timelapse.service.js";

type Upload = { originalname: string; buffer: Buffer; mimetype: string } | undefined;

/* Browsers send multipart file names as Latin-1 bytes; they are UTF-8 underneath. */
const fileNameOf = (f: { originalname: string }) => Buffer.from(f.originalname, "latin1").toString("utf8");

@Controller()
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly files: FilesService,
    private readonly pickup: PickupService,
    private readonly jobs: JobsService,
    private readonly timelapses: TimelapseService,
  ) {}

  /* ───────── files ───────── */

  @Op("uploadFile", 202)
  @UseInterceptors(UploadInterceptor("file", "modelFileBytes"))
  upload(@ReqCtx() ctx: Ctx, @UploadedFile() file: Upload): Promise<ReplyOf<"uploadFile">> {
    if (!file) throw validationFailed([{ path: "/file", code: "required" }]);
    return this.files.upload(ctx, fileNameOf(file), file.buffer);
  }

  @Op("getFileCheck")
  fileCheck(@ReqCtx() ctx: Ctx, @Param("fileId") fileId: string): Promise<ReplyOf<"getFileCheck">> {
    return this.files.check(ctx, fileId);
  }

  /* ───────── orders ───────── */

  @Op("submitOrders", 201)
  submit(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"submitOrders">): Promise<ReplyOf<"submitOrders">> {
    return this.orders.submit(ctx, b);
  }

  @Op("listOrders")
  list(@ReqCtx() ctx: Ctx, @Query() q: Record<string, string | undefined>): Promise<ReplyOf<"listOrders">> {
    return this.orders.list(ctx, q);
  }

  @Op("listMyOrders")
  mine(@ReqCtx() ctx: Ctx, @Query() q: Record<string, string | undefined>): Promise<ReplyOf<"listMyOrders">> {
    return this.orders.listMine(ctx, q);
  }

  @Op("getOrderByNumber")
  byNumber(@ReqCtx() ctx: Ctx, @Param("number") n: string): Promise<ReplyOf<"getOrderByNumber">> {
    return this.orders.byNumber(ctx, Number(n));
  }

  @Op("addOrderNote", 201)
  note(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"addOrderNote">): Promise<ReplyOf<"addOrderNote">> {
    return this.orders.addNote(ctx, id, b);
  }

  @Op("listTimelapses")
  async timelapseList(@ReqCtx() ctx: Ctx, @Param("orderId") id: string): Promise<ReplyOf<"listTimelapses">> {
    await this.orders.visible(ctx, id);
    return { items: await this.timelapses.list(id) };
  }

  @Op("viewTimelapse", 302)
  async timelapse(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Param("timelapseId") timelapseId: string, @Res() res: Response) {
    await this.orders.visible(ctx, id);
    res.redirect(302, await this.timelapses.url(id, timelapseId));
  }

  @Op("getOrder")
  get(@ReqCtx() ctx: Ctx, @Param("orderId") id: string): Promise<ReplyOf<"getOrder">> {
    return this.orders.detail(ctx, id);
  }

  @Op("listOrderRecords")
  async records(@ReqCtx() ctx: Ctx, @Param("orderId") id: string): Promise<ReplyOf<"listOrderRecords">> {
    return { items: await this.orders.records(ctx, id) };
  }

  @Op("addDeviceStopNote", 201)
  addNote(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"addDeviceStopNote">): Promise<ReplyOf<"addDeviceStopNote">> {
    return this.orders.addDeviceStopNote(ctx, id, b);
  }

  @Op("downloadVersionFile", 302)
  async download(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Param("n") n: string, @Res() res: Response) {
    res.redirect(302, await this.orders.versionFileUrl(ctx, id, Number(n)));
  }

  @Op("getOrderParts")
  parts(@ReqCtx() ctx: Ctx, @Param("orderId") id: string): Promise<ReplyOf<"getOrderParts">> {
    return this.orders.parts(ctx, id);
  }

  @Op("approveOrder")
  approve(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"approveOrder">): Promise<ReplyOf<"approveOrder">> {
    return this.orders.approve(ctx, id, b);
  }

  @Op("rejectOrder")
  reject(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"rejectOrder">): Promise<ReplyOf<"rejectOrder">> {
    return this.orders.reject(ctx, id, b);
  }

  @Op("reviseOrder", 201)
  revise(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"reviseOrder">): Promise<ReplyOf<"reviseOrder">> {
    return this.orders.revise(ctx, id, b);
  }

  @Op("withdrawRevision")
  withdraw(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"withdrawRevision">): Promise<ReplyOf<"withdrawRevision">> {
    return this.orders.withdraw(ctx, id, b);
  }

  @Op("restoreVersion", 201)
  restore(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Param("n") n: string, @Body() b: BodyOf<"restoreVersion">): Promise<ReplyOf<"restoreVersion">> {
    return this.orders.restore(ctx, id, Number(n), b);
  }

  @Op("cancelOrder")
  cancel(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"cancelOrder">): Promise<ReplyOf<"cancelOrder">> {
    return this.orders.cancel(ctx, id, b);
  }

  @Op("reprintOrder")
  reprint(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"reprintOrder">): Promise<ReplyOf<"reprintOrder">> {
    return this.orders.reprint(ctx, id, b);
  }

  @Op("declineReprint")
  declineReprint(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"declineReprint">): Promise<ReplyOf<"declineReprint">> {
    return this.orders.declineReprint(ctx, id, b);
  }

  @Op("revokeReprintDecline")
  revokeDecline(@ReqCtx() ctx: Ctx, @Param("orderId") id: string): Promise<ReplyOf<"revokeReprintDecline">> {
    return this.orders.revokeReprintDecline(ctx, id);
  }

  @Op("resolveUnknownOrder")
  async resolveUnknown(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"resolveUnknownOrder">): Promise<ReplyOf<"resolveUnknownOrder">> {
    await this.jobs.resolveUnknownOrder(ctx, id, b);
    return this.orders.detail(ctx, id);
  }

  /** Storing needs all three: where it was put, a photo of it, and the tick that the bed is clear. */
  @Op("storeOrder")
  @UseInterceptors(UploadInterceptor("photo", "imageBytes"))
  store(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: FormFieldsOf<"storeOrder">, @UploadedFile() photo: Upload): Promise<ReplyOf<"storeOrder">> {
    const errors = [];
    if (b.expectedStatus !== "PRINTED") errors.push({ path: "/expectedStatus", code: "enum" });
    if (!b.expectedJobId) errors.push({ path: "/expectedJobId", code: "required" });
    if (!/^[A-Z]-[1-9][0-9]*-[1-9][0-9]*$/.test(b.slot ?? "")) errors.push({ path: "/slot", code: "pattern" });
    if (b.bedCleared !== "true") errors.push({ path: "/bedCleared", code: "enum" });
    if (!photo) errors.push({ path: "/photo", code: "required" });
    else if (!/^image\/(jpeg|png|webp)$/.test(photo.mimetype)) errors.push({ path: "/photo", code: "format" });
    if (errors.length) throw validationFailed(errors);
    return this.orders.store(ctx, id, { expectedJobId: b.expectedJobId!, slot: b.slot!, photo: { data: photo!.buffer, contentType: photo!.mimetype } });
  }

  @Op("disposeOrder")
  dispose(@ReqCtx() ctx: Ctx, @Param("orderId") id: string, @Body() b: BodyOf<"disposeOrder">): Promise<ReplyOf<"disposeOrder">> {
    return this.orders.dispose(ctx, id, b);
  }

  /* ───────── pickup ───────── */

  @Op("issuePickupCode", 201)
  issueCode(@ReqCtx() ctx: Ctx, @Param("orderId") id: string): Promise<ReplyOf<"issuePickupCode">> {
    return this.pickup.issue(ctx, id);
  }

  @Op("listStorageSlots")
  slots(): Promise<ReplyOf<"listStorageSlots">> {
    return this.orders.slots();
  }

  @Op("listRedemptions")
  redemptions(@ReqCtx() ctx: Ctx, @Query() q: Record<string, string>): Promise<ReplyOf<"listRedemptions">> {
    return this.pickup.redemptions(ctx, q);
  }

  @Op("lookupPickup")
  lookup(@ReqCtx() ctx: Ctx, @Param("code") code: string): Promise<ReplyOf<"lookupPickup">> {
    return this.pickup.lookup(ctx, code);
  }

  @Op("redeemPickup")
  redeem(@ReqCtx() ctx: Ctx, @Param("code") code: string): Promise<ReplyOf<"redeemPickup">> {
    return this.pickup.redeem(ctx, code);
  }

  /* ───────── queue and dispatch ───────── */

  @Op("getQueue")
  async queue(@ReqCtx() ctx: Ctx): Promise<ReplyOf<"getQueue">> {
    return { items: await this.orders.queue(ctx) };
  }

  @Op("reorderQueue")
  async reorder(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"reorderQueue">): Promise<ReplyOf<"reorderQueue">> {
    return { items: await this.orders.reorder(ctx, b) };
  }
}
