import { Bell, ChevronLeft, ChevronRight, CircleUser, Database, Disc3, Globe, type LucideIcon, Monitor, Package } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, useParams } from "react-router";
import { ConsolePage } from "@/components/ConsolePage";
import { PageHeader } from "@/components/PageHeader";
import { LoadFailed } from "@/components/ui/states";
import { useSettingsT } from "@/i18n/settings";
import { api } from "@/lib/api";
import { ok, useLoad } from "@/lib/useLoad";
import { useMedia } from "@/lib/useMedia";
import { cn } from "@/lib/utils";
import { DESKTOP } from "@/shells/ApplicantShell";
import { AccountsSection } from "./AccountsSection";
import type { SectionData, SectionName } from "./form";
import { NotificationsSection } from "./NotificationsSection";
import { DataSection, DevicesSection, FilamentSection, OrdersSection, SiteSection } from "./sections";

/*
 * System settings in seven sections. On a desktop they are tabs over one page; on a phone the page
 * lists them and each opens on its own. Everything is loaded once and each section saves by itself.
 */

const SECTIONS: { key: SectionName; icon: LucideIcon }[] = [
  { key: "site", icon: Globe },
  { key: "accounts", icon: CircleUser },
  { key: "orders", icon: Package },
  { key: "filament", icon: Disc3 },
  { key: "devices", icon: Monitor },
  { key: "notifications", icon: Bell },
  { key: "data", icon: Database },
];
const BASE = "/console/settings";

export function SettingsPage() {
  const { t } = useSettingsT();
  const desktop = useMedia(DESKTOP);
  const { section } = useParams();
  const load = useLoad(() => ok(api.GET("/settings")), []);
  const [all, setAll] = useState<SectionData[] | null>(null);
  useEffect(() => {
    if (load.data) setAll(load.data.items);
  }, [load.data]);
  const known = SECTIONS.find((s) => s.key === section);
  if (desktop && !known) return <Navigate to={`${BASE}/${SECTIONS[0]!.key}`} replace />;
  if (!desktop && !known) {
    return (
      <ConsolePage>
        <PageHeader title={t("title")} compact />
        <nav className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)] [&>*+*]:shadow-[0_-1px_0_var(--border)]">
          {SECTIONS.map(({ key, icon: Icon }) => (
            <Link key={key} to={`${BASE}/${key}`} className="flex h-[52px] items-center gap-3 px-4 text-[15px] font-semibold">
              <Icon className="size-[22px] text-foreground-2" strokeWidth={1.6} />
              <span className="flex-1">{t(`tab.${key}`)}</span>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          ))}
        </nav>
      </ConsolePage>
    );
  }
  const data = all?.find((s) => s.section === known!.key);
  const onSaved = (s: SectionData) => setAll((list) => list?.map((x) => (x.section === s.section ? s : x)) ?? null);
  return (
    <ConsolePage wide>
      <div className={cn("flex w-full flex-col", desktop ? "min-h-[calc(100dvh-64px)] max-w-[960px] gap-6" : "min-h-[calc(100dvh-140px)] gap-4")}>
        {desktop ? (
          <>
            <PageHeader title={t("title")} />
            <nav className="-mt-2 flex gap-7 shadow-[inset_0_-1px_0_var(--border)]">
              {SECTIONS.map(({ key }) => (
                <NavLink
                  key={key}
                  to={`${BASE}/${key}`}
                  className={({ isActive }) => cn("-mb-px flex h-10 items-center border-b-2 text-sm font-semibold", isActive ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
                >
                  {t(`tab.${key}`)}
                </NavLink>
              ))}
            </nav>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link to={BASE} aria-label={t("title")} className="grid size-10 place-items-center rounded-full bg-card shadow-[inset_0_0_0_1px_var(--border)]">
              <ChevronLeft className="size-5" />
            </Link>
            <h1 className="m-0 text-xl font-bold">{t(`tab.${known!.key}`)}</h1>
          </div>
        )}
        {load.failed && !all ? <LoadFailed title={t("loadFailed")} error={load.error} onRetry={load.reload} /> : data ? <Section data={data} all={all!} onSaved={onSaved} /> : null}
      </div>
    </ConsolePage>
  );
}

function Section({ data, all, onSaved }: { data: SectionData; all: SectionData[]; onSaved: (s: SectionData) => void }) {
  switch (data.section) {
    case "site":
      return <SiteSection data={data} onSaved={onSaved} />;
    case "accounts":
      return <AccountsSection data={data} onSaved={onSaved} />;
    case "orders":
      return <OrdersSection data={data} onSaved={onSaved} />;
    case "filament":
      return <FilamentSection data={data} onSaved={onSaved} />;
    case "devices":
      return <DevicesSection data={data} onSaved={onSaved} />;
    case "notifications":
      return <NotificationsSection data={data} accounts={all.find((s) => s.section === "accounts")} onSaved={onSaved} />;
    case "data":
      return <DataSection data={data} onSaved={onSaved} />;
  }
}
