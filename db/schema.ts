import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

export const userProfiles = pgTable("user_profiles", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().unique(),
  resumeText: text("resume_text"),
  portfolioLinks: text("portfolio_links"),
  linkedinUrl: text("linkedin_url"),
  preferredRoles: text("preferred_roles"),
  preferredSalary: text("preferred_salary"),
  preferredLocations: text("preferred_locations"),
  remotePreference: text("remote_preference"),
  techStack: text("tech_stack"),
  experienceLevel: text("experience_level"),
  careerGoals: text("career_goals"),
  analysisResult: jsonb("analysis_result"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const jobSearches = pgTable("job_searches", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  status: text("status").default("pending"),
  jobListings: jsonb("job_listings"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const generatedMaterials = pgTable("generated_materials", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  materialType: text("material_type").notNull(),
  jobTitle: text("job_title"),
  company: text("company"),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
