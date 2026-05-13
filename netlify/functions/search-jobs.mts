import Anthropic from "@anthropic-ai/sdk";
import { db } from "../../db/index.js";
import { userProfiles, jobSearches } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import type { Config, Context } from "@netlify/functions";

const client = new Anthropic();

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const { sessionId } = await req.json();

    if (!sessionId) {
      return new Response(
        JSON.stringify({ error: "sessionId is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const profiles = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.sessionId, sessionId))
      .limit(1);

    if (!profiles.length || !profiles[0].analysisResult) {
      return new Response(
        JSON.stringify({ error: "Profile not found. Please analyze resume first." }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    const profile = profiles[0];
    const analysis = profile.analysisResult as any;

    const systemPrompt = `You are a world-class global recruiter and talent intelligence specialist.
You have deep knowledge of job markets, company cultures, salary data, and hiring trends across all industries.
Respond with valid JSON only — no markdown, no text outside the JSON object.`;

    const userMessage = `Based on this candidate profile, generate 12 highly targeted, realistic job opportunities.
Mix well-known companies with emerging startups. Prioritize remote-friendly, high-growth, AI-adjacent roles.

CANDIDATE PROFILE:
${JSON.stringify(analysis, null, 2)}

PREFERENCES:
- Preferred Roles: ${profile.preferredRoles || "Open to suggestions"}
- Salary Expectation: ${profile.preferredSalary || "Market rate"}
- Preferred Locations: ${profile.preferredLocations || "Global"}
- Remote Preference: ${profile.remotePreference || "Remote preferred"}
- Career Goals: ${profile.careerGoals || "Growth and impact"}

Return a JSON object with this exact structure:
{
  "jobs": [
    {
      "id": "unique-id-1",
      "title": "Job Title",
      "company": "Company Name",
      "companyType": "Startup|Scale-up|Enterprise|Agency|Remote-first",
      "location": "City, Country or Remote",
      "workMode": "Remote|Hybrid|Onsite",
      "salaryMin": 0,
      "salaryMax": 0,
      "currency": "USD",
      "salaryNote": "brief salary context",
      "requiredSkills": ["skill1", "skill2"],
      "niceToHave": ["skill1"],
      "whyItFits": "2-3 sentences on why this role matches the candidate",
      "matchScore": 85,
      "applyUrl": "https://careers.company.com or job board URL with search params",
      "searchUrl": "https://www.linkedin.com/jobs/search/?keywords=JobTitle+Company&location=Remote",
      "recruiterTip": "brief tip on how to find/contact recruiter",
      "companyReputation": "1-2 sentences on company culture, funding, growth",
      "growthPotential": "High|Medium|Low",
      "growthNote": "brief note on career upside",
      "competitionLevel": "Low|Medium|High|Very High",
      "selectionProbability": 75,
      "resumeTweaks": ["specific change 1", "specific change 2"],
      "urgency": "Actively Hiring|Growing Team|Regular Hiring",
      "tags": ["AI", "Remote", "Startup"]
    }
  ],
  "searchStrategy": {
    "topJobBoards": [
      { "name": "Board Name", "url": "https://...", "tip": "why/how to use" }
    ],
    "keySearchTerms": ["term1", "term2"],
    "hiringTrends": "2-3 sentences on current hiring trends for this profile",
    "bestTimeToApply": "strategic timing advice",
    "networkingTips": ["tip1", "tip2"]
  }
}`;

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 6000,
      messages: [{ role: "user", content: userMessage }],
      system: systemPrompt,
    });

    const responseText =
      message.content[0].type === "text" ? message.content[0].text : "{}";
    const result = JSON.parse(responseText);

    await db.insert(jobSearches).values({
      sessionId,
      status: "completed",
      jobListings: result,
    });

    return new Response(JSON.stringify({ success: true, ...result }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("search-jobs error:", err);
    return new Response(
      JSON.stringify({ error: "Failed to search jobs" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

export const config: Config = {
  path: "/api/search-jobs",
  method: "POST",
};
