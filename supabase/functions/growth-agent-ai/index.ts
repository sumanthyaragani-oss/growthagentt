import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-3-5-haiku-20241022";

type Action =
  | { kind: "quiz" | "fun" | "test" | "news"; topic: string; context?: string }
  | { kind: "roadmap"; topic: string; accuracy: number; score: number }
  | { kind: "insight"; topic: string; accuracy: number; streak: number; trend: "up" | "down" | "flat" }
  | { kind: "suggest"; interests: string[] };

const CONTENT_SHAPES: Record<string, string> = {
  quiz: `{ "type": "quiz", "question": string, "options": [string,string,string,string], "correctIndex": number }`,
  fun: `{ "type": "fun", "title": string, "prompt": string, "reflection": string }`,
  test: `{ "type": "test", "title": string, "questions": [{ "question": string, "options": [string,string,string,string], "correctIndex": number }] }`,
  news: `{ "type": "news", "headline": string, "summary": string, "takeaway": string }`,
};

function buildPrompt(a: Action): string {
  const base = "You are an educational content designer for students aged 16-22. ";
  switch (a.kind) {
    case "quiz":
      return base + `Generate one multiple-choice quiz question in the category "${a.topic}", solvable in under 60 seconds. Four options, exactly one correct. Respond with ONLY valid JSON in this exact shape: ${CONTENT_SHAPES.quiz}. No markdown fences, no preamble.`;
    case "fun":
      return base + `Generate one short, playful creative challenge in the category "${a.topic}" that a student can do in 2-3 minutes with just pen and paper or their mind. Include a one-line reflection prompt. Respond with ONLY valid JSON in this exact shape: ${CONTENT_SHAPES.fun}. No markdown fences, no preamble.`;
    case "test":
      return base + `Generate a short mini-test of 3 questions in the category "${a.topic}", each multiple-choice with four options and exactly one correct answer. Respond with ONLY valid JSON in this exact shape: ${CONTENT_SHAPES.test}. No markdown fences, no preamble.`;
    case "news":
      return base + `Generate one short, factually reasonable informational snippet relevant to "${a.topic}" — framed as a brief explainer (not a fabricated citation). Keep it under 80 words. Respond with ONLY valid JSON in this exact shape: ${CONTENT_SHAPES.news}. No markdown fences, no preamble.`;
    case "roadmap":
      return base + `A student working on "${a.topic}" has ${Math.round(a.accuracy * 100)}% accuracy and an overall score of ${a.score}/100. Generate a practical 3-5 step roadmap to improve in this area. Each step: a short title and one-line action. Respond with ONLY valid JSON: { "topic": string, "steps": [{ "title": string, "detail": string }] }. No markdown fences, no preamble.`;
    case "insight":
      return base + `A student's stats for "${a.topic}": accuracy ${Math.round(a.accuracy * 100)}%, ${a.streak}-day streak, trend ${a.trend}. Write ONE plain-English insight sentence (max 20 words) summarizing whether this topic is working for them. Respond with ONLY valid JSON: { "insight": string }. No markdown fences, no preamble.`;
    case "suggest":
      return base + `A student is interested in: ${a.interests.join(", ")}. Suggest 1-2 NEW topics they might enjoy that are NOT in that list. Respond with ONLY valid JSON: { "suggestions": [{ "topic": string, "reason": string }] }. No markdown fences, no preamble.`;
  }
}

function fallbackContent(a: Action): unknown {
  switch (a.kind) {
    case "quiz":
      return {
        type: "quiz",
        question: `Quick ${a.topic} check: which of these best describes a core idea in ${a.topic}?`,
        options: [
          `A foundational concept in ${a.topic}`,
          "An unrelated historical event",
          "A random number",
          "A cooking recipe",
        ],
        correctIndex: 0,
      };
    case "fun":
      return {
        type: "fun",
        title: `${a.topic} freewrite`,
        prompt: `Spend 2 minutes listing every idea you can connect to ${a.topic}.`,
        reflection: "Which connection surprised you most?",
      };
    case "test":
      return {
        type: "test",
        title: `${a.topic} mini-test`,
        questions: [
          { question: `Which is central to ${a.topic}?`, options: ["Core idea", "Irrelevant", "Random", "Recipe"], correctIndex: 0 },
          { question: `A good practice in ${a.topic} is to...`, options: ["Reflect regularly", "Ignore it", "Guess blindly", "Quit early"], correctIndex: 0 },
          { question: `Progress in ${a.topic} comes from...`, options: ["Consistency", "Luck", "Avoidance", "Speed"], correctIndex: 0 },
        ],
      };
    case "news":
      return {
        type: "news",
        headline: `${a.topic}: a field in motion`,
        summary: `${a.topic} continues to evolve as new ideas and methods reshape how students engage with it.`,
        takeaway: "Even brief, regular exposure compounds over time.",
      };
    case "roadmap":
      return {
        topic: a.topic,
        steps: [
          { title: "Daily reps", detail: `Spend 5 minutes a day on ${a.topic}.` },
          { title: "Mix formats", detail: "Alternate quizzes, challenges, and reading." },
          { title: "Track streaks", detail: "Aim for 3 consistent days, then extend." },
          { title: "Reflect weekly", detail: "Note what clicked and what didn't." },
        ],
      };
    case "insight":
      return { insight: `Steady engagement in ${a.topic} — keep going at this pace.` };
    case "suggest":
      return { suggestions: [{ topic: "Critical Thinking", reason: "A natural complement to your current interests." }] };
  }
}

async function callClaude(prompt: string): Promise<string> {
  const res = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 900,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Anthropic ${res.status}: ${txt.slice(0, 200)}`);
  }
  const data = await res.json();
  const block = Array.isArray(data.content) ? data.content[0] : null;
  return block?.text ?? "";
}

function safeParse(text: string): unknown | null {
  let t = text.trim();
  t = t.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const m = t.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  try {
    const action = (await req.json()) as Action;
    if (!action || !action.kind) {
      return new Response(JSON.stringify({ error: "Missing action.kind" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const prompt = buildPrompt(action);

    if (!ANTHROPIC_API_KEY) {
      return new Response(JSON.stringify({ data: fallbackContent(action), live: false, reason: "no-key" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let parsed: unknown | null = null;
    let live = false;
    try {
      const text = await callClaude(prompt);
      parsed = safeParse(text);
      if (parsed) live = true;
    } catch (e) {
      console.error("Claude call failed:", (e as Error).message);
    }

    if (!parsed) parsed = fallbackContent(action);

    return new Response(JSON.stringify({ data: parsed, live }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
