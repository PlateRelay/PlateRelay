import { Body, Controller, Param } from "@nestjs/common";
import { type Ctx, ReqCtx } from "../common/ctx.js";
import type { BodyOf, ReplyOf } from "../common/contract.js";
import { Op } from "../common/op.js";
import { ResourcesService } from "../resources/resources.service.js";

/** Filament types, the filament catalogue and printer models. */
@Controller()
export class ResourcesController {
  constructor(private readonly resources: ResourcesService) {}

  @Op("listFilamentTypes")
  types(): Promise<ReplyOf<"listFilamentTypes">> {
    return this.resources.listTypes();
  }

  @Op("createFilamentType", 201)
  createType(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"createFilamentType">): Promise<ReplyOf<"createFilamentType">> {
    return this.resources.createType(ctx, b);
  }

  @Op("updateFilamentType")
  updateType(@ReqCtx() ctx: Ctx, @Param("typeId") id: string, @Body() b: BodyOf<"updateFilamentType">): Promise<ReplyOf<"updateFilamentType">> {
    return this.resources.updateType(ctx, id, b);
  }

  @Op("deleteFilamentType", 204)
  deleteType(@ReqCtx() ctx: Ctx, @Param("typeId") id: string, @Body() b: BodyOf<"deleteFilamentType">): Promise<ReplyOf<"deleteFilamentType">> {
    return this.resources.deleteType(ctx, id, b);
  }

  @Op("getCatalog")
  async catalog(): Promise<ReplyOf<"getCatalog">> {
    return { items: await this.resources.catalog() };
  }

  @Op("createCatalogRow", 201)
  createRow(@ReqCtx() ctx: Ctx, @Body() b: BodyOf<"createCatalogRow">): Promise<ReplyOf<"createCatalogRow">> {
    return this.resources.createRow(ctx, b);
  }

  @Op("updateCatalogRow")
  updateRow(@ReqCtx() ctx: Ctx, @Param("rowId") id: string, @Body() b: BodyOf<"updateCatalogRow">): Promise<ReplyOf<"updateCatalogRow">> {
    return this.resources.updateRow(ctx, id, b);
  }

  @Op("deleteCatalogRow", 204)
  deleteRow(@ReqCtx() ctx: Ctx, @Param("rowId") id: string, @Body() b: BodyOf<"deleteCatalogRow">): Promise<ReplyOf<"deleteCatalogRow">> {
    return this.resources.deleteRow(ctx, id, b);
  }

  @Op("listPrinterModels")
  models(): Promise<ReplyOf<"listPrinterModels">> {
    return this.resources.listModels();
  }

  @Op("updatePrinterModel")
  updateModel(@ReqCtx() ctx: Ctx, @Param("modelId") id: string, @Body() b: BodyOf<"updatePrinterModel">): Promise<ReplyOf<"updatePrinterModel">> {
    return this.resources.updateModel(ctx, id, b);
  }
}
