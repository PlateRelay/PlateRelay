-- phase: expand
-- Daemons are deleted (record kept, printers can be bound elsewhere) instead of revoked, and a key can
-- be replaced: between replacing it and the daemon enrolling the new one there is no key at all.
-- revoked_at is no longer read; a later contract phase drops it.

ALTER TABLE "daemons" ALTER COLUMN "public_key" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "daemons" ALTER COLUMN "key_fingerprint" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "daemons" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "daemons" ADD COLUMN "key_replaced_at" timestamp with time zone;--> statement-breakpoint
UPDATE "daemons" SET "deleted_at" = "revoked_at" WHERE "revoked_at" IS NOT NULL;
