import type { components } from "@platerelay/shared/api";
import { API_PREFIX } from "@platerelay/shared/api";
import { Download, HardDrive, ImageUp, Plus, TriangleAlert, X } from "lucide-react";
import { useRef, useState } from "react";
import { MarkdownEditor } from "@/components/console/MarkdownEditor";
import { PrinterGlyph } from "@/components/icons/PrinterGlyph";
import { Button } from "@/components/ui/button";
import { useSettingsT } from "@/i18n/settings";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { toast } from "@/lib/toast";
import { ok, useLoad } from "@/lib/useLoad";
import { cn } from "@/lib/utils";
import {
  Card,
  NumberBox,
  NumberRow,
  Row,
  type SectionData,
  SectionEditor,
  SegmentRow,
  SelectRow,
  SubHead,
  SwitchRow,
  TextRow,
  useEditor,
  useHint,
} from "./form";

type Props = { data: SectionData; onSaved: (s: SectionData) => void };
type Backup = components["schemas"]["Backup"];

/* The panel's own variables, filled in where the text is shown. */
export const NOTICE_VARIABLES = ["最多修改次数", "每人未完成订单上限", "取件码有效期", "文件保留天数", "取件地点", "站点名称"];

function offsetOf(zone: string): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName");
  return `UTC${part?.value.replace("GMT", "") || "+00:00"}`;
}
function zones(current: string): [string, string][] {
  const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [current];
  return (all.includes(current) ? all : [current, ...all]).map((z) => [z, `(${offsetOf(z)}) ${z}`]);
}

export function SiteSection({ data, onSaved }: Props) {
  return (
    <SectionEditor data={data} onSaved={onSaved}>
      <SiteRows info={data.info} />
    </SectionEditor>
  );
}

function SiteRows({ info }: { info: SectionData["info"] }) {
  const { t } = useSettingsT();
  const e = useEditor();
  const [zoneList] = useState(() => zones(String(e.saved.timezone)));
  return (
    <>
      <Card title={t("site.group")}>
        <SiteIcon savedUrl={(info.siteIconUrl as string | null | undefined) ?? null} />
        <TextRow k="orgName" label={t("site.orgName")} />
        <SelectRow k="timezone" label={t("site.timezone")} options={zoneList} width={280} />
        <SelectRow
          k="defaultLocale"
          label={t("site.defaultLocale")}
          options={[
            ["zh-CN", t("site.locale.zh-CN")],
            ["en", t("site.locale.en")],
          ]}
        />
      </Card>
      <Card title={t("site.guests")}>
        <SwitchRow k="overviewPublic" label={t("site.overviewPublic")} note={t("site.overviewPublicHint")} />
        <SwitchRow k="guestFileName" label={t("site.guestFileName")} />
        <SwitchRow k="guestStream" label={t("site.guestStream")} />
      </Card>
    </>
  );
}

const IMAGE_TYPES = "image/png,image/jpeg,image/webp";

function SiteIcon({ savedUrl }: { savedUrl: string | null }) {
  const { t } = useSettingsT();
  const e = useEditor();
  const hint = useHint();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  e.describe("siteIconId", { label: t("site.icon"), show: (v) => (v ? t("set") : t("site.iconDefault")) });
  const id = e.draft.siteIconId as string | null;
  const url = id && preview?.id === id ? preview.url : id && id === e.saved.siteIconId ? savedUrl : null;
  const upload = async (file: File) => {
    setBusy(true);
    const r = await attempt(
      api.POST("/settings/images", {
        params: { header: { "Idempotency-Key": idempotencyKey() } },
        body: { file: "" },
        bodySerializer: () => {
          const form = new FormData();
          form.append("file", file);
          return form;
        },
      }),
    );
    setBusy(false);
    if (!r.ok) return toast.failed(t("error"));
    setPreview({ id: r.data.imageId, url: r.data.url });
    e.set("siteIconId", r.data.imageId);
  };
  return (
    <Row
      k="siteIconId"
      label={t("site.icon")}
      hint={hint({ def: t("site.iconDefault") })}
      control={
        <span className="flex items-center gap-3">
          {url ? (
            <img src={url} alt="" className="size-9 rounded-[10px] object-cover" />
          ) : (
            <span aria-hidden className="grid size-9 place-items-center rounded-[10px] bg-primary text-primary-foreground">
              <PrinterGlyph className="size-5" />
            </span>
          )}
          <Button variant="soft" size="sm" pending={busy} onClick={() => input.current?.click()}>
            <ImageUp />
            {t("change")}
          </Button>
          <input
            ref={input}
            type="file"
            accept={IMAGE_TYPES}
            hidden
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = "";
              if (f) void upload(f);
            }}
          />
        </span>
      }
    />
  );
}

