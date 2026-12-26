CREATE TABLE "inventory_variant_photos" (
	"variant_id" uuid PRIMARY KEY NOT NULL,
	"file_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_variant_photos_file_id_unique" UNIQUE("file_id")
);
--> statement-breakpoint
ALTER TABLE "inventory_variant_photos" ADD CONSTRAINT "inventory_variant_photos_variant_id_inventory_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."inventory_variants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_variant_photos" ADD CONSTRAINT "inventory_variant_photos_file_id_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."files"("id") ON DELETE cascade ON UPDATE no action;