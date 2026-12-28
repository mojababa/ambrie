ALTER TABLE "patterns" ADD COLUMN "tested" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "patterns" SET "tested" = true;