export function OrdersSection({ data, onSaved }: Props) {
  return (
    <SectionEditor data={data} onSaved={onSaved}>
      <OrdersRows />
    </SectionEditor>
  );
}

function OrdersRows() {
  const { t } = useSettingsT();
  const e = useEditor();
  const hint = useHint();
  const policy: [string, string][] = (["REJECT", "WARN", "IGNORE"] as const).map((v) => [v, t(`orders.policy.${v}`)]);
  e.describe("submitNoticeMd", { label: t("orders.submitNotice"), show: (v) => (v ? t("set") : t("notSet")) });
  const stepping = e.draft.revisionBeyondThreshold === "STEP_BACK";
  const d = e.defaults;
  return (
    <>
      <Card title={t("orders.submit")}>
        <SelectRow k="outOfBounds" label={t("orders.outOfBounds")} options={policy} tag={t("tags.newOrders")} />
        <SelectRow k="metadataMismatch" label={t("orders.metadataMismatch")} options={policy} tag={t("tags.newOrders")} />
        <SwitchRow k="showResources" label={t("orders.showResources")} />
        <SwitchRow k="showWait" label={t("orders.showWait")} />
        <NumberRow k="captchaFromNthFile" label={t("orders.captchaFromNthFile")} min={1} max={20} unit={t("unit.count")} />
        <Row
          k="submitNoticeMd"
          label={t("orders.submitNotice")}
          hint={t("orders.submitNoticeHint")}
          below={<MarkdownEditor value={String(e.draft.submitNoticeMd ?? "")} onChange={(v) => e.set("submitNoticeMd", v)} variables={NOTICE_VARIABLES} label={t("orders.submitNotice")} className="h-44" />}
        />
      </Card>
      <Card title={t("orders.queue")}>
        <SelectRow
          k="queueOrder"
          label={t("orders.queueOrder")}
          note={t("orders.queueOrderHint")}
          options={[
            ["SUBMITTED", t("orders.queueBy.SUBMITTED")],
            ["APPROVED", t("orders.queueBy.APPROVED")],
          ]}
        />
        <NumberRow k="maxUnfinishedPerUser" label={t("orders.maxUnfinished")} min={0} max={100} zeroText={t("unlimited")} note={t("orders.zeroUnlimited")} tag={t("tags.newOrders")} />
        <SwitchRow k="applicantPicksBed" label={t("orders.applicantPicksBed")} tag={t("tags.newOrders")} />
      </Card>
      <Card title={t("orders.revision")}>
        <SubHead>{t("orders.revisionFiles")}</SubHead>
        <SwitchRow k="revisionEnabled" label={t("orders.revisionEnabled")} />
        <NumberRow k="revisionMaxCount" label={t("orders.revisionMaxCount")} min={1} max={10} unit={t("unit.times")} />
        <SwitchRow k="dualToSingleCounts" label={t("orders.dualToSingle")} />
        <SubHead>{t("orders.stepBack")}</SubHead>
        <SwitchRow k="revisionBeyondThreshold" label={t("orders.stepBackEnabled")} values={["STEP_BACK", "KEEP"]} />
        {stepping && <StepRule hint={hint({ def: t("orders.stepRuleDefault", { a: d.revisionThresholdMinutes, b: d.revisionMinutesPerStep, c: d.revisionPlacesPerStep }) })} />}
        <SubHead>{t("orders.modelSwitch")}</SubHead>
        <NumberRow k="modelSwitchMax" label={t("orders.modelSwitchMax")} min={0} max={3} unit={t("unit.times")} />
        <SelectRow
          k="modelSwitchPlace"
          label={t("orders.modelSwitchPlace")}
          options={[
            ["KEEP", t("orders.place.KEEP")],
            ["END", t("orders.place.END")],
          ]}
        />
        <NumberRow k="modelSwitchExtraPlaces" label={t("orders.modelSwitchExtra")} min={0} max={20} unit={t("unit.places")} />
      </Card>
      <Card title={t("orders.pickup")}>
        <NumberRow k="pickupCodeMinutes" label={t("orders.pickupCodeMinutes")} min={1} max={60} unit={t("unit.minutes")} />
        <NumberRow k="unclaimedReminderHours" label={t("orders.unclaimedReminder")} min={1} max={168} unit={t("unit.hours")} />
        <TextRow k="pickupLocation" label={t("orders.pickupLocation")} width={240} />
      </Card>
    </>
  );
}

