import Anthropic from "@anthropic-ai/sdk";
import { db } from "../../db/index.js";
import { userProfiles, generatedMaterials } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import type { Config, Context } from "@netlify/functions";

const client = new Anthropic();

const MATERIAL_PROMPTS: Record<string, (profile: any, job: any) => string> = {
  cover_letter: (profile, job) => `Write a compelling, personalized cover letter for:

CANDIDATE PROFILE:
${JSON.stringify(profile.analysisResult, null, 2)}

TARGET ROLE:
- Title: ${job.title}
- Company: ${job.company}
- Location: ${job.location}
- Why it fits: ${job.whyItFits}

Guidelines:
- 3 paragraphs max
- Open with a hook that shows genuine interest in THIS company
- Middle: 2-3 specific achievements quantified from their resume
- Close: Clear call to action
- Conversational but professional tone
- NO generic phrases like "I am writing to express my interest"
- Tailor every sentence to the company and role

Return ONLY the cover letter text, no subject line or headers.`,

  ats_resume: (profile, job) => `Rewrite this candidate's resume optimized for ATS and this specific role.

ORIGINAL ANALYSIS:
${JSON.stringify(profile.analysisResult, null, 2)}

TARGET ROLE:
- Title: ${job.title}
- Company: ${job.company}
- Required Skills: ${(job.requiredSkills || []).join(", ")}

Return the resume in clean plain text format:
- Professional Summary (3 lines)
- Skills (grouped: Technical | Tools | Soft Skills)
- Experience (reverse chronological, with bullet achievements using metrics)
- Education
- Certifications (if any)

Use keywords from the job requirements naturally. Focus on quantified achievements.`,

  cold_outreach: (profile, job) => `Write a cold outreach email to a recruiter or hiring manager at ${job.company}.

CANDIDATE:
${JSON.stringify(profile.analysisResult, null, 2)}

TARGET:
- Role: ${job.title} at ${job.company}
- Recruiter tip: ${job.recruiterTip}

Write a cold email that is:
- 4-6 sentences max
- Opens with a specific reason you're reaching out to THIS company
- Mentions 1 specific impressive achievement
- Clear ask (30-min call or to forward resume)
- Subject line included at the top as "Subject: ..."

Return the email with subject line.`,

  linkedin_request: (profile, job) => `Write a LinkedIn connection request message to a ${job.company} employee.

CANDIDATE:
Name: ${(profile.analysisResult as any)?.name || "the candidate"}
Title: ${(profile.analysisResult as any)?.title || "professional"}
Key strength: ${((profile.analysisResult as any)?.strengths || [])[0] || "expertise"}

TARGET COMPANY: ${job.company} — Role: ${job.title}

Write a LinkedIn note that is:
- Under 300 characters (LinkedIn limit)
- Personal, not spammy
- Mentions a genuine reason to connect
- Ends with a soft ask

Return ONLY the note text.`,
};

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const { sessionId, materialType, job } = await req.json();

    if (!sessionId || !materialType || !job) {
      return new Response(
        JSON.stringify({ error: "sessionId, materialType, and job are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const profiles = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.sessionId, sessionId))
      .limit(1);

    if (!profiles.length) {
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    const profile = profiles[0];
    const promptFn = MATERIAL_PROMPTS[materialType];

    if (!promptFn) {
      return new Response(
        JSON.stringify({ error: "Unknown materialType" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2000,
      messages: [{ role: "user", content: promptFn(profile, job) }],
      system: "You are an elite professional writer specializing in career documents and recruitment outreach. Write with precision, impact, and authenticity.",
    });

    const content =
      message.content[0].type === "text" ? message.content[0].text : "";

    await db.insert(generatedMaterials).values({
      sessionId,
      materialType,
      jobTitle: job.title,
      company: job.company,
      content,
    });

    return new Response(JSON.stringify({ success: true, content }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("generate-materials error:", err);
    return new Response(
      JSON.stringify({ error: "Failed to generate material" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const config: Config = {
  path: "/api/generate-materials",
  method: "POST",
};
