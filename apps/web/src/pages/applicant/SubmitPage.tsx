import type { components } from "@platerelay/shared/api";
import { CircleCheck } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { bedName } from "@/components/dispatch/PrintDialog";
import { CARD, orderNo } from "@/components/order/OrderSections";
import { OrderStatusPill } from "@/components/order/OrderStatusPill";
import { Button } from "@/components/ui/button";
import { LoadFailed } from "@/components/ui/states";
import { FormAlert } from "@/components/ui/field";
import { useApplicantT } from "@/i18n/applicant";
import { api, idempotencyKey } from "@/lib/api";
import { attempt } from "@/lib/problem";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { AnswerField, answerError, type AnswerValue, FileCard, PlateCard, ResourcesCard, reviewPlate, SegmentedField, SelectField } from "./submit/parts";
import { useSubmitFile } from "./submit/useSubmitFile";

/*
 * Submitting a sliced .gcode.3mf: upload and check it, see what each plate needs against what this
 * site has, fill in the site's request form and send every plate that can be printed here, one order
 * per plate. A login method the site requires has to be linked first.
 */

type ColourPref = components["schemas"]["ColourPref"];
type Order = components["schemas"]["OrderSummary"];

const DEFAULT_LIMIT = 200 * 1024 * 1024;
const SEND_ERRORS = ["QUEUE_LIMIT_REACHED", "VERSION_CONFLICT", "FILE_EXPIRED", "MODEL_NOT_SUPPORTED", "RULE_VIOLATION", "NETWORK"] as const;
type SendError = (typeof SEND_ERRORS)[number] | "OTHER";

export function SubmitPage() {
  const { t } = useApplicantT();
  const { t: tm } = useTranslation();
  const desktop = useMedia(DESKTOP);
  const settings = useLoad(() => ok(api.GET("/settings/public")), []);
  const resources = useLoad(() => ok(api.GET("/resources")), []);
  const form = useLoad(() => ok(api.GET("/form")), []);
  const methods = useLoad(() => ok(api.GET("/me/identities")), []);
  const limit = settings.data?.uploadLimits.modelFileBytes ?? DEFAULT_LIMIT;
  const upload = useSubmitFile(limit);
  const [pref, setPref] = useState<ColourPref>("SIMILAR");
  const [bed, setBed] = useState("");
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const lastSend = useRef<{ text: string; key: string } | null>(null);
  const [error, setError] = useState<SendError | null>(null);
  const [done, setDone] = useState<Order[] | null>(null);

  const check = upload.state.kind === "ready" ? upload.state.check : null;
  const reviews = useMemo(() => {
    if (!check) return [];
    const plain = check.plates.map((p) => reviewPlate(p, check, resources.data, pref, false, t, tm));
    const others = plain.some((r) => !r.blocked);
    return check.plates.map((p, i) => (plain[i].blocked && others ? reviewPlate(p, check, resources.data, pref, true, t, tm) : plain[i]));
  }, [check, resources.data, pref, t, tm]);
  const plates = check ? check.plates.filter((_, i) => !reviews[i]?.blocked) : [];

  /* Build plates every chosen plate's model has here; the panel offers none when it does not let people choose. */
  const beds = useMemo(() => {
    const all = resources.data?.bedTypes;
    if (!all) return null;
    const models = new Set(plates.map((p) => p.modelId));
    const per = resources.data!.printers.filter((p) => models.has(p.modelId)).map((p) => p.bedTypes);
    return per.length ? all.filter((b) => per.every((list) => list.includes(b))) : all;
  }, [resources.data, plates]);
  /* A plate type chosen earlier drops out when the plates or models change. */
  const chosenBed = beds?.includes(bed) ? bed : "";

  const unbound = methods.data?.providers.find((p) => p.required && !p.identity) ?? null;
  const fields = form.data?.fields ?? [];
  const fieldErrors = Object.fromEntries(fields.map((f) => [f.id, answerError(f, answers[f.id], t)]));
  const formOk = !!form.data && Object.values(fieldErrors).every((e) => e === null);
  const canSend = !!check && plates.length > 0 && formOk && !unbound;

  const send = async () => {
    setTried(true);
    if (!check || !form.data || !canSend || inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setError(null);
    const body = {
      fileId: check.fileId,
      plates: plates.map((p) => p.index),
      colourPref: pref,
      bedType: chosenBed || null,
      formVersionId: form.data.versionId,
      answers: fields
        .filter((f) => answers[f.id] !== undefined && answers[f.id] !== "")
        .map((f) => ({ fieldId: f.id, value: f.type === "NUMBER" ? Number(answers[f.id]) : answers[f.id] })),
    };
    /* Sending the same thing again (say after a lost connection) reuses the key, so the panel cannot make the orders twice. */
    const text = JSON.stringify(body);
    if (lastSend.current?.text !== text) lastSend.current = { text, key: idempotencyKey() };
    const r = await attempt(api.POST("/orders", { params: { header: { "Idempotency-Key": lastSend.current.key } }, body }));
    inFlight.current = false;
    setSending(false);
    if (r.ok) {
      lastSend.current = null;
      return setDone(r.data.orders);
    }
    const code = r.failure.code;
    /* The panel keeps a refusal under its key; only an answer that may change (lost connection, busy panel) keeps the key for a retry. */
    const retryable = code === "NETWORK" || r.failure.status >= 500 || r.failure.status === 429 || code === "IDEMPOTENCY_IN_PROGRESS";
    if (!retryable) lastSend.current = null;
    if (code === "VERSION_CONFLICT") form.reload();
    if (code === "FILE_EXPIRED") upload.expired();
    setError((SEND_ERRORS as readonly string[]).includes(code) ? (code as SendError) : "OTHER");
  };

  if (done)
    return (
      <Done
        orders={done}
        onAgain={() => {
          setDone(null);
          setTried(false);
          setAnswers({});
          upload.reset();
        }}
      />
    );

  const fileCard = <FileCard file={upload.state} limitBytes={limit} large={desktop && !check} onPick={(f) => void upload.choose(f)} onCancel={upload.reset} />;
  const resourcesCard = <ResourcesCard resources={resources.data} failed={resources.failed} onRetry={resources.reload} />;
  const bindBox = unbound && <BindBox name={unbound.displayName} iconUrl={unbound.iconUrl} />;
  const plateList = check && (
    <Group title={t("submit.plates", { count: check.plates.length })}>
      {check.plates.map((p, i) => (
        <PlateCard key={p.index} plate={p} review={reviews[i]} />
      ))}
    </Group>
  );
  const formCard = check && (
    <div className={cn(CARD, "flex flex-col gap-5 p-4")}>
      {form.failed && !form.data && <LoadFailed title={t("submit.formFailed")} error={form.error} onRetry={form.reload} />}
      {fields.map((f) => (
        <AnswerField key={f.id} field={f} value={answers[f.id]} error={tried || answers[f.id] !== undefined ? fieldErrors[f.id] : null} onChange={(v) => setAnswers((a) => ({ ...a, [f.id]: v }))} />
      ))}
      <SegmentedField
        label={t("submit.colourPref")}
        value={pref}
        onChange={setPref}
        options={(["EXACT", "SIMILAR", "ANY"] as const).map((v) => ({ value: v, label: t(`submit.colour.${v}`) }))}
      />
      {beds && (
        <SelectField label={t("submit.bed")} value={chosenBed} onChange={setBed} options={[{ value: "", label: t("submit.bedSame") }, ...beds.map((b) => ({ value: b, label: bedName(b, tm) }))]} />
      )}
    </div>
  );
  const sendButton = check && (
    <div className="flex flex-col gap-3">
      {error && <FormAlert>{t(`submit.sendError.${error}`)}</FormAlert>}
      <Button variant="ink" size="lg" className="h-11 w-full text-base" disabled={!canSend} pending={sending} onClick={() => void send()}>
        {t("submit.send", { count: plates.length })}
      </Button>
    </div>
  );

  const title = <h1 className="m-0 text-[28px]/9 font-bold tracking-[-0.5px]">{t("submit.title")}</h1>;

  if (unbound)
    return (
      <div className="flex flex-col gap-6">
        {title}
        {bindBox}
        {resourcesCard}
      </div>
    );

  if (desktop && check)
    return (
      <div className="flex flex-col gap-8">
        {title}
        <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-8">
          <div className="flex flex-col gap-6">
            <Group title={t("submit.section.file")}>{fileCard}</Group>
            {plateList}
          </div>
          <div className="flex flex-col gap-4">
            <Group title={t("submit.section.form")}>{formCard}</Group>
            <div className={cn(CARD, "p-4")}>{sendButton}</div>
            {resourcesCard}
          </div>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      {title}
      {fileCard}
      {plateList}
      {check && <Group title={t("submit.section.form")}>{formCard}</Group>}
      {resourcesCard}
      {sendButton}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 px-1 text-[13px] font-semibold text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function BindBox({ name, iconUrl }: { name: string; iconUrl: string | null }) {
  const { t } = useApplicantT();
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-faint px-6 py-8 text-center">
      {iconUrl ? (
        <img src={iconUrl} alt="" className="size-9 rounded-[9px]" />
      ) : (
        <span aria-hidden className="grid size-9 place-items-center rounded-[9px] bg-blue-600 text-base font-bold text-white">
          {name.slice(0, 1)}
        </span>
      )}
      <p className="m-0 text-sm font-semibold">{t("submit.bind", { name })}</p>
      <Button variant="ink" onClick={() => navigate("/me/login-methods")}>
        {t("submit.bindGo")}
      </Button>
    </div>
  );
}

function Done({ orders, onAgain }: { orders: Order[]; onAgain: () => void }) {
  const { t } = useApplicantT();
  return (
    <div className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-2 pt-14 text-center">
      <CircleCheck className="mb-6 size-[76px] text-status-ok" strokeWidth={1.5} aria-hidden />
      <h1 className="m-0 text-xl font-bold">{t("submit.done", { count: orders.length })}</h1>
      <p className="m-0 text-sm text-muted-foreground">{t("submit.doneBody")}</p>
      <ul className={cn(CARD, "m-0 mt-6 flex w-full list-none flex-col p-0 text-left")}>
        {orders.map((o) => (
          <li key={o.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
            <Link to={`/orders/${o.number}`} className="flex items-center gap-3 px-4 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold">{o.fileName}</span>
                <span className="font-mono text-xs text-muted-foreground">{orderNo(o.number)}</span>
              </span>
              <OrderStatusPill status={o.status} applicant />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-3">
        <Button size="lg" onClick={onAgain}>
          {t("submit.again")}
        </Button>
        <Link to="/orders" className="inline-flex h-10 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          {t("submit.viewOrders")}
        </Link>
      </div>
    </div>
  );
}
