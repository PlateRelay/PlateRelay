import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * The small part of Markdown that announcements and notices use: paragraphs, line breaks, bullet
 * and numbered lists, **bold**, *italic* and [links](https://…). Anything else shows as typed. Built
 * from React elements, never from HTML, so the text cannot inject markup.
 */

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text: string, key: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    const k = `${key}-${i}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={k}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={k}>{part.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      /* Same-site paths (one leading slash, not "//host") open here; web and mail links open in a new tab. */
      const local = /^\/(?![/\\])/.test(link[2]);
      const safe = local || /^(https?:|mailto:)/i.test(link[2]);
      return safe ? (
        <a key={k} href={link[2]} target={local ? undefined : "_blank"} rel="noreferrer" className="font-medium underline underline-offset-2">
          {link[1]}
        </a>
      ) : (
        <Fragment key={k}>{link[1]}</Fragment>
      );
    }
    return <Fragment key={k}>{part}</Fragment>;
  });
}

function lines(text: string, key: string): ReactNode[] {
  return text.split("\n").flatMap((line, i) => (i ? [<br key={`${key}-br${i}`} />, ...inline(line, `${key}-${i}`)] : inline(line, `${key}-${i}`)));
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  return (
    <div className={cn("flex flex-col gap-3 text-sm/6 [overflow-wrap:anywhere]", className)}>
      {blocks.map((block, b) => {
        const rows = block.split("\n");
        const bullets = rows.every((r) => /^\s*[-*]\s+/.test(r));
        const numbers = rows.every((r) => /^\s*\d+[.)]\s+/.test(r));
        if (bullets || numbers) {
                    return (
            <ListBlock key={b} numbered={!bullets}>
              {rows.map((r, i) => (
                <li key={i}>{inline(r.replace(/^\s*([-*]|\d+[.)])\s+/, ""), `${b}-${i}`)}</li>
              ))}
            </ListBlock>
          );
        }
        return (
          <p key={b} className="m-0">
            {lines(block, String(b))}
          </p>
        );
      })}
    </div>
  );
}

function ListBlock({ numbered, children }: { numbered: boolean; children: ReactNode }) {
  return numbered ? <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">{children}</ol> : <ul className="m-0 flex list-disc flex-col gap-1 pl-5">{children}</ul>;
}

/** The text without its marks, on one line: for a banner that shows the start of an announcement. */
export function plainText(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/^\s*(?:[-*]|\d+\.)\s+/gm, "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}
