import type { components } from "@platerelay/shared/api";
import { ChevronDown, CircleAlert, File as FileIcon, LoaderCircle, Upload } from "lucide-react";
import { type DragEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SliceThumb } from "@/components/SliceThumb";
import { api, idempotencyKey } from "@/lib/api";
import { formatDuration } from "@/lib/time";
import { uploadFile } from "@/lib/upload";
import { useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";

/*
 * Printing an uploaded .gcode.3mf without an order: choose or drop a file, watch it upload, wait while
 * the panel parses and checks it, then pick a plate. Wrong types and files over the limit are turned
 * away before sending; a damaged or rejected file says so and can be replaced.
 */

type FileCheck = components["schemas"]["FileCheck"];
type Plate = components["schemas"]["Plate"];

const EXTENSION = ".gcode.3mf";
const DEFAULT_LIMIT = 200 * 1024 * 1024;
const POLL_MS = 1000;

export type Upload =
  | { kind: "none"; error: string | null }
  | { kind: "uploading"; name: string; sent: number; total: number; started: number }
  | { kind: "checking"; name: string; fileId: string }
  | { kind: "failed"; name: string; message: string }
  | { kind: "ready"; check: FileCheck; plate: number };

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

/** The upload's state and what can be done with it. */
export function useUpload(open: boolean) {
  const { t } = useTranslation();
  const [state, setState] = useState<Upload>({ kind: "none", error: null });
  const abort = useRef<AbortController | null>(null);
  const limits = useLoad(() => (open ? api.GET("/settings/public").then((r) => r.data) : Promise.resolve(undefined)), [open]);
  const limit = limits.data?.uploadLimits?.modelFileBytes ?? DEFAULT_LIMIT;

  const reset = () => {
    abort.current?.abort();
    setState({ kind: "none", error: null });
  };
  useEffect(() => {
    if (!open) reset();
  }, [open]);

  /* Poll the check until parsing is done. */
  useEffect(() => {
    if (state.kind !== "checking") return;
    let live = true;
    const tick = async () => {
      const { data } = await api.GET("/files/{fileId}/check", { params: { path: { fileId: state.fileId } } }).catch(() => ({ data: undefined }));
      if (!live) return;
      if (!data || data.status === "QUEUED" || data.status === "RUNNING") return void setTimeout(() => live && void tick(), POLL_MS);
      if (data.status === "ERROR") setState({ kind: "failed", name: state.name, message: t("dispatch.file.damaged") });
      else if (data.verdict === "REJECT" || data.plates.length === 0) setState({ kind: "failed", name: state.name, message: t("dispatch.file.rejected") });
      else setState({ kind: "ready", check: data, plate: data.plates[0].index });
    };
    void tick();
    return () => {
      live = false;
    };
  }, [state.kind === "checking" ? state.fileId : null]);

  const choose = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(EXTENSION)) return setState({ kind: "none", error: t("dispatch.file.wrongType", { name: file.name }) });
    if (file.size > limit) return setState({ kind: "none", error: t("dispatch.file.tooLarge", { name: file.name, limit: Math.round(limit / 1024 / 1024) }) });
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState({ kind: "uploading", name: file.name, sent: 0, total: file.size, started: Date.now() });
    try {
      const { status, body } = await uploadFile(file, idempotencyKey(), (sent, total) => setState((s) => (s.kind === "uploading" ? { ...s, sent, total } : s)), controller.signal);
      if (status === 413) return setState({ kind: "none", error: t("dispatch.file.tooLarge", { name: file.name, limit: Math.round(limit / 1024 / 1024) }) });
      const check = body as FileCheck | null;
      if (status >= 300 || !check?.fileId) {
        const code = (body as { code?: string } | null)?.code;
        return setState({ kind: "none", error: code === "UNSUPPORTED_FILE" ? t("dispatch.file.wrongType", { name: file.name }) : t("dispatch.file.uploadFailed") });
      }
      setState({ kind: "checking", name: file.name, fileId: check.fileId });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setState({ kind: "none", error: t("dispatch.file.uploadFailed") });
    }
  };

  const plate: Plate | null = state.kind === "ready" ? (state.check.plates.find((p) => p.index === state.plate) ?? null) : null;
  return { state, limit, plate, choose, reset, setPlate: (index: number) => setState((s) => (s.kind === "ready" ? { ...s, plate: index } : s)) };
}

const ROW = "flex items-center gap-3.5";
const TILE = "grid size-12 flex-none place-items-center rounded-[10px] bg-muted text-muted-foreground";
const LINK = "text-sm font-semibold text-foreground-2 hover:text-foreground";

