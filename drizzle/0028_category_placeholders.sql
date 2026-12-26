CREATE TYPE "public"."category_placeholder" AS ENUM('yarn', 'hook');--> statement-breakpoint
ALTER TABLE "inventory_categories" ADD COLUMN "placeholder" "category_placeholder";--> statement-breakpoint
UPDATE "inventory_categories" SET "placeholder" = 'yarn' WHERE "name" IN ('Yarn', 'Pređa');--> statement-breakpoint
UPDATE "inventory_categories" SET "placeholder" = 'hook' WHERE "name" IN ('Hooks', 'Heklice');