/** "打印时长比上一版增加超过 [15 分钟] 后，每多 [15 分钟] 向后顺延 [1 位]" — three settings in one sentence. */
function StepRule({ hint }: { hint: string }) {
  const { t } = useSettingsT();
  const e = useEditor();
  const box = (k: string, label: string, min: number, max: number, unit: string) => {
    e.describe(k, { label, show: (v) => `${String(v)} ${unit}` });
    return <NumberBox value={e.draft[k] as number} onChange={(v) => e.set(k, v)} min={min} max={max} unit={unit} label={label} width={96} onBad={(b) => e.setBad(k, b)} />;
  };
  const keys = ["revisionThresholdMinutes", "revisionMinutesPerStep", "revisionPlacesPerStep"];
  return (
    <Row
      label={t("orders.stepRule")}
      hint={hint}
      below={
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm text-foreground-2">
          <span>{t("orders.stepRuleA")}</span>
          {box(keys[0]!, t("orders.stepRuleA"), 0, 240, t("unit.minutes"))}
          <span>{t("orders.stepRuleB")}</span>
          {box(keys[1]!, t("orders.stepRuleB"), 1, 240, t("unit.minutes"))}
          <span>{t("orders.stepRuleC")}</span>
          {box(keys[2]!, t("orders.stepRuleC"), 1, 20, t("unit.places"))}
        </div>
      }
    />
  );
}

export function FilamentSection({ data, onSaved }: Props) {
  return (
    <SectionEditor data={data} onSaved={onSaved}>
      <FilamentRows />
    </SectionEditor>
  );
}

function FilamentRows() {
  const { t } = useSettingsT();
  const e = useEditor();
  const hint = useHint();
  const same = e.draft.sameColourDeltaE as number;
  return (
    <>
      <Card title={t("filament.mapping")}>
        <SelectRow k="subTypeMismatch" label={t("filament.subTypeMismatch")} options={(["BLOCK", "WARN", "IGNORE"] as const).map((v) => [v, t(`orders.policy.${v}`)])} />
        <NumberRow k="sameColourDeltaE" label={t("filament.same")} min={0} max={20} integer={false} />
        <Row
          k="similarColourDeltaE"
          label={t("filament.similar")}
          hint={hint({ def: String(e.defaults.similarColourDeltaE), note: t("filament.similarRange", { max: 60 }) })}
          control={
            <NumberBox
              value={e.draft.similarColourDeltaE as number}
              onChange={(v) => e.set("similarColourDeltaE", v)}
              min={Math.min(same + 0.1, 60)}
              max={60}
              integer={false}
              label={t("filament.similar")}
              onBad={(b) => e.setBad("similarColourDeltaE", b)}
            />
          }
        />
        <Reasons />
      </Card>
      <Card title={t("filament.remaining")}>
        <NumberRow k="spoolGrams" label={t("filament.spoolGrams")} min={100} max={5000} unit={t("unit.grams")} tag={t("tags.nextSpool")} />
        <NumberRow k="refillBelowGrams" label={t("filament.refillBelow")} min={0} max={1000} unit={t("unit.grams")} note={t("filament.zeroNever")} />
      </Card>
    </>
  );
}