export function UploadSection({ upload }: { upload: ReturnType<typeof useUpload> }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { state } = upload;
  const pick = () => input.current?.click();
  const hidden = (
    <input
      ref={input}
      type="file"
      accept={EXTENSION}
      hidden
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void upload.choose(f);
      }}
    />
  );
  const replace = (
    <button type="button" onClick={pick} className={cn(LINK, "ml-auto flex-none px-3")}>
      {t("dispatch.file.replace")}
    </button>
  );

  if (state.kind === "none") {
    const drop = (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      const f = e.dataTransfer.files[0];
      if (f) void upload.choose(f);
    };
    return (
      <div className="flex flex-col gap-2">
        {hidden}
        <div
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={cn(
            "flex flex-col items-center gap-2 rounded-[12px] border border-dashed px-4 py-6 text-center",
            state.error ? "border-status-alert-dot" : over ? "border-foreground bg-muted" : "border-border-strong",
          )}
        >
          <Upload className="size-5 text-foreground-2" aria-hidden />
          <span className="text-sm text-foreground-2">
            <button type="button" onClick={pick} className="font-semibold text-foreground underline underline-offset-4">
              {t("dispatch.file.choose")}
            </button>
            {t("dispatch.file.orDrop")}
          </span>
          <span className="text-xs text-muted-foreground">{t("dispatch.file.hint", { limit: Math.round(upload.limit / 1024 / 1024) })}</span>
        </div>
        {state.error && (
          <p role="alert" className="m-0 flex items-center gap-1.5 text-[13px] text-status-alert">
            <CircleAlert className="size-4 flex-none" aria-hidden />
            {state.error}
          </p>
        )}
      </div>
    );
  }

  if (state.kind === "uploading") {
    const percent = state.total ? Math.round((state.sent / state.total) * 100) : 0;
    const seconds = Math.max(0.1, (Date.now() - state.started) / 1000);
    return (
      <div className={ROW}>
        <span className={TILE}>
          <FileIcon className="size-5" aria-hidden />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="flex items-center gap-3">
            <span className="truncate text-sm font-semibold">{state.name}</span>
            <button type="button" onClick={upload.reset} className={cn(LINK, "ml-auto flex-none")}>
              {t("dispatch.file.cancelUpload")}
            </button>
          </span>
          <span className="h-1 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <i className="block h-full rounded-full bg-foreground" style={{ width: `${percent}%` }} />
          </span>
          <span className="flex justify-between text-[13px] text-muted-foreground">
            <span>{t("dispatch.file.progress", { sent: mb(state.sent), total: mb(state.total), speed: mb(state.sent / seconds) })}</span>
            <span>{`${percent}%`}</span>
          </span>
        </span>
      </div>
    );
  }

  if (state.kind === "checking" || state.kind === "failed") {
    return (
      <div className={ROW}>
        {hidden}
        <span className={TILE}>
          <FileIcon className="size-5" aria-hidden />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold">{state.name}</span>
          {state.kind === "checking" ? (
            <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
              {t("dispatch.file.parsing")}
            </span>
          ) : (
            <span role="alert" className="text-[13px] text-status-alert">
              {state.message}
            </span>
          )}
        </span>
        {replace}
      </div>
    );
  }

  const plates = state.check.plates;
  const plate = upload.plate ?? plates[0];
  return (
    <div className={ROW}>
      {hidden}
      <SliceThumb url={plate.thumbnailUrl} colour={plate.filaments[0]?.colour ?? null} label={t("orders.preview")} className="size-12" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold">{state.check.fileName}</span>
        <span className="text-[13px] text-foreground-2">{[plate.modelName?.replace(/^Bambu Lab /, "") ?? plate.modelId, formatDuration(plate.printSeconds), `${Math.round(plate.weightGrams)} g`].join(" · ")}</span>
      </span>
      <span className="relative flex h-9 flex-none items-center rounded-full bg-muted">
        <select
          aria-label={t("dispatch.file.plate")}
          value={plate.index}
          onChange={(e) => upload.setPlate(Number(e.target.value))}
          className="h-full appearance-none rounded-full bg-transparent pr-9 pl-3.5 text-sm font-semibold outline-none"
        >
          {plates.map((p) => (
            <option key={p.index} value={p.index}>
              {t("dispatch.file.plateOf", { n: p.index, total: plates.length })}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
      </span>
      {replace}
    </div>
  );
}
