import Anthropic from "@anthropic-ai/sdk";
import { db } from "../../db/index.js";
import { userProfiles } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import type { Config, Context } from "@netlify/functions";

const client = new Anthropic();

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const body = await req.json();
    const {
      sessionId,
      resumeText,
      portfolioLinks,
      linkedinUrl,
      preferredRoles,
      preferredSalary,
      preferredLocations,
      remotePreference,
      techStack,
      experienceLevel,
      careerGoals,
    } = body;

    if (!sessionId || !resumeText) {
      return new Response(
        JSON.stringify({ error: "sessionId and resumeText are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Upsert profile
    const existing = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.sessionId, sessionId))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(userProfiles)
        .set({
          resumeText,
          portfolioLinks,
          linkedinUrl,
          preferredRoles,
          preferredSalary,
          preferredLocations,
          remotePreference,
          techStack,
          experienceLevel,
          careerGoals,
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.sessionId, sessionId));
    } else {
      await db.insert(userProfiles).values({
        sessionId,
        resumeText,
        portfolioLinks,
        linkedinUrl,
        preferredRoles,
        preferredSalary,
        preferredLocations,
        remotePreference,
        techStack,
        experienceLevel,
        careerGoals,
      });
    }

    const systemPrompt = `You are an elite recruiter and career strategist at a top global hiring firm.
You analyze resumes with expert precision and extract structured career intelligence.
Always respond with valid JSON only — no markdown, no explanations outside the JSON.`;

    const userMessage = `Analyze this resume and profile information deeply. Extract and assess:

RESUME:
${resumeText}

ADDITIONAL CONTEXT:
- Portfolio: ${portfolioLinks || "Not provided"}
- LinkedIn: ${linkedinUrl || "Not provided"}
- Preferred Roles: ${preferredRoles || "Not specified"}
- Salary Expectation: ${preferredSalary || "Not specified"}
- Preferred Locations: ${preferredLocations || "Not specified"}
- Remote Preference: ${remotePreference || "Not specified"}
- Tech Stack: ${techStack || "Not specified"}
- Experience Level: ${experienceLevel || "Not specified"}
- Career Goals: ${careerGoals || "Not specified"}

Return a JSON object with this exact structure:
{
  "name": "candidate full name",
  "title": "current or target job title",
  "summary": "2-3 sentence professional summary",
  "skills": {
    "technical": ["skill1", "skill2"],
    "soft": ["skill1", "skill2"],
    "tools": ["tool1", "tool2"],
    "languages": ["lang1"]
  },
  "experience": {
    "years": 0,
    "level": "Junior|Mid|Senior|Lead|Principal|Executive",
    "highlights": ["achievement1", "achievement2"]
  },
  "techStack": ["tech1", "tech2"],
  "industries": ["industry1", "industry2"],
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["gap1", "gap2"],
  "salaryRange": {
    "min": 0,
    "max": 0,
    "currency": "USD",
    "note": "estimate rationale"
  },
  "remoteReady": true,
  "targetRoles": ["role1", "role2", "role3"],
  "targetCompanies": ["company type 1", "company type 2"],
  "skillGaps": ["gap1", "gap2"],
  "certifications": ["cert recommendation 1"],
  "linkedinOptimization": ["tip1", "tip2"],
  "portfolioSuggestions": ["suggestion1", "suggestion2"],
  "careerTrajectory": "brief analysis of best career path",
  "urgentActions": ["action1", "action2"]
}`;

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2000,
      messages: [{ role: "user", content: userMessage }],
      system: systemPrompt,
    });

    const analysisText =
      message.content[0].type === "text" ? message.content[0].text : "{}";
    const analysis = JSON.parse(analysisText);

    await db
      .update(userProfiles)
      .set({ analysisResult: analysis, updatedAt: new Date() })
      .where(eq(userProfiles.sessionId, sessionId));

    return new Response(JSON.stringify({ success: true, analysis }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("analyze-resume error:", err);
    return new Response(
      JSON.stringify({ error: "Failed to analyze resume" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const config: Config = {
  path: "/api/analyze-resume",
  method: "POST",
};
