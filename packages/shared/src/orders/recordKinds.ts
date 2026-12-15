import type { components } from "../generated/api.js";

/*
 * Every kind of order timeline record, and the step it goes under. Each kind has a line of text in
 * both languages; the values a text needs come in the record's `data` (named in the comments).
 * Cancelling and notes have no step of their own: they go under the step the order was at.
 */

type ProcessNode = components["schemas"]["ProcessNode"];

export const RECORD_KINDS = {
  /* Submit */
  "order.submitted": "SUBMIT",
  /** data: { count } — orders the upload was split into. */
  "order.split": "SUBMIT",

  /* Review; the record's versionN is the version concerned. The timeline shows the review step as one line per version, so these records only lend it their notes. */
  "order.approved": "REVIEW",
  "order.rejected": "REVIEW",
  "version.submitted": "REVIEW",
  "version.rejected": "REVIEW",
  "version.withdrawn": "REVIEW",
  "version.restored": "REVIEW",

  /* Queue */
  /** data: { position } */
  "queue.entered": "QUEUE",
  /** data: { places } — the applicant only sees that the order moved back. */
  "queue.moved_back": "QUEUE",
  "queue.frozen": "QUEUE",
  "queue.unfrozen": "QUEUE",
  /** data: { printer } */
  "dispatch.sent": "QUEUE",
  "dispatch.stopped_before_start": "QUEUE",
  "dispatch.send_failed": "QUEUE",
  "order.reprinted": "QUEUE",

  /* Print; data.printer names the printer on each. */
  "print.started": "PRINT",
  "print.paused": "PRINT",
  "print.resumed": "PRINT",
  /** data: { message, code, helpUrl } — as the printer reports them; helpUrl only when the maker has a page for the code. */
  "print.error": "PRINT",
  "print.stopped": "PRINT",
  "print.stopped_on_device": "PRINT",
  /** The print's end photo is shown with the record that ends it. */
  "print.finished": "PRINT",
  "print.failed": "PRINT",
  "printer.disconnected": "PRINT",
  "print.outcome_unknown": "PRINT",
  "print.resolved_printed": "PRINT",
  "print.resolved_requeued": "PRINT",
  /** data: { partIds } */
  "parts.skipped": "PRINT",
  "job.linked": "PRINT",
  "reprint.declined": "PRINT",
  "reprint.decline_revoked": "PRINT",

  /* Store; data: { slot }. The shelf photo is shown with this record. */
  "order.stored": "STORE",

  /* Pickup */
  "pickup.collected": "PICKUP",
  "pickup.overdue": "PICKUP",
  "order.disposed": "PICKUP",

  /* Wherever the order was */
  "order.cancelled": null,
  "note.added": null,
} as const satisfies Record<string, ProcessNode | null>;

export type RecordKind = keyof typeof RECORD_KINDS;

export const isRecordKind = (kind: string): kind is RecordKind => Object.hasOwn(RECORD_KINDS, kind);
