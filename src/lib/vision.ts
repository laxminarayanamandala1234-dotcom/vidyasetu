import { GoogleGenAI } from "@google/genai";

export interface VisionAnalysisOutput {
  extracted_text: string;
  search_keywords: string[];
  detected_subject: string;
  detected_topic: string;
  is_question: boolean;
  readable: boolean;
  answer_title: string;
  solution_markdown: string;
  key_points: string[];
  provider: string;
  model: string;
}

export interface VisionProviderInfo {
  provider: "gemini" | "groq" | null;
  model: string | null;
}

declare global {
  var __vidyaSetuGenAI: GoogleGenAI | null | undefined;
  var __vidyaSetuVisionWarned: boolean | undefined;
}

export function getAvailableVisionProviders(): { provider: "gemini" | "groq"; model: string }[] {
  const providers: { provider: "gemini" | "groq"; model: string }[] = [];
  if (process.env.GEMINI_API_KEY?.trim()) {
    providers.push({
      provider: "gemini",
      model: process.env.VISION_MODEL?.trim() || "gemini-3.5-flash-lite",
    });
  }
  if (process.env.GROQ_API_KEY?.trim()) {
    providers.push({
      provider: "groq",
      model: process.env.GROQ_VISION_MODEL?.trim() || "qwen/qwen3.8-27b",
    });
  }
  return providers;
}

export function getActiveVisionProvider(): VisionProviderInfo {
  const active = getAvailableVisionProviders()[0];
  if (active) return active;
  if (!globalThis.__vidyaSetuVisionWarned) {
    console.warn(
      "[VidyaSetu] No AI Vision provider configured (missing GEMINI_API_KEY and GROQ_API_KEY). Image search will return HTTP 503."
    );
    globalThis.__vidyaSetuVisionWarned = true;
  }
  return { provider: null, model: null };
}

export function getGeminiClient(): GoogleGenAI | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) return null;
  if (!globalThis.__vidyaSetuGenAI) {
    globalThis.__vidyaSetuGenAI = new GoogleGenAI({ apiKey: geminiKey });
  }
  return globalThis.__vidyaSetuGenAI;
}

/**
 * Safely strips optional markdown code fences (```json ... ```) and parses JSON.
 */
export function safeParseJsonObject<T>(rawText: string): T | null {
  if (!rawText || typeof rawText !== "string") return null;
  let cleaned = rawText.trim();

  // Strip ```json ... ``` or ``` ... ``` fences
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    cleaned = fenced[1].trim();
  }

  // First try direct parse
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Try extracting the outermost JSON object
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  te: "Telugu (తెలుగు) with standard technical/math terms in English where helpful",
  hi: "Hindi (हिन्दी) with standard technical/math terms in English where helpful",
};

function buildVisionPrompt(params: {
  board?: string;
  stream?: string;
  classOrYear?: string;
  semester?: string;
  subject?: string;
  unit?: string;
  hint?: string;
  lang?: string;
}): string {
  const targetLang = LANGUAGE_LABELS[(params.lang || "en").toLowerCase()] || "English";
  const scopeParts = [
    params.board ? `Board/Regulation: ${params.board}` : "",
    params.stream ? `Stream: ${params.stream}` : "",
    params.classOrYear ? `Class/Year: ${params.classOrYear}` : "",
    params.semester ? `Semester: ${params.semester}` : "",
    params.subject ? `Subject: ${params.subject}` : "",
    params.unit ? `Unit: ${params.unit}` : "",
  ].filter(Boolean);

  return [
    "You are VidyaSetu, an accurate Indian academic tutor inspecting a student's uploaded photo (textbook page, handwritten question, printed exam MCQ, math/physics/chemistry derivation, code snippet, or diagram).",
    scopeParts.length > 0 ? `Student Active Scope: ${scopeParts.join(" | ")}` : "",
    params.hint ? `Student Hint: ${params.hint}` : "",
    `Respond in: ${targetLang}.`,
    "",
    "Return ONLY a single valid JSON object (no markdown fences, no commentary outside JSON) with these exact keys:",
    "{",
    '  "extracted_text": "Exact question, text, equations, or code read from the photo.",',
    '  "search_keywords": ["3 to 6 concise topic keywords for syllabus search"],',
    '  "detected_subject": "Most likely subject name",',
    '  "detected_topic": "Specific topic or chapter name",',
    '  "is_question": true,',
    '  "readable": true,',
    '  "answer_title": "Short clear title for the solution or notes",',
    '  "solution_markdown": "If is_question=true: clear step-by-step worked solution ending with the final answer. If is_question=false: crisp structured study notes with definition, core concepts, and formulas.",',
    '  "key_points": ["3 to 5 concise exam takeaway bullets"]',
    "}",
    "",
    "Rules:",
    "- If the photo is blurry, blank, dark, rotated unreadably, or non-academic, set readable=false, leave extracted_text brief describing the issue, and keep solution_markdown empty.",
    "- Do NOT invent details not visible in the image.",
    "- Ensure valid JSON escaping (newlines as \\n, quotes escaped).",
  ]
    .filter(Boolean)
    .join("\n");
}

