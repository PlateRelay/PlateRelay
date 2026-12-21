import { ImagePlus, ZoomIn, ZoomOut } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useMeT } from "@/i18n/me";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { setSession } from "@/lib/session";
import { toast } from "@/lib/toast";

/*
 * Cropping a new photo: the picture sits under a round window, drags to move and zooms with the
 * slider (or the wheel); 完成 uploads the part inside the circle as a 512px square. Phones get the
 * whole screen in dark, desktop a dialog.
 */

const OUT = 512;
const MAX_ZOOM = 4;

export function pickImage(onPick: (file: File) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = () => input.files?.[0] && onPick(input.files[0]);
  input.click();
}

export function AvatarCrop({ file, phone, onClose, onPick }: { file: File; phone: boolean; onClose: () => void; onPick: (file: File) => void }) {
  const { t } = useMeT();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(320);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setImg(image);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setFailed(false);
    };
    /* A file that cannot be read must not leave the previous picture ready to upload. */
    setImg(null);
    image.onerror = () => setFailed(true);
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize(Math.min(el.clientWidth, el.clientHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [img]);

  // The circle leaves a margin inside the square; the picture always covers the circle.
  const circle = size - 32;
  const base = img ? circle / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const scale = base * zoom;
  const w = img ? img.naturalWidth * scale : 0;
  const h = img ? img.naturalHeight * scale : 0;
  const clamp = (o: { x: number; y: number }, s = scale) => {
    const mx = img ? Math.max(0, (img.naturalWidth * s - circle) / 2) : 0;
    const my = img ? Math.max(0, (img.naturalHeight * s - circle) / 2) : 0;
    return { x: Math.max(-mx, Math.min(mx, o.x)), y: Math.max(-my, Math.min(my, o.y)) };
  };
  const setZoomClamped = (z: number) => {
    const next = Math.max(1, Math.min(MAX_ZOOM, z));
    setZoom(next);
    setOffset((o) => clamp({ x: (o.x * next) / zoom, y: (o.y * next) / zoom }, base * next));
  };

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d) setOffset(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }));
  };

  const done = async () => {
    if (!img) return;
    const side = circle / scale;
    const sx = img.naturalWidth / 2 - offset.x / scale - side / 2;
    const sy = img.naturalHeight / 2 - offset.y / scale - side / 2;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = OUT;
    canvas.getContext("2d")!.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
    if (!blob) return;
    setBusy(true);
    const r = await attempt(
      api.PUT("/me/avatar", {
        params: { header: { "Idempotency-Key": idempotencyKey() } },
        body: { file: "" },
        bodySerializer: () => {
          const form = new FormData();
          form.append("file", blob, "avatar.jpg");
          return form;
        },
      }),
    );
    setBusy(false);
    if (!r.ok) return toast.failed(t(r.failure.code === "PAYLOAD_TOO_LARGE" ? "avatar.tooLarge" : r.failure.code === "UNSUPPORTED_FILE" ? "avatar.unsupported" : "login.error.OTHER"));
    setSession(r.data);
    toast.success(t("avatar.saved"));
    onClose();
  };

  const stage = (
    <div
      ref={box}
      className="relative aspect-square w-full touch-none overflow-hidden select-none"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onWheel={(e) => setZoomClamped(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))}
    >
      {img && (
        <img
          src={img.src}
          alt=""
          draggable={false}
          className="absolute top-1/2 left-1/2 max-w-none"
          style={{ width: w, height: h, transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))` }}
        />
      )}
      {failed && <p className="absolute inset-0 m-0 grid place-items-center text-sm">{t("avatar.unsupported")}</p>}
      {/* Everything outside the circle dimmed, a thin ring on its edge. */}
      <i className="pointer-events-none absolute rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,.55),inset_0_0_0_1.5px_rgba(255,255,255,.8)]" style={{ inset: 16 }} />
    </div>
  );
  const slider = (
    <div className="flex items-center gap-3">
      <button type="button" aria-label={t("avatar.zoomOut")} onClick={() => setZoomClamped(zoom / 1.25)} className="grid size-8 place-items-center">
        <ZoomOut className="size-[18px]" />
      </button>
      <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} aria-label={t("avatar.zoom")} onChange={(e) => setZoomClamped(Number(e.target.value))} className="h-1 flex-1 accent-current" />
      <button type="button" aria-label={t("avatar.zoomIn")} onClick={() => setZoomClamped(zoom * 1.25)} className="grid size-8 place-items-center">
        <ZoomIn className="size-[18px]" />
      </button>
    </div>
  );
  const AGAIN_PHONE = "inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-5 text-sm font-semibold";
  const AGAIN_DESKTOP = "inline-flex h-9 items-center gap-2 rounded-full bg-muted px-4 text-sm font-semibold";
  const again = (className: string) => (
    <button type="button" onClick={() => pickImage(onPick)} className={className}>
      <ImagePlus className="size-4" />
      {t("avatar.choose")}
    </button>
  );

  if (phone)
    return (
      <div role="dialog" aria-modal aria-label={t("avatar.title")} className="fixed inset-0 z-50 flex flex-col bg-neutral-950 text-white">
        <header className="flex h-16 items-center justify-between px-4">
          <button type="button" onClick={onClose} className="h-10 px-1 text-[15px] font-semibold">
            {t("cancel")}
          </button>
          <h1 className="m-0 text-base font-semibold">{t("avatar.title")}</h1>
          <Button size="sm" className="h-9 rounded-full bg-white px-4 text-neutral-950 hover:bg-neutral-200" pending={busy} disabled={!img || failed} onClick={() => void done()}>
            {t("done")}
          </Button>
        </header>
        <div className="flex flex-1 items-center bg-neutral-900">{stage}</div>
        <div className="flex flex-col items-center gap-6 px-6 pt-6 pb-10">
          <div className="w-full">{slider}</div>
          {again(AGAIN_PHONE)}
        </div>
      </div>
    );
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      title={t("avatar.title")}
      width={440}
      actions={
        <>
          <Button variant="soft" size="lg" className="h-11" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="ink" size="lg" className="h-11" pending={busy} disabled={!img || failed} onClick={() => void done()}>
            {t("done")}
          </Button>
        </>
      }
    >
      <div className="overflow-hidden rounded-xl bg-neutral-900">{stage}</div>
      {slider}
      <div className="flex justify-center">{again(AGAIN_DESKTOP)}</div>
    </Dialog>
  );
}
