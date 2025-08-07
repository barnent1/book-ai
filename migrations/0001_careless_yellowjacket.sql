ALTER TABLE "outline_items" DROP CONSTRAINT "outline_items_parent_id_outline_items_id_fk";
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "image" varchar(255);