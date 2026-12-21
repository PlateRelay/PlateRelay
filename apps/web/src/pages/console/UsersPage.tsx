import type { components } from "@platerelay/shared/api";
import { Check, ChevronRight, Copy, Plus, RefreshCw, Search } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { Avatar } from "@/components/Avatar";
import { ConsolePage } from "@/components/ConsolePage";
import { CodeBox, Drawer, fromLocalInput, GroupLabel, InfoRow, shortTime, StatePill, type Tone } from "@/components/console/admin";
import { Pager, TabLink } from "@/components/console/list";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormAlert, Input } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/states";
import { useAdminT } from "@/i18n/admin";
import { api, idempotencyKey } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { attempt } from "@/lib/problem";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toast";
import { items, ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { Required } from "./CatalogPage";

/*
 * Everyone with an account, and the invite codes that let people register. Filter by role or find a
 * person by name; a row opens their details, where an administrator changes the role or disables the
 * account. Disabling stops signing in and submitting; their open orders are listed but left alone.
 */

type User = components["schemas"]["User"];
type Role = components["schemas"]["Role"];
type Invite = components["schemas"]["Invite"];
type OrderSummary = components["schemas"]["OrderSummary"];

const ROLES: Role[] = ["APPLICANT", "STAFF", "ADMIN"];
const FILTERS = ["all", "APPLICANT", "STAFF", "ADMIN", "disabled"] as const;
type Filter = (typeof FILTERS)[number];
const PAGE_SIZE = 20;
const TABS = ["users", "invites"] as const;
const NAV_USERS = "nav.users";
/* Orders still on their way: everything but the ended states. */
const OPEN = "PENDING_REVIEW,QUEUED,DISPATCHED,PRINTING,FAILED,PRINTED,READY";
const orderNo = (n: number) => `#${String(n).padStart(4, "0")}`;

export function UsersPage() {
  const { t } = useAdminT();
  const desktop = useMedia(DESKTOP);
  const { userId } = useParams();
  const invites = useLocation().pathname.endsWith("/invites");
  const [creating, setCreating] = useState(false);
  const tabs = (
    <nav className="flex gap-6 shadow-[inset_0_-1px_0_var(--border)]">
      {TABS.map((k) => (
        <NavLink
          key={k}
          to={k === "users" ? "/console/users" : "/console/users/invites"}
          end
          className={cn("-mb-px flex h-10 items-center border-b-2 text-sm font-semibold", (k === "invites") === invites ? "border-foreground text-foreground" : "border-transparent text-muted-foreground")}
        >
          {t(`users.tab.${k}`)}
        </NavLink>
      ))}
    </nav>
  );
  const create = invites && (
    <Button variant="ink" size={desktop ? "lg" : "md"} onClick={() => setCreating(true)}>
      <Plus />
      {t("invites.create")}
    </Button>
  );
  return (
    <ConsolePage wide>
      <PageHeader title={t("users.title")} compact={!desktop} actions={create} />
      {tabs}
      {invites ? <Invites desktop={desktop} creating={creating} onCreating={setCreating} /> : <Users desktop={desktop} openId={userId ?? null} />}
    </ConsolePage>
  );
}

function Users({ desktop, openId }: { desktop: boolean; openId: string | null }) {
  const { t } = useAdminT();
  const { t: tm } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const filter = (FILTERS.find((f) => f === params.get("filter")) ?? "all") as Filter;
  const q = params.get("q") ?? "";
  const [typed, setTyped] = useState(q);
  const [list, setList] = useState<User[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const query = {
    limit: PAGE_SIZE,
    ...(q ? { q } : {}),
    ...(filter === "disabled" ? { disabled: true } : filter !== "all" ? { role: filter } : {}),
  };
  const first = useLoad(() => ok(api.GET("/users", { params: { query } })), [filter, q]);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!first.data) return;
    setList(first.data.items);
    setCursor(first.data.nextCursor);
  }, [first.data]);
  /* A search set from outside (the search palette, back and forward) replaces what was typed. */
  useEffect(() => setTyped((typed) => (typed.trim() === q ? typed : q)), [q]);
  /* Searching waits until typing stops. */
  useEffect(() => {
    const id = setTimeout(() => typed.trim() !== q && set({ q: typed.trim() || null }), 300);
    return () => clearTimeout(id);
  });

  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  /* A page asked for before the filter changed must not join the new list. */
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1;
    setCursor(null);
    setMore(false);
    setList([]);
  }, [filter, q]);
  const loadMore = async () => {
    if (!cursor) return;
    const mine = generation.current;
    setMore(true);
    const r = await api.GET("/users", { params: { query: { ...query, cursor } } }).catch(() => ({ data: undefined }));
    if (mine !== generation.current) return;
    setMore(false);
    if (!r.data) toast.failed(t("loadMoreFailed"));
    else {
      setList((l) => [...l, ...r.data.items]);
      setCursor(r.data.nextCursor);
    }
  };
  const open = (u: User) => navigate(`/console/users/${u.id}${location.search}`);
  const opened = openId ? list.find((u) => u.id === openId) : undefined;
  const changed = (u: User) => setList((l) => l.map((x) => (x.id === u.id ? u : x)));

  const role = (u: User) => tm(`roles.${u.role}`);
  return (
    <>
      <div className={cn("flex gap-3", desktop ? "items-center justify-between" : "flex-col")}>
        <nav aria-label={t("users.title")} className={cn("flex gap-1", !desktop && "-mx-4 gap-0.5 overflow-x-auto px-4")}>
          {FILTERS.map((f) => (
            <TabLink key={f} active={filter === f} label={t(`users.filter.${f}`)} onClick={() => set({ filter: f === "all" ? null : f })} compact={!desktop} />
          ))}
        </nav>
        <label className={cn("flex h-10 items-center gap-2 rounded-full bg-card px-3.5 shadow-[inset_0_0_0_1px_var(--border)] focus-within:shadow-[inset_0_0_0_1.5px_var(--foreground)]", desktop && "w-[260px]")}>
          <Search className="size-4 flex-none text-muted-foreground" />
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t("users.search")} aria-label={t("users.search")} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint" />
        </label>
      </div>
      {first.failed && !first.data ? (
        <LoadFailed title={t("users.loadFailed")} error={first.error} onRetry={first.reload} />
      ) : first.data && list.length === 0 ? (
        <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("users.empty")}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
          {desktop && (
            <div className="grid h-11 grid-cols-[minmax(0,2fr)_120px_minmax(0,1.4fr)_140px_100px_20px] items-center gap-4 px-5 text-xs text-muted-foreground">
              <span>{t("users.col.user")}</span>
              <span>{t("users.col.role")}</span>
              <span>{t("users.col.email")}</span>
              <span>{t("users.col.created")}</span>
              <span />
              <span />
            </div>
          )}
          <ul className="m-0 list-none p-0">
            {list.map((u) => (
              <li key={u.id} className={cn("shadow-[0_-1px_0_var(--border)]", !desktop && "first:shadow-none")}>
                <button
                  type="button"
                  onClick={() => open(u)}
                  className={cn(
                    "w-full text-left hover:bg-muted/40",
                    desktop ? "grid min-h-16 grid-cols-[minmax(0,2fr)_120px_minmax(0,1.4fr)_140px_100px_20px] items-center gap-4 px-5" : "flex items-center gap-3 px-4 py-3",
                    u.disabled && "text-muted-foreground",
                  )}
                >
                  <Person user={u} tag={!desktop && u.role !== "APPLICANT" ? role(u) : undefined} />
                  {desktop ? (
                    <>
                      <span className="text-sm">{role(u)}</span>
                      <span className="truncate text-sm">{u.email}</span>
                      <span className="text-sm tabular-nums">{shortTime(u.createdAt)}</span>
                      <span>{u.disabled && <StatePill tone="idle">{t("users.disabledTag")}</StatePill>}</span>
                    </>
                  ) : (
                    <>
                      {u.disabled && <StatePill tone="idle">{t("users.disabledTag")}</StatePill>}
                      <span className="text-xs text-muted-foreground tabular-nums">{shortTime(u.createdAt)}</span>
                    </>
                  )}
                  <ChevronRight className="size-4 flex-none text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {cursor && (
        <Button variant="soft" className="self-center" pending={more} onClick={() => void loadMore()}>
          {t("loadMore")}
        </Button>
      )}
      {opened && <UserDrawer key={opened.id} user={opened} phone={!desktop} onClose={() => navigate(`/console/users${location.search}`)} onChanged={changed} />}
    </>
  );
}

function Person({ user, tag, large = false }: { user: User; tag?: string; large?: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <Avatar name={user.displayName} src={user.avatarUrl} className={cn(large ? "size-14 text-xl" : "size-9", user.disabled && "opacity-50")} />
      <span className="flex min-w-0 flex-col">
        <span className={cn("flex items-center gap-2 font-semibold", large ? "text-xl" : "text-sm")}>
          <span className="truncate">{user.displayName}</span>
          {tag && <span className="rounded-full bg-muted px-2 text-[11px]/5 font-semibold text-foreground-2">{tag}</span>}
        </span>
        <span className={cn("truncate text-muted-foreground", large ? "text-sm" : "text-xs")}>{`@${user.username}`}</span>
      </span>
    </span>
  );
}

/** One person's details: the role can be changed and saved; disabling or enabling asks first and saves at once. */
function UserDrawer({ user, phone, onClose, onChanged }: { user: User; phone: boolean; onClose: () => void; onChanged: (u: User) => void }) {
  const { t } = useAdminT();
  const { t: tm } = useTranslation();
  const me = useSession();
  const [role, setRole] = useState<Role>(user.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const open = useLoad(() => ok(api.GET("/orders", { params: { query: { ownerId: user.id, status: OPEN, limit: 50 } } })), [user.id]);
  const all = useLoad(() => ok(api.GET("/orders", { params: { query: { ownerId: user.id, limit: 1 } } })), [user.id]);
  const self = me?.user.id === user.id;

  const patch = async (body: { role?: Role; disabled?: boolean }) => {
    setBusy(true);
    setError(null);
    const r = await attempt(api.PATCH("/users/{userId}", { params: { path: { userId: user.id }, header: { "Idempotency-Key": idempotencyKey() } }, body: { version: user.version, ...body } }));
    setBusy(false);
    if (!r.ok) {
      if (r.failure.code === "VERSION_CONFLICT") {
        /* Someone else changed this person: fetch the row again so the next try carries its version. */
        const again = await attempt(api.GET("/users", { params: { query: { q: user.username, limit: 20 } } }));
        const fresh = again.ok ? again.data.items.find((u) => u.id === user.id) : undefined;
        if (fresh) onChanged(fresh);
        setError(t(fresh ? "error.CONFLICT_RELOADED" : "error.VERSION_CONFLICT"));
        return null;
      }
      setError(t(r.failure.code === "RULE_VIOLATION" ? "error.RULE_VIOLATION" : "error.OTHER"));
      return null;
    }
    onChanged(r.data);
    return r.data;
  };
  const save = async () => {
    if (role === user.role) return onClose();
    if (await patch({ role })) {
      toast.success(t("users.saved"));
      onClose();
    }
  };
  const toggle = async () => {
    const done = await patch({ disabled: !user.disabled });
    setConfirm(false);
    if (done) toast.success(t(done.disabled ? "users.disabled" : "users.enabled", { name: user.displayName }));
  };

  return (
    <Drawer
      open
      onClose={onClose}
      phone={phone}
      title={phone ? tm(NAV_USERS) : user.displayName}
      header={<Person user={user} large />}
      footer={
        <>
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="ink" size="lg" pending={busy && !confirm} onClick={() => void save()}>
            {t("save")}
          </Button>
        </>
      }
    >
      {phone && (
        <div className="rounded-2xl bg-card p-4 shadow-[inset_0_0_0_1px_var(--border)]">
          <Person user={user} large />
        </div>
      )}
      {error && <FormAlert>{error}</FormAlert>}
      <Group label={t("users.account")} phone={phone}>
        <InfoRow label={t("users.uuid")}>
          <span className="flex items-center gap-1.5 font-mono text-[13px]">
            <span className="truncate">{user.id}</span>
            <button type="button" aria-label={t("users.copyId")} onClick={() => void copyText(user.id).then(setCopied)} className="grid size-7 flex-none place-items-center rounded-full text-muted-foreground hover:bg-muted">
              {copied ? <Check className="size-4 text-status-ok" /> : <Copy className="size-4" />}
            </button>
          </span>
        </InfoRow>
        {user.email && <InfoRow label={t("users.email")}>{user.email}</InfoRow>}
        {user.phone && <InfoRow label={t("users.phone")}>{user.phone}</InfoRow>}
        <InfoRow label={t("users.registered")}>{shortTime(user.createdAt)}</InfoRow>
      </Group>
      <Group label={t("users.role")} phone={phone}>
        <div role="radiogroup" aria-label={t("users.role")} className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={role === r}
              disabled={self}
              onClick={() => setRole(r)}
              className={cn("h-9 rounded-full text-sm font-semibold", role === r ? "bg-neutral-200 text-foreground dark:bg-neutral-700" : "text-foreground-2", self && "opacity-60")}
            >
              {tm(`roles.${r}`)}
            </button>
          ))}
        </div>
      </Group>
      <Group label={t("users.orders")} phone={phone}>
        <span className="flex items-center justify-between gap-3 text-sm">
          <span>{open.data && all.data ? t("users.ordersCount", { open: open.data.total, all: all.data.total }) : t("dash")}</span>
          <Link to={`/console/orders?q=${encodeURIComponent(user.username)}`} className="inline-flex items-center gap-1 text-sm font-semibold">
            {t("users.viewOrders")}
            <ChevronRight className="size-4" />
          </Link>
        </span>
      </Group>
      {!self && (
        <Button variant="danger" className="w-fit" onClick={() => (user.disabled ? void toggle() : setConfirm(true))} pending={busy && user.disabled}>
          {t(user.disabled ? "users.enable" : "users.disable")}
        </Button>
      )}
      <DisableDialog open={confirm} user={user} orders={open.data?.items ?? []} busy={busy} phone={phone} onClose={() => setConfirm(false)} onConfirm={() => void toggle()} />
    </Drawer>
  );
}

function Group({ label, phone, children }: { label: string; phone: boolean; children: ReactNode }) {
  return (
    <section className={cn("flex flex-col gap-2", phone && "rounded-2xl bg-card p-4 shadow-[inset_0_0_0_1px_var(--border)]")}>
      <GroupLabel>{label}</GroupLabel>
      {children}
    </section>
  );
}

function DisableDialog({ open, user, orders, busy, phone, onClose, onConfirm }: { open: boolean; user: User; orders: OrderSummary[]; busy: boolean; phone: boolean; onClose: () => void; onConfirm: () => void }) {
  const { t } = useAdminT();
  const { t: tm } = useTranslation();
  const where = (o: OrderSummary) => (o.status === "QUEUED" && o.queue ? t("users.queued", { n: o.queue.position }) : tm(`orders.status.${o.status}`));
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      role="alertdialog"
      sheet={phone}
      width={420}
      title={t("users.disableTitle", { name: user.displayName })}
      description={orders.length ? t("users.disableOrders", { count: orders.length }) : t("users.disableBody")}
      actions={
        <>
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="danger" size="lg" pending={busy} onClick={onConfirm}>
            {t("users.disableConfirm")}
          </Button>
        </>
      }
    >
      {orders.length > 0 && (
        <ul className="m-0 flex max-h-60 list-none flex-col overflow-y-auto rounded-xl p-0 shadow-[inset_0_0_0_1px_var(--border)]">
          {orders.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 shadow-[0_-1px_0_var(--border)] first:shadow-none">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold">{o.fileName}</span>
                <span className="font-mono text-xs text-muted-foreground">{orderNo(o.number)}</span>
              </span>
              <span className="flex-none text-xs text-muted-foreground">{where(o)}</span>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

/* Invite codes. */

type InviteState = "VALID" | "USED_UP" | "EXPIRED" | "REVOKED";
const STATE_TONE: Record<InviteState, Tone> = { VALID: "ok", USED_UP: "idle", EXPIRED: "idle", REVOKED: "idle" };
function stateOf(i: Invite, now = Date.now()): InviteState {
  if (i.revokedAt) return "REVOKED";
  if (i.expiresAt && Date.parse(i.expiresAt) <= now) return "EXPIRED";
  if (i.maxUses > 0 && i.usedCount >= i.maxUses) return "USED_UP";
  return "VALID";
}
/* Six characters without the ones easily mistaken for each other (0/O, 1/I/L). */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const randomCode = () => {
  /* Invite codes decide who may register, so the characters come from the secure random source. */
  const n = crypto.getRandomValues(new Uint32Array(6));
  const pick = (i: number) => ALPHABET[n[i]! % ALPHABET.length];
  return `${pick(0)}${pick(1)}${pick(2)}-${pick(3)}${pick(4)}${pick(5)}`;
};
const CODE = /^[A-Za-z0-9_-]{4,32}$/;

function Invites({ desktop, creating, onCreating }: { desktop: boolean; creating: boolean; onCreating: (v: boolean) => void }) {
  const { t } = useAdminT();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const list = useLoad(() => items(api.GET("/invites")), []);
  const [open, setOpen] = useState<Invite | null>(null);
  const [made, setMade] = useState<Invite | null>(null);
  const all = [...(list.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const rows = desktop ? all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : all.slice(0, page * PAGE_SIZE);
  const used = (i: Invite) => `${i.usedCount} / ${i.maxUses > 0 ? i.maxUses : t("invites.unlimited")}`;
  const expires = (i: Invite) => (i.expiresAt ? shortTime(i.expiresAt) : t("dash"));
  const setPage = (p: number) => setParams(p > 1 ? { page: String(p) } : {}, { replace: true });

  return (
    <>
      {list.failed && !list.data ? (
        <LoadFailed title={t("invites.loadFailed")} error={list.error} onRetry={list.reload} />
      ) : list.data && all.length === 0 ? (
        <p className="m-0 rounded-2xl bg-card py-14 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">{t("invites.empty")}</p>
      ) : desktop ? (
        <div className="overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
          <div className="grid h-11 grid-cols-[150px_minmax(0,1.6fr)_110px_130px_130px_100px_20px] items-center gap-4 px-5 text-xs text-muted-foreground">
            <span>{t("invites.col.code")}</span>
            <span>{t("invites.col.label")}</span>
            <span>{t("invites.col.used")}</span>
            <span>{t("invites.col.expires")}</span>
            <span>{t("invites.col.created")}</span>
            <span>{t("invites.col.state")}</span>
            <span />
          </div>
          <ul className="m-0 list-none p-0">
            {rows.map((i) => {
              const state = stateOf(i);
              return (
                <li key={i.id} className="shadow-[0_-1px_0_var(--border)]">
                  <button
                    type="button"
                    onClick={() => setOpen(i)}
                    className={cn("grid min-h-[60px] w-full grid-cols-[150px_minmax(0,1.6fr)_110px_130px_130px_100px_20px] items-center gap-4 px-5 text-left text-sm hover:bg-muted/40", state !== "VALID" && "text-muted-foreground")}
                  >
                    <span className={cn("font-mono font-bold", state === "VALID" ? "text-foreground" : "")}>{i.code}</span>
                    <span className="truncate">{i.label}</span>
                    <span className="tabular-nums">{used(i)}</span>
                    <span className="tabular-nums">{expires(i)}</span>
                    <span className="tabular-nums">{shortTime(i.createdAt)}</span>
                    <StatePill tone={STATE_TONE[state]}>{t(`invites.state.${state}`)}</StatePill>
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between px-5 py-3 shadow-[inset_0_1px_0_var(--border)]">
            <span className="text-[13px] text-muted-foreground">{t("invites.total", { count: all.length })}</span>
            <Pager page={page} pages={pages} onPage={setPage} />
          </div>
        </div>
      ) : (
        <>
          <ul className="m-0 list-none overflow-hidden rounded-2xl bg-card p-0 shadow-[inset_0_0_0_1px_var(--border)]">
            {rows.map((i) => {
              const state = stateOf(i);
              return (
                <li key={i.id} className="shadow-[0_-1px_0_var(--border)] first:shadow-none">
                  <button type="button" onClick={() => setOpen(i)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline gap-2 text-sm">
                        <span className="font-mono font-bold">{i.code}</span>
                        <span className="truncate">{i.label}</span>
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{[used(i), i.expiresAt ? t("invites.expiresAt", { at: shortTime(i.expiresAt) }) : t("never")].join(" · ")}</span>
                    </span>
                    <StatePill tone={STATE_TONE[state]}>{t(`invites.state.${state}`)}</StatePill>
                    <ChevronRight className="size-4 flex-none text-muted-foreground" />
                  </button>
                </li>
              );
            })}
          </ul>
          {rows.length < all.length && (
            <Button variant="soft" className="self-center" onClick={() => setPage(page + 1)}>
              {t("loadMore")}
            </Button>
          )}
        </>
      )}
      {creating && (
        <NewInvite
          phone={!desktop}
          onClose={() => onCreating(false)}
          onDone={(i) => {
            onCreating(false);
            setMade(i);
            list.reload();
          }}
        />
      )}
      {made && <InviteMade invite={made} phone={!desktop} onClose={() => setMade(null)} />}
      {open && (
        <InviteDetail
          invite={open}
          phone={!desktop}
          onClose={() => setOpen(null)}
          onRevoked={() => {
            setOpen(null);
            list.reload();
          }}
        />
      )}
    </>
  );
}

function NewInvite({ phone, onClose, onDone }: { phone: boolean; onClose: () => void; onDone: (i: Invite) => void }) {
  const { t } = useAdminT();
  const [code, setCode] = useState(randomCode);
  const [label, setLabel] = useState("");
  const [uses, setUses] = useState("");
  const [expires, setExpires] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeOk = CODE.test(code.trim());
  const send = async () => {
    setBusy(true);
    setError(null);
    const r = await attempt(
      api.POST("/invites", {
        params: { header: { "Idempotency-Key": idempotencyKey() } },
        body: { code: code.trim(), label: label.trim(), maxUses: Math.max(0, Math.floor(Number(uses) || 0)), expiresAt: fromLocalInput(expires) },
      }),
    );
    setBusy(false);
    if (!r.ok) return setError(t(r.failure.code === "STATE_CONFLICT" ? "error.INVITE_TAKEN" : "error.OTHER"));
    onDone(r.data);
  };
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      sheet={phone}
      width={480}
      title={t("invites.create")}
      actions={
        <>
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="ink" size="lg" pending={busy} disabled={!codeOk || !label.trim()} onClick={() => void send()}>
            {t("invites.confirm")}
          </Button>
        </>
      }
    >
      {error && <FormAlert>{error}</FormAlert>}
      <Field label={<Required>{t("invites.code")}</Required>} error={code && !codeOk ? t("invites.badCode") : null}>
        {(id) => (
          <span className="flex items-center gap-2">
            <Input id={id} className="h-10 flex-1 rounded-[10px] font-mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <button type="button" aria-label={t("invites.regenerate")} title={t("invites.regenerate")} onClick={() => setCode(randomCode())} className="grid size-11 flex-none place-items-center rounded-full bg-muted hover:bg-track">
              <RefreshCw className="size-4" />
            </button>
          </span>
        )}
      </Field>
      <Field label={<Required>{t("invites.label")}</Required>}>{(id) => <Input id={id} className="h-10 rounded-[10px]" value={label} onChange={(e) => setLabel(e.target.value)} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("invites.maxUses")}>{(id) => <Input id={id} className="h-10 rounded-[10px]" type="number" min={0} inputMode="numeric" placeholder={t("invites.unlimited")} value={uses} onChange={(e) => setUses(e.target.value)} />}</Field>
        <Field label={t("invites.expires")}>{(id) => <Input id={id} className="h-10 rounded-[10px]" type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />}</Field>
      </div>
    </Dialog>
  );
}

function InviteMade({ invite, phone, onClose }: { invite: Invite; phone: boolean; onClose: () => void }) {
  const { t } = useAdminT();
  const sub = t("invites.createdSub", {
    label: invite.label,
    uses: invite.maxUses > 0 ? t("invites.uses", { count: invite.maxUses }) : t("invites.unlimited"),
    expires: invite.expiresAt ? t("invites.expiresAt", { at: shortTime(invite.expiresAt) }) : t("never"),
  });
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      sheet={phone}
      width={480}
      title={t("invites.createdTitle")}
      description={sub}
      actions={
        <Button variant="ink" size="lg" onClick={onClose}>
          {t("invites.done")}
        </Button>
      }
    >
      <CodeBox code={invite.code} />
    </Dialog>
  );
}

function InviteDetail({ invite, phone, onClose, onRevoked }: { invite: Invite; phone: boolean; onClose: () => void; onRevoked: () => void }) {
  const { t } = useAdminT();
  const [busy, setBusy] = useState(false);
  const state = stateOf(invite);
  const revoke = async () => {
    setBusy(true);
    const r = await attempt(api.DELETE("/invites/{inviteId}", { params: { path: { inviteId: invite.id }, header: { "Idempotency-Key": idempotencyKey() } } }));
    setBusy(false);
    if (!r.ok) return toast.failed(t("error.STATE_CONFLICT"));
    toast.success(t("invites.revoked"));
    onRevoked();
  };
  return (
    <Dialog
      open
      onOpenChange={(v) => !v && onClose()}
      sheet={phone}
      width={480}
      title={t("invites.detail")}
      description={invite.label}
      actions={
        <div className={cn("flex w-full gap-2", phone ? "[&>*]:flex-1" : "justify-between")}>
          {state === "VALID" ? (
            <Button variant="danger" size="lg" pending={busy} onClick={() => void revoke()}>
              {t("invites.revoke")}
            </Button>
          ) : (
            <span />
          )}
          <Button variant="soft" size="lg" onClick={onClose}>
            {t("close")}
          </Button>
        </div>
      }
    >
      <CodeBox code={invite.code} />
      <div className="flex flex-col">
        <InfoRow label={t("invites.col.state")}>
          <StatePill tone={STATE_TONE[state]}>{t(`invites.state.${state}`)}</StatePill>
        </InfoRow>
        <InfoRow label={t("invites.col.used")}>{`${invite.usedCount} / ${invite.maxUses > 0 ? invite.maxUses : t("invites.unlimited")}`}</InfoRow>
        <InfoRow label={t("invites.col.expires")}>{invite.expiresAt ? shortTime(invite.expiresAt) : t("never")}</InfoRow>
        <InfoRow label={t("invites.col.created")}>{shortTime(invite.createdAt)}</InfoRow>
      </div>
    </Dialog>
  );
}
