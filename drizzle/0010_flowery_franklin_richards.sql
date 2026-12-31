CREATE TABLE "post_review_actions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "post_review_actions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"request_id" integer NOT NULL,
	"user_id" integer,
	"user_name" text NOT NULL,
	"action" text NOT NULL,
	"stage" text NOT NULL,
	"comment" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_review_action" CHECK ("post_review_actions"."action" IN ('approved', 'rejected', 'commented')),
	CONSTRAINT "valid_review_comment" CHECK ("post_review_actions"."action" = 'approved' OR "post_review_actions"."comment" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "post_review_requests" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "post_review_requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"post_id" integer NOT NULL,
	"post_identifier" integer NOT NULL,
	"requested_by" integer,
	"route" text NOT NULL,
	"division_dn" text,
	"division_name" text,
	"stage" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valid_review_status" CHECK ("post_review_requests"."status" IN ('pending', 'approved', 'rejected', 'withdrawn', 'invalidated')),
	CONSTRAINT "valid_review_stage" CHECK (
      ("post_review_requests"."route" = 'ordinary' AND "post_review_requests"."stage" IN ('division', 'executive', 'site'))
      OR ("post_review_requests"."route" = 'organizational' AND "post_review_requests"."stage" IN ('governance', 'site'))
    ),
	CONSTRAINT "valid_review_division" CHECK (("post_review_requests"."route" = 'ordinary') = ("post_review_requests"."division_dn" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "post_share_links" (
	"post_id" integer NOT NULL,
	"post_identifier" integer NOT NULL,
	"token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_share_links_post_id_post_identifier_pk" PRIMARY KEY("post_id","post_identifier"),
	CONSTRAINT "post_share_links_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "post_reviews" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sudoers" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "post_reviews" CASCADE;--> statement-breakpoint
DROP TABLE "sudoers" CASCADE;--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_email_unique";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "valid_email";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "cu_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "member_id" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bio" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "bio_updated_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "public_role_dns" text[];--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "membership_status" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "twitter_username" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "github_username" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "synced_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "post_review_actions" ADD CONSTRAINT "post_review_actions_request_id_post_review_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."post_review_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_review_actions" ADD CONSTRAINT "post_review_actions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_review_requests" ADD CONSTRAINT "post_review_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_review_requests" ADD CONSTRAINT "post_review_requests_post_content_fk" FOREIGN KEY ("post_id","post_identifier") REFERENCES "public"."post_contents"("post_id","identifier") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_share_links" ADD CONSTRAINT "post_share_links_post_content_fk" FOREIGN KEY ("post_id","post_identifier") REFERENCES "public"."post_contents"("post_id","identifier") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "post_review_actions_request_id_index" ON "post_review_actions" USING btree ("request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "post_review_actions_approval_unique" ON "post_review_actions" USING btree ("request_id","stage") WHERE "post_review_actions"."action" = 'approved';--> statement-breakpoint
CREATE INDEX "post_review_requests_post_content_index" ON "post_review_requests" USING btree ("post_id","post_identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "post_review_requests_active_unique" ON "post_review_requests" USING btree ("post_id","post_identifier") WHERE "post_review_requests"."status" IN ('pending', 'approved');--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "roles";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "is_active";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_member_id_unique" UNIQUE("member_id");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "valid_email" CHECK ("users"."email" IS NULL OR "users"."email" ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$');--> statement-breakpoint
DROP TYPE "public"."ROLE";