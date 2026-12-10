import type { components } from "../generated/api.js";

/*
 * What a printer card shows as its status: one label for everyone, worked out from the printer's state,
 * its current job and the maintenance marker. Front and back office share the card; only the fields a
 * viewer may see differ. Attention reasons other than being offline do not get a label of their own when
 * something is running: the card keeps the running label and shows the problem in its alert line.
 */

type Card = components["schemas"]["PrinterCardFields"];
type Tray = components["schemas"]["Tray"];
type AttentionReason = components["schemas"]["AttentionReason"];

export const CARD_STATUSES = ["PRINTING", "PREPARING", "PAUSED", "EXTERNAL", "CLEARING", "ATTENTION", "MAINTENANCE", "AVAILABLE", "OFFLINE"] as const;
export type CardStatus = (typeof CARD_STATUSES)[number];

/** Colour family of the status pill; the dot is solid, breathing (something is warming up) or hollow (no contact). */
export type CardTone = "busy" | "wait" | "ok" | "idle" | "alert";
export type CardDot = "solid" | "breathe" | "hollow";

export const CARD_STATUS_LOOK: Record<CardStatus, { tone: CardTone; dot: CardDot }> = {
  PRINTING: { tone: "busy", dot: "solid" },
  PREPARING: { tone: "busy", dot: "breathe" },
  PAUSED: { tone: "wait", dot: "solid" },
  EXTERNAL: { tone: "idle", dot: "solid" },
  CLEARING: { tone: "wait", dot: "solid" },
  ATTENTION: { tone: "alert", dot: "solid" },
  MAINTENANCE: { tone: "idle", dot: "solid" },
  AVAILABLE: { tone: "ok", dot: "solid" },
  OFFLINE: { tone: "idle", dot: "hollow" },
};

const RUNNING = new Set(["TRANSFERRING", "PREPARING", "PRINTING", "PAUSED"]);

/** The job the printer is working on now, if any; a finished job waiting for the bed to be cleared does not count. */
export function runningJob(card: Pick<Card, "job">) {
  return card.job && RUNNING.has(card.job.phase) ? card.job : null;
}

export function cardStatus(card: Pick<Card, "state" | "reasons" | "maintenance" | "job">): CardStatus {
  const reasons = card.reasons ?? [];
  if (reasons.includes("OFFLINE")) return "OFFLINE";
  const job = runningJob(card);
  if (job) {
    if (job.phase === "PAUSED") return "PAUSED";
    if (job.source === "EXTERNAL") return "EXTERNAL";
    return job.phase === "PRINTING" ? "PRINTING" : "PREPARING";
  }
  if (card.state === "CLEARING_REQUIRED") return "CLEARING";
  if (reasons.length > 0) return "ATTENTION";
  if (card.maintenance) return "MAINTENANCE";
  return "AVAILABLE";
}

/**
 * The status in console lists, where staff scan for what needs them: any attention reason other than
 * being offline shows as ATTENTION even while a job is still paused or running, with the reason beside it.
 */
export function consoleStatus(card: Pick<Card, "state" | "reasons" | "maintenance" | "job">): CardStatus {
  const reasons = card.reasons ?? [];
  if (reasons.length > 0 && !reasons.includes("OFFLINE")) return "ATTENTION";
  return cardStatus(card);
}

/** The one problem the card's alert line spells out, most specific first; null when there is nothing to act on. */
export type CardAlert =
  | { kind: "runout"; trays: string[] }
  | { kind: "error"; message: string | null; vendorCode: string }
  | { kind: "attention"; reason: Exclude<AttentionReason, "OFFLINE"> };

export function cardAlert(card: Pick<Card, "reasons" | "pauseReason" | "trays" | "activeErrors">): CardAlert | null {
  const reasons = card.reasons ?? [];
  if (reasons.includes("OFFLINE")) return null;
  const empty = (card.trays ?? []).filter((t: Tray) => t.runout).map((t) => t.label);
  if (card.pauseReason === "RUNOUT" && empty.length > 0) return { kind: "runout", trays: empty };
  const error = (card.activeErrors ?? []).find((e) => e.severity === "fatal" || e.severity === "error");
  if (error) return { kind: "error", message: error.message ?? null, vendorCode: error.vendorCode };
  const reason = reasons.find((r): r is Exclude<AttentionReason, "OFFLINE"> => r !== "OFFLINE");
  return reason ? { kind: "attention", reason } : null;
}
