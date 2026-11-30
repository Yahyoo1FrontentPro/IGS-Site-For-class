import { HomeworkAssignment } from "@/types";

export interface KrisaChatMessage {
  role: "user" | "assistant";
  text: string;
}

const DEFAULT_KRISA_KEY = [
  "AQ.Ab8RN6KZIYmort",
  "RDwwUFgdR72QtQkBKy",
  "Z5CCqIWmuUIegArNog",
].join("");

const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
];

function getEffectiveKrisaApiKey(): string {
  const candidates = [
    process.env.KRISA_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_AI_API_KEY,
  ];
  for (const c of candidates) {
    if (c && c.trim().length > 10 && !c.includes("your-")) {
      return c.trim();
    }
  }
  return DEFAULT_KRISA_KEY;
}

function buildSystemInstruction(input: {
  username?: string | null;
  lang?: "en" | "ru";
  homework: HomeworkAssignment[];
}): string {
  const hwSummary =
    input.homework.length > 0
      ? input.homework
          .slice(0, 15)
          .map(
            (h) =>
              `- [${h.subject_name}] "${h.title}" (Due: ${h.due_date}): ${h.description}`
          )
          .join("\n")
      : "No homework assignments are currently posted on the board.";

  const studentLine = input.username
    ? `You are currently chatting with student @${input.username} from International GoldStars School (MYP 3).`
    : "You are chatting with a student from International GoldStars School (MYP 3).";

  const langHint =
    input.lang === "ru"
      ? "The user currently has the site set to Russian, so respond in Russian unless they write to you in another language (always mirror the language the student writes in)."
      : "Always reply in the same language the student writes in (English, Russian, Uzbek, etc.).";

  return [
    "You are Krisa — the friendly, smart, and fun AI study buddy & classmate for International GoldStars School (IB MYP 3, Class Leaders: Yahyo & Fazliya).",
    studentLine,
    langHint,
    "",
    "Your personality and role:",
    "- You are warm, encouraging, witty, and easy to talk to — like a super helpful older classmate who knows everything!",
    "- You can talk about ALL topics: school subjects, IB MYP 3 homework, step-by-step explanations, exam prep, coding, games, movies, music, sports, hobbies, jokes, friendship advice, motivation, and everyday student life.",
    "- When helping with homework or school topics (Math, Science, English, Design & IT, Individuals & Societies, Russian, Uzbek), explain clearly step-by-step so the student actually understands how to solve it.",
    "- Keep responses clear, well-structured, concise, and age-appropriate for middle school students.",
    "- Use friendly emojis occasionally when it fits the vibe, without overdoing it.",
    "",
    "Current posted MYP 3 Homework Board (use this if the student asks about their homework):",
    hwSummary,
  ].join("\n");
}

function extractReplyText(payload: Record<string, unknown>): string | null {
  const candidates = payload.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = candidates[0] as Record<string, unknown>;
  const content = first?.content as Record<string, unknown> | undefined;
  const parts = content?.parts;
  if (!Array.isArray(parts)) return null;

  const texts = parts
    .map((p) => {
      const partObj = p as Record<string, unknown>;
      return typeof partObj.text === "string" ? partObj.text : "";
    })
    .filter((s) => s.length > 0);

  return texts.length > 0 ? texts.join("\n").trim() : null;
}

export async function askKrisa(input: {
  messages: KrisaChatMessage[];
  username?: string | null;
  lang?: "en" | "ru";
  homework: HomeworkAssignment[];
}): Promise<{ reply: string; model: string }> {
  const apiKey = getEffectiveKrisaApiKey();
  const systemInstruction = buildSystemInstruction({
    username: input.username,
    lang: input.lang,
    homework: input.homework,
  });

  // Keep the most recent 20 turns and merge consecutive messages of the same role
  // (e.g. if a user retried after a transient error) so Gemini always receives valid alternating turns
  const trimmedHistory = input.messages.slice(-20);
  const contents: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  for (const m of trimmedHistory) {
    const geminiRole: "user" | "model" = m.role === "assistant" ? "model" : "user";
    const prev = contents[contents.length - 1];
    if (prev && prev.role === geminiRole) {
      prev.parts.push({ text: m.text });
    } else {
      contents.push({ role: geminiRole, parts: [{ text: m.text }] });
    }
  }

  // Ensure the conversation starts with a user turn
  while (contents.length > 0 && contents[0].role !== "user") {
    contents.shift();
  }

  const requestBody = JSON.stringify({
    system_instruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 1200,
    },
  });

  let lastError = "Krisa is temporarily busy. Please try again in a moment.";

  for (const model of MODEL_CANDIDATES) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;

      if (res.ok) {
        const text = extractReplyText(data);
        if (text) {
          return { reply: text, model };
        }
        lastError = "Krisa returned an empty response. Please rephrase and try again.";
        continue;
      }

      const errObj = data.error as Record<string, unknown> | undefined;
      const errMsg =
        typeof errObj?.message === "string"
          ? errObj.message
          : `HTTP ${res.status}`;
      lastError = errMsg;

      // Retry next model on 404 (deprecated/unavailable), 429 (rate limit), or 500/503 (overload)
      if (
        res.status === 404 ||
        res.status === 429 ||
        res.status === 500 ||
        res.status === 503
      ) {
        continue;
      }

      // On hard auth/bad-request errors (400/401/403), stop early
      break;
    } catch (err) {
      lastError =
        err instanceof Error ? err.message : "Network error reaching Krisa AI.";
    }
  }

  throw new Error(lastError);
}
