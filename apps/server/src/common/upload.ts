import { type CallHandler, type ExecutionContext, Inject, Injectable, mixin, type NestInterceptor, PayloadTooLargeException, type Type } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { catchError, from, mergeMap, type Observable } from "rxjs";
import { APP_CONFIG, type AppConfig } from "../config/config.js";
import { Problem } from "./problem.js";

export const payloadTooLarge = (maxBytes: number) => new Problem(413, "payload_too_large", `upload exceeds ${maxBytes} bytes`, { maxBytes });

/** Takes one multipart file field, capped at the deployment's limit for that kind of upload. */
export function UploadInterceptor(field: string, kind: keyof AppConfig["uploadLimits"]): Type<NestInterceptor> {
  @Injectable()
  class Upload implements NestInterceptor {
    private readonly maxBytes: number;
    private readonly inner: NestInterceptor;

    constructor(@Inject(APP_CONFIG) config: AppConfig) {
      this.maxBytes = config.uploadLimits[kind];
      this.inner = new (FileInterceptor(field, { limits: { fileSize: this.maxBytes, files: 1 } }))();
    }

    intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
      return from(this.inner.intercept(ctx, next)).pipe(
        mergeMap((out) => out),
        catchError((e: unknown) => {
          throw e instanceof PayloadTooLargeException ? payloadTooLarge(this.maxBytes) : e;
        }),
      );
    }
  }
  return mixin(Upload);
}
