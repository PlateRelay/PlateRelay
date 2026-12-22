import { Bold, Braces, Italic, Link2, List, ListOrdered, type LucideIcon } from "lucide-react";
import { useRef } from "react";
import { useAdminT } from "@/i18n/admin";
import { cn } from "@/lib/utils";

const token = (name: string) => `{{${name}}}`;

type Tool = { key: "bold" | "italic" | "link" | "ul" | "ol"; icon: LucideIcon };
const TOOLS: Tool[] = [
  { key: "bold", icon: Bold },
  { key: "italic", icon: Italic },
  { key: "link", icon: Link2 },
  { key: "ul", icon: List },
  { key: "ol", icon: ListOrdered },
];
const LINK_URL = "https://";

/** A plain text box with buttons that wrap the selection in Markdown marks or put a variable at the cursor. */
export function MarkdownEditor({ value, onChange, variables, label, placeholder, className }: { value: string; onChange: (v: string) => void; variables: string[]; label: string; placeholder?: string; className?: string }) {
  const { t } = useAdminT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const put = (make: (selected: string) => { text: string; select?: [number, number] }) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const { text, select } = make(value.slice(start, end));
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      const [a, b] = select ?? [text.length, text.length];
      el?.setSelectionRange(start + a, start + b);
    });
  };
  const wrap = (mark: string, sample: string) => put((s) => ({ text: `${mark}${s || sample}${mark}`, select: [mark.length, mark.length + (s || sample).length] }));
  const list = (ordered: boolean) =>
    put((s) => {
      const lines = (s || "").split("\n");
      const text = lines.map((l, i) => `${ordered ? `${i + 1}.` : "-"} ${l}`).join("\n");
      const before = value.slice(0, ref.current?.selectionStart ?? 0);
      const lead = before && !before.endsWith("\n") ? "\n" : "";
      return { text: lead + text };
    });
  const act: Record<Tool["key"], () => void> = {
    bold: () => wrap("**", t("ann.boldSample")),
    italic: () => wrap("*", t("ann.italicSample")),
    link: () => put((s) => ({ text: `[${s || t("ann.linkSample")}](${LINK_URL})`, select: [(s || t("ann.linkSample")).length + 3, (s || t("ann.linkSample")).length + 3 + LINK_URL.length] })),
    ul: () => list(false),
    ol: () => list(true),
  };
  return (
    <section className="flex flex-col overflow-hidden rounded-2xl bg-card shadow-[inset_0_0_0_1px_var(--border)]">
      <div role="toolbar" className="flex h-11 items-center gap-1 px-2 shadow-[0_1px_0_var(--border)]">
        {TOOLS.map(({ key, icon: Icon }, i) => (
          <span key={key} className="flex items-center gap-1">
            {i === 3 && <i className="mx-1 h-5 w-px bg-border" />}
            <button type="button" aria-label={t(`ann.tool.${key}`)} title={t(`ann.tool.${key}`)} onClick={act[key]} className="grid size-8 place-items-center rounded-lg text-foreground-2 hover:bg-muted">
              <Icon className="size-[18px]" />
            </button>
          </span>
        ))}
      </div>
      <textarea
        ref={ref}
        value={value}
        aria-label={label}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn("w-full resize-none bg-transparent px-4 py-4 font-mono text-sm/6 outline-none placeholder:font-sans placeholder:text-faint", className ?? "h-56")}
      />
      {variables.length > 0 && (
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 shadow-[0_-1px_0_var(--border)]">
        <span className="text-xs text-muted-foreground">{t("ann.insertVar")}</span>
        {variables.map((name) => (
          <button key={name} type="button" onClick={() => put(() => ({ text: token(name) }))} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-[13px] font-semibold hover:bg-track">
            <Braces className="size-3.5 text-muted-foreground" />
            {name}
          </button>
        ))}
      </div>
      )}
    </section>
  );
}