function Reasons() {
  const { t } = useSettingsT();
  const e = useEditor();
  const list = (e.draft.mismatchReasons as string[]) ?? [];
  const [adding, setAdding] = useState<string | null>(null);
  e.describe("mismatchReasons", { label: t("filament.reasons"), show: (v) => (v as string[]).join("、") });
  const add = () => {
    const v = adding?.trim();
    if (v && !list.includes(v)) e.set("mismatchReasons", [...list, v]);
    setAdding(null);
  };
  return (
    <Row
      k="mismatchReasons"
      label={t("filament.reasons")}
      hint={t("filament.reasonsHint")}
      below={
        <div className="flex flex-wrap items-center gap-2">
          {list.map((r) => (
            <span key={r} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-muted pr-2 pl-3.5 text-sm font-semibold">
              {r}
              <button type="button" aria-label={`${t("delete")} ${r}`} onClick={() => e.set("mismatchReasons", list.filter((x) => x !== r))} className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-track">
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          {adding === null ? (
            <Button variant="soft" size="sm" className="h-9" onClick={() => setAdding("")}>
              <Plus />
              {t("filament.addReason")}
            </Button>
          ) : (
            <input
              autoFocus
              value={adding}
              placeholder={t("filament.reasonPlaceholder")}
              maxLength={200}
              onChange={(ev) => setAdding(ev.target.value)}
              onBlur={add}
              onKeyDown={(ev) => {
                /* Enter that picks a word in an input method is not the end of the reason. */
                if (ev.nativeEvent.isComposing || ev.keyCode === 229) return;
                if (ev.key === "Enter") add();
                if (ev.key === "Escape") setAdding(null);
              }}
              className="h-9 w-40 rounded-full bg-card px-3.5 text-sm shadow-[inset_0_0_0_1px_var(--input)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
            />
          )}
        </div>
      }
    />
  );
}

export function DevicesSection({ data, onSaved }: Props) {
  return (
    <SectionEditor data={data} onSaved={onSaved}>
      <DevicesRows />
    </SectionEditor>
  );
}

function DevicesRows() {
  const { t } = useSettingsT();
  const three: [string, string][] = [
    ["AUTO", t("auto")],
    ["ON", t("open")],
    ["OFF", t("close")],
  ];
  return (
    <>
      <Card title={t("devices.print")}>
        <TimelapseRow />
        <SegmentRow k="bedLeveling" label={t("devices.bedLeveling")} options={three} note={t("devices.changeable")} />
        <SegmentRow k="flowCalibration" label={t("devices.flowCalibration")} options={three} note={t("devices.changeable")} />
        <SegmentRow k="nozzleOffsetCalibration" label={t("devices.nozzleOffset")} options={three} note={t("devices.changeable")} />
      </Card>
      <Card title={t("devices.remind")}>
        <NumberRow k="pausedReminderMinutes" label={t("devices.pausedReminder")} min={1} max={240} unit={t("unit.minutes")} />
        <NumberRow k="clearBedReminderMinutes" label={t("devices.clearBedReminder")} min={1} max={240} unit={t("unit.minutes")} />
      </Card>
      <Card title={t("devices.comms")}>
        <NumberRow k="refreshIntervalSeconds" label={t("devices.refreshInterval")} min={5} max={300} unit={t("unit.seconds")} />
        <NumberRow k="transferIdleTimeoutSeconds" label={t("devices.transferIdleTimeout")} min={10} max={600} unit={t("unit.seconds")} />
        <NumberRow k="startUnconfirmedSeconds" label={t("devices.startUnconfirmed")} min={15} max={600} unit={t("unit.seconds")} />
      </Card>
      <Card title={t("devices.live")}>
        <NumberRow k="viewersPerPrinter" label={t("devices.viewers")} min={1} max={200} unit={t("unit.people")} />
        <NumberRow k="streamingPrinters" label={t("devices.streaming")} min={0} max={100} unit={t("unit.printers")} note={t("devices.zeroNoStream")} />
      </Card>
      <Card title={t("devices.snapshots")}>
        <NumberRow k="watchedSnapshotSeconds" label={t("devices.watchedSnapshot")} min={2} max={600} unit={t("unit.seconds")} />
        <NumberRow k="unwatchedSnapshotMinutes" label={t("devices.unwatchedSnapshot")} min={0} max={60} unit={t("unit.minutes")} note={t("devices.zeroNoSnapshot")} />
        <NumberRow k="snapshotUploadMbps" label={t("devices.uploadMbps")} min={0.1} max={100} integer={false} unit={t("unit.mbps")} />
      </Card>
    </>
  );
}

/** Timelapse is on or off (no 自动), drawn as the same two-way switch as the calibrations. */
function TimelapseRow() {
  const { t } = useSettingsT();
  const e = useEditor();
  const hint = useHint();
  const fmt = (v: unknown) => t(v ? "open" : "close");
  e.describe("timelapse", { label: t("devices.timelapse"), show: fmt });
  return (
    <Row
      k="timelapse"
      label={t("devices.timelapse")}
      hint={hint({ def: fmt(e.defaults.timelapse) })}
      control={
        <span role="radiogroup" aria-label={t("devices.timelapse")} className="inline-flex h-9 flex-none items-center rounded-full bg-muted p-0.5">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={e.draft.timelapse === v}
              onClick={() => e.set("timelapse", v)}
              className={cn("h-8 rounded-full px-3.5 text-sm font-semibold", e.draft.timelapse === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {fmt(v)}
            </button>
          ))}
        </span>
      }
    />
  );
}

const GB = 1024 ** 3;
const MB = 1024 ** 2;
export function size(bytes: number): string {
  if (bytes >= GB) return `${(bytes / GB).toFixed(bytes < 10 * GB ? 1 : 0)} GB`;
  if (bytes >= MB) return `${Math.round(bytes / MB)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);

export function DataSection({ data, onSaved }: Props) {
  return (
    <>
      <SectionEditor data={data} onSaved={onSaved}>
        <DataRows info={data.info} />
      </SectionEditor>
    </>
  );
}

function DataRows({ info }: { info: SectionData["info"] }) {
  const { t } = useSettingsT();
  const e = useEditor();
  const backupDir = info.backupDirectory as string | undefined;
  const at = String(e.draft.backupAt);
  return (
    <>
      <Card title={t("data.retention")}>
        <NumberRow k="retentionDays" label={t("data.retentionDays")} min={0} max={36500} unit={t("unit.days")} note={t("data.zeroForever")} tag={t("tags.closedLater")} />
        <NumberRow k="timelapseRetentionDays" label={t("data.timelapseDays")} min={1} max={365} unit={t("unit.days")} note={t("data.notOverFiles")} />
        <NumberRow k="unsubmittedFileMinutes" label={t("data.unsubmitted")} min={30} max={1440} unit={t("unit.minutes")} tag={t("tags.newFiles")} />
      </Card>
      <StorageCard />
      <Card title={t("data.backup")}>
        <SelectRow k="backupSchedule" label={t("data.schedule")} options={(["OFF", "HOURLY", "DAILY"] as const).map((v) => [v, t(`data.scheduleKind.${v}`)])} />
        {e.draft.backupSchedule === "HOURLY" && <NumberRow k="backupEveryHours" label={t("data.everyHours")} min={1} max={24} unit={t("unit.hours")} />}
        {e.draft.backupSchedule === "DAILY" && <SelectRow k="backupAt" label={t("data.at")} options={(HOURS.includes(at) ? HOURS : [at, ...HOURS]).map((h) => [h, h])} />}
        <NumberRow k="backupKeep" label={t("data.keep")} min={1} max={365} unit={t("unit.copies")} />
        {backupDir && (
          <Row
            label={t("data.backupDir")}
            hint={
              info.backupSameDisk ? (
                <span className="flex items-center gap-1.5 text-status-wait">
                  <TriangleAlert className="size-3.5" />
                  {t("data.sameDisk")}
                </span>
              ) : undefined
            }
            control={<span className="font-mono text-sm text-foreground-2">{backupDir}</span>}
          />
        )}
      </Card>
      <BackupsCard />
    </>
  );
}

function StorageCard() {
  const { t } = useSettingsT();
  const usage = useLoad(() => ok(api.GET("/settings/data/storage")), []);
  const u = usage.data;
  if (!u) return null;
  const share = u.diskTotalBytes && u.diskUsedBytes !== null ? u.diskUsedBytes / u.diskTotalBytes : null;
  return (
    <Card title={t("data.storage")}>
      <Row label={t("data.directory")} control={<span className="font-mono text-sm text-foreground-2">{u.directory}</span>} />
      <Row label={t("data.used")} control={<span className="text-sm text-foreground-2 tabular-nums">{t("data.usedValue", { size: size(u.usedBytes), count: u.fileCount.toLocaleString() })}</span>} />
      {u.diskTotalBytes !== null && u.diskUsedBytes !== null && (
        <Row
          label={t("data.disk")}
          control={
            <span className="flex w-[200px] flex-col items-end gap-1.5">
              <span className="text-sm text-foreground-2 tabular-nums">{`${size(u.diskUsedBytes).replace(" GB", "")} / ${size(u.diskTotalBytes)}`}</span>
              <span className="h-1 w-full overflow-hidden rounded-full bg-track">
                <i className={cn("block h-full rounded-full", (share ?? 0) > 0.9 ? "bg-status-alert-dot" : "bg-foreground")} style={{ width: `${Math.round((share ?? 0) * 100)}%` }} />
              </span>
            </span>
          }
        />
      )}
    </Card>
  );
}

const FIRST_PAGE = 7;

function BackupsCard() {
  const { t } = useSettingsT();
  /* Every backup fetched so far, by ID: the first page is asked for again every few seconds (to follow a running backup) and older pages stay. */
  const [seen, setSeen] = useState<Record<string, Backup>>({});
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const paged = useRef(false);
  const keep = (items: Backup[]) => setSeen((m) => ({ ...m, ...Object.fromEntries(items.map((b) => [b.id, b])) }));
  const first = useLoad(
    async () => {
      const r = await ok(api.GET("/backups", { params: { query: { limit: FIRST_PAGE } } }));
      /* The first page is the truth for the span it covers (all of it when there is no next page): backups gone from it were deleted. */
      const oldest = r.items.reduce<string | null>((o, b) => (o === null || b.startedAt < o ? b.startedAt : o), null);
      setSeen((m) => {
        const next: Record<string, Backup> = {};
        for (const b of Object.values(m)) if (r.nextCursor && oldest !== null && b.startedAt < oldest) next[b.id] = b;
        for (const b of r.items) next[b.id] = b;
        return next;
      });
      if (!paged.current) setCursor(r.nextCursor);
      return r;
    },
    [],
    5000,
  );
  const list = Object.values(seen).sort((x, y) => y.startedAt.localeCompare(x.startedAt));
  const more = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    const r = await attempt(api.GET("/backups", { params: { query: { limit: 20, cursor } } }));
    setLoadingMore(false);
    if (!r.ok) return toast.failed(t("error"));
    paged.current = true;
    keep(r.data.items);
    setCursor(r.data.nextCursor);
  };
  const start = async () => {
    setBusy(true);
    const r = await attempt(api.POST("/backups", { params: { header: { "Idempotency-Key": idempotencyKey() } } }));
    setBusy(false);
    if (!r.ok) return toast.failed(t(r.failure.code === "BACKUP_IN_PROGRESS" ? "data.inProgress" : "error"));
    toast.success(t("data.started"));
    first.reload();
  };
  const when = (iso: string) => {
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  return (
    <Card
      title={t("data.records")}
      action={
        <Button variant="soft" size="sm" pending={busy} onClick={() => void start()}>
          <HardDrive />
          {t("data.backupNow")}
        </Button>
      }
    >
      {list.length === 0 && first.data && <div className="px-6 py-6 text-sm text-muted-foreground">{t("data.empty")}</div>}
      {list.map((b) => (
        <div key={b.id} className="flex min-h-16 items-center gap-3 px-6 py-3">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-semibold tabular-nums">{when(b.startedAt)}</span>
            <span className={cn("text-xs", b.status === "FAILED" ? "text-status-alert" : "text-muted-foreground")}>
              {b.status === "RUNNING"
                ? t("data.running")
                : b.status === "FAILED"
                  ? t("data.failed", { reason: b.errorCode ? t(`data.failReason.${b.errorCode}`) : t("error") })
                  : t("data.succeeded", { size: size(b.addedBytes ?? 0) })}
            </span>
          </span>
          {b.status === "SUCCEEDED" && (
            <a href={`${API_PREFIX}/backups/${b.id}/file`} download aria-label={t("data.download")} title={t("data.download")} className="grid size-9 place-items-center rounded-full text-foreground-2 hover:bg-muted">
              <Download className="size-[18px]" />
            </a>
          )}
        </div>
      ))}
      {cursor && (
        <div className="flex justify-center py-3">
          <Button variant="quiet" size="sm" pending={loadingMore} onClick={() => void more()}>
            {t("data.loadMore")}
          </Button>
        </div>
      )}
    </Card>
  );
}
