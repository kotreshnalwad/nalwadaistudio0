CREATE TABLE "generated_materials" (
	"id" serial PRIMARY KEY,
	"session_id" text NOT NULL,
	"material_type" text NOT NULL,
	"job_title" text,
	"company" text,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "job_searches" (
	"id" serial PRIMARY KEY,
	"session_id" text NOT NULL,
	"status" text DEFAULT 'pending',
	"job_listings" jsonb,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"id" serial PRIMARY KEY,
	"session_id" text NOT NULL UNIQUE,
	"resume_text" text,
	"portfolio_links" text,
	"linkedin_url" text,
	"preferred_roles" text,
	"preferred_salary" text,
	"preferred_locations" text,
	"remote_preference" text,
	"tech_stack" text,
	"experience_level" text,
	"career_goals" text,
	"analysis_result" jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
