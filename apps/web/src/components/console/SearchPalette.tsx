import { Package, Printer, Search, User } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { type KeyboardEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { orderNo } from "@/components/order/OrderSections";
import { useOpsT } from "@/i18n/ops";
import { api } from "@/lib/api";
import { can, useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

/*
 * The console's search: ⌘K / Ctrl+K or the box at the top of the sidebar. Orders by file name, number
 * or applicant; users (for those who manage them); printers by name. Arrow keys move, Enter opens.
 */

type Hit = { key: string; group: "orders" | "users" | "printers"; title: string; sub: string; to: string };

const DELAY_MS = 200;
/* Key names, the same in every language. */
const KEYS = { mac: "⌘K", other: "Ctrl K", esc: "Esc" };
const LIMIT = 5;

async function find(q: string, users: boolean, t: ReturnType<typeof useTranslation>["t"]): Promise<Hit[]> {
  const [orders, people, printers] = await Promise.all([
    api.GET("/orders", { params: { query: { q, limit: LIMIT } } }).then((r) => r.data?.items ?? []),
    users ? api.GET("/users", { params: { query: { q, limit: 3 } } }).then((r) => r.data?.items ?? []) : Promise.resolve([]),
    api.GET("/printers").then((r) => r.data?.items ?? []),
  ]);
  const needle = q.toLowerCase();
  return [
    ...orders.map((o): Hit => ({ key: `o${o.id}`, group: "orders", title: o.fileName ?? orderNo(o.number), sub: [orderNo(o.number), o.owner.name, t(`orders.status.${o.status}`)].join(" · "), to: `/console/orders/${o.number}` })),
    ...people.map((u): Hit => ({ key: `u${u.id}`, group: "users", title: u.displayName, sub: [u.username, t(`roles.${u.role}`)].join(" · "), to: `/console/users/${u.id}?q=${encodeURIComponent(u.username)}` })),
    ...printers
      .filter((p) => p.name.toLowerCase().includes(needle) || (p.serial ?? "").toLowerCase().includes(needle))
      .slice(0, 3)
      .map((p): Hit => ({ key: `p${p.id}`, group: "printers", title: p.name, sub: p.modelName ?? "", to: `/console/printers/${p.id}` })),
  ];
}

export function SearchPalette() {
  const { t } = useOpsT();
  const { t: tm } = useTranslation();
  const me = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [at, setAt] = useState(0);
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    const text = q.trim();
    if (!text) return setHits(null);
    let live = true;
    const id = setTimeout(() => {
      void find(text, can(me, "user:manage"), tm).then((h) => {
        if (!live) return;
        setHits(h);
        setAt(0);
      });
    }, DELAY_MS);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q, me, tm]);

  const go = (h: Hit | undefined) => {
    if (!h) return;
    setOpen(false);
    setQ("");
    navigate(h.to);
  };
  const keys = (e: KeyboardEvent) => {
    /* Enter that picks a word in an input method is not a choice of result. */
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const n = hits?.length ?? 0;
    if (e.key === "ArrowDown") (e.preventDefault(), setAt((i) => (n ? (i + 1) % n : 0)));
    else if (e.key === "ArrowUp") (e.preventDefault(), setAt((i) => (n ? (i - 1 + n) % n : 0)));
    else if (e.key === "Enter") go(hits?.[at]);
  };
  const groups = (["orders", "users", "printers"] as const).filter((g) => hits?.some((h) => h.group === g));
  const ICON = { orders: Package, users: User, printers: Printer };

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger className="mb-2 flex h-9 w-full items-center gap-2 rounded-lg bg-muted/70 px-2.5 text-[13px] text-muted-foreground hover:bg-muted">
        <Search className="size-4" />
        <span className="flex-1 text-left">{t("search.placeholder")}</span>
        <kbd className="font-sans text-[11px]">{mac ? KEYS.mac : KEYS.other}</kbd>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/35" />
        <D.Content aria-describedby={undefined} className="fixed top-[72px] left-1/2 z-50 flex w-[640px] max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-2xl bg-card shadow-[0_0_0_1px_var(--border),0_20px_50px_rgba(0,0,0,.25)] outline-none">
          <D.Title className="sr-only">{t("search.placeholder")}</D.Title>
          <label className="flex h-14 items-center gap-3 px-4 shadow-[0_1px_0_var(--border)]">
            <Search className="size-5 text-muted-foreground" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={keys} placeholder={t("search.input")} aria-label={t("search.input")} className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint" />
            <kbd className="rounded bg-muted px-1.5 py-0.5 font-sans text-[11px] text-muted-foreground">{KEYS.esc}</kbd>
          </label>
          {hits && (
            <div className="max-h-[60vh] overflow-y-auto p-2">
              {hits.length === 0 && <p className="m-0 py-8 text-center text-sm text-muted-foreground">{t("search.none")}</p>}
              {groups.map((g) => {
                const Icon = ICON[g];
                return (
                  <section key={g} className="flex flex-col">
                    <h3 className="m-0 px-2.5 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{t(`search.${g}`)}</h3>
                    {hits
                      .filter((h) => h.group === g)
                      .map((h) => {
                        const i = hits.indexOf(h);
                        return (
                          <button key={h.key} type="button" onMouseMove={() => setAt(i)} onClick={() => go(h)} className={cn("flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm", i === at && "bg-muted")}>
                            <Icon className="size-4 flex-none text-muted-foreground" />
                            <span className="truncate font-semibold">{h.title}</span>
                            <span className="truncate text-xs text-muted-foreground">{h.sub}</span>
                          </button>
                        );
                      })}
                  </section>
                );
              })}
            </div>
          )}
          <div className="flex items-center gap-4 px-4 py-2 text-[11px] text-muted-foreground shadow-[0_-1px_0_var(--border)]">
            <span>{`↑ ↓ ${t("search.select")}`}</span>
            <span>{`↵ ${t("search.open")}`}</span>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
