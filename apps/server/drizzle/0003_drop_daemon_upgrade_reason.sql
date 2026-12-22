ALTER TABLE "printer_reasons" ALTER COLUMN "reason" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."attention_reason";--> statement-breakpoint
CREATE TYPE "public"."attention_reason" AS ENUM('OFFLINE', 'ERROR', 'JUDGE', 'SEND_FAILED');--> statement-breakpoint
ALTER TABLE "printer_reasons" ALTER COLUMN "reason" SET DATA TYPE "public"."attention_reason" USING "reason"::"public"."attention_reason";