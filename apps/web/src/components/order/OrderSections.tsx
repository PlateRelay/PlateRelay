import type { components } from "@platerelay/shared/api";
import { API_PREFIX } from "@platerelay/shared/api";
import { Download } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { bedName } from "@/components/dispatch/PrintDialog";
import { nozzleText } from "@/components/printer/status";
import { SliceThumb } from "@/components/SliceThumb";
import { useOrderT } from "@/i18n/order";
import { colourWord } from "@/lib/colourWord";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";

/* Parts of the order detail page that the console and the applicant side share. */

type Detail = components["schemas"]["OrderDetail"];

export const CARD = "rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]";
export const LABEL = "text-xs text-muted-foreground";
export const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;
export const baseName = (name: string) => name.replace(/\.gcode\.3mf$/i, "");

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex h-6 items-center justify-between px-1">
        <h2 className="m-0 text-[13px] font-semibold text-muted-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Pair({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={LABEL}>{label}</span>
      <span className={cn("text-sm font-semibold", mono && "font-mono")}>{children}</span>
    </div>
  );
}

/** The file an order prints: its slice, the figures that matter and the filaments; `children` adds what a side needs below. */
export function FileSection({ order: o, version, children }: { order: Detail; version?: Detail["activeVersion"]; children?: ReactNode }) {
  const { t } = useOrderT();
  const { t: tm } = useTranslation();
  /* Review looks at the version waiting for a decision rather than the one in force. */
  const v = version ?? o.activeVersion;
  const plate = version?.plate ?? o.plate;
  const fileName = version?.fileName ?? o.fileName;
  const download = o.actions.includes("downloadVersionFile") && v.fileAvailable;
  return (
    <Section title={t("orderDetail.section.file")}>
      <div className={cn(CARD, "flex flex-col gap-4 p-4")}>
        <div className="flex min-w-0 items-center gap-3">
          <SliceThumb url={plate.thumbnailUrl} colour={plate.filaments[0]?.colour ?? null} label={fileName ?? ""} className="size-14" />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-sm font-semibold">{fileName}</span>
            {/* Only worth a number once there is more than one version. */}
            {(o.versions?.length ?? 1) > 1 && <span className="text-xs text-muted-foreground">{t("orderDetail.version", { n: v.n })}</span>}
          </span>
          {download && (
            <a href={`${API_PREFIX}/orders/${o.id}/versions/${v.n}/file`} download aria-label={t("orderDetail.download")} title={t("orderDetail.download")} className="grid size-11 flex-none place-items-center rounded-full bg-muted text-foreground hover:bg-track">
              <Download className="size-[18px]" />
            </a>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Pair label={t("orderDetail.model")}>{plate.modelName?.replace(/^Bambu Lab /, "") ?? plate.modelId}</Pair>
          <Pair label={t("orderDetail.nozzle")}>{`${nozzleText(plate.nozzles)} mm`}</Pair>
          <Pair label={t("orderDetail.duration")}>{formatDuration(plate.printSeconds)}</Pair>
          <Pair label={t("orderDetail.filament")}>{`${Math.round(plate.weightGrams)} g`}</Pair>
        </div>
        {plate.filaments.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {plate.filaments.map((f) => (
              <li key={f.slot} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted pr-2.5 pl-1.5 text-sm">
                <i className="size-4 rounded-full shadow-[inset_0_0_0_1px_var(--border-strong)]" style={{ background: f.colour }} aria-hidden />
                <span className="font-semibold">{`${f.material} · ${tm(`colourWord.${colourWord(f.colour)}`)}`}</span>
                <span className="text-muted-foreground">{`${Math.round(f.usedGrams)} g`}</span>
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </Section>
  );
}

function answerText(value: components["schemas"]["Answer"]["value"]): string {
  if (value == null || value === "") return "—";
  return Array.isArray(value) ? value.join("、") : String(value);
}

export function InfoSection({ order: o }: { order: Detail }) {
  const { t } = useOrderT();
  const { t: tm } = useTranslation();
  const rows: [string, string][] = [
    ...(o.answers ?? []).map((a): [string, string] => [a.label, answerText(a.value)]),
    [t("orderDetail.colourPref"), t(`orderDetail.colour.${o.colourPref}`)],
    [t("orderDetail.bed"), o.bedType ? t("orderDetail.bedSame", { bed: bedName(o.bedType, tm) }) : bedName(null, tm)],
  ];
  return (
    <Section title={t("orderDetail.section.info")}>
      <dl className={cn(CARD, "m-0 flex flex-col")}>
        {rows.map(([label, value], i) => (
          <div key={i} className="flex gap-4 px-4 py-3 shadow-[0_-1px_0_var(--border)] first:shadow-none">
            <dt className="w-[96px] flex-none pt-px text-xs/5 text-muted-foreground">{label}</dt>
            <dd className="m-0 min-w-0 text-sm/5 [overflow-wrap:anywhere] whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