function normalizeVisionOutput(
  parsed: Partial<VisionAnalysisOutput> | null,
  rawFallback: string,
  provider: string,
  model: string
): VisionAnalysisOutput {
  if (!parsed) {
    const snippet = rawFallback.trim().slice(0, 1200);
    return {
      extracted_text: "",
      search_keywords: [],
      detected_subject: "",
      detected_topic: "",
      is_question: true,
      readable: Boolean(snippet),
      answer_title: "Photo Analysis",
      solution_markdown: snippet,
      key_points: [],
      provider,
      model,
    };
  }

  return {
    extracted_text: typeof parsed.extracted_text === "string" ? parsed.extracted_text.trim() : "",
    search_keywords: Array.isArray(parsed.search_keywords)
      ? parsed.search_keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 6)
      : [],
    detected_subject: typeof parsed.detected_subject === "string" ? parsed.detected_subject.trim() : "",
    detected_topic: typeof parsed.detected_topic === "string" ? parsed.detected_topic.trim() : "",
    is_question: Boolean(parsed.is_question),
    readable: parsed.readable !== false,
    answer_title:
      typeof parsed.answer_title === "string" && parsed.answer_title.trim()
        ? parsed.answer_title.trim()
        : "Photo Study Solution",
    solution_markdown: typeof parsed.solution_markdown === "string" ? parsed.solution_markdown.trim() : "",
    key_points: Array.isArray(parsed.key_points)
      ? parsed.key_points.map((k) => String(k).trim()).filter(Boolean).slice(0, 6)
      : [],
    provider,
    model,
  };
}

export async function analyzeStudyImage(params: {
  imageBuffer: Buffer;
  mimeType: string;
  board?: string;
  stream?: string;
  classOrYear?: string;
  semester?: string;
  subject?: string;
  unit?: string;
  hint?: string;
  lang?: string;
}): Promise<VisionAnalysisOutput> {
  const providerInfo = getActiveVisionProvider();
  if (!providerInfo.provider || !providerInfo.model) {
    throw new Error("VISION_NOT_CONFIGURED");
  }

  const prompt = buildVisionPrompt(params);
  const base64Data = params.imageBuffer.toString("base64");

  if (providerInfo.provider === "gemini") {
    const ai = getGeminiClient();
    if (!ai) throw new Error("VISION_NOT_CONFIGURED");

    const response = await ai.models.generateContent({
      model: providerInfo.model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const rawText = (response.text || "").trim();
    const parsed = safeParseJsonObject<Partial<VisionAnalysisOutput>>(rawText);
    return normalizeVisionOutput(parsed, rawText, "gemini", providerInfo.model);
  }

  // Groq OpenAI-compatible multimodal endpoint (when GROQ_API_KEY is configured)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) throw new Error("VISION_NOT_CONFIGURED");

  const dataUrl = `data:${params.mimeType};base64,${base64Data}`;
  const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqKey}`,
    },
    body: JSON.stringify({
      model: providerInfo.model,
      temperature: 0.2,
      max_tokens: 1800,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Groq Vision API error (${resp.status}): ${errText.slice(0, 200)}`);
  }

  const json = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const rawText = json.choices?.[0]?.message?.content?.trim() || "";
  const parsed = safeParseJsonObject<Partial<VisionAnalysisOutput>>(rawText);
  return normalizeVisionOutput(parsed, rawText, "groq", providerInfo.model);
}
