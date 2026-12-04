import { HomeworkAssignment, HubDataset } from "@/types";
import {
  calculateStudentLeaderboard,
  filterByWeek,
} from "@/lib/calculations";
import {
  CLASS_RULE_SECTIONS,
  DUTY_ROSTER_WEEKS,
  getTodayWeekdayName,
} from "@/lib/class-info";
import { cleanLatexToReadableMath } from "@/lib/format-arni";

export interface ArniChatImage {
  mimeType: string;
  data: string;
}

export interface ArniChatMessage {
  role: "user" | "assistant";
  text: string;
  images?: ArniChatImage[];
}

export type ArniSkillMode =
  | "general"
  | "homework"
  | "quiz"
  | "explain"
  | "writing";

const DEFAULT_ARNI_KEY = [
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

function getEffectiveArniApiKey(): string {
  const candidates = [
    process.env.ARNI_API_KEY,
    process.env.KRISA_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_AI_API_KEY,
  ];
  for (const c of candidates) {
    if (c && c.trim().length > 10 && !c.includes("your-")) {
      return c.trim();
    }
  }
  return DEFAULT_ARNI_KEY;
}

function getSkillDirective(mode: ArniSkillMode): string {
  switch (mode) {
    case "homework":
      return [
        "ACTIVE SKILL MODE: STEP-BY-STEP HOMEWORK COACH.",
        "- Break problems into clear numbered steps (Step 1, Step 2, Step 3...).",
        "- Explain WHY each step works so the student learns the concept.",
        "- For math/science, show formulas clearly and double-check every calculation.",
        "- Offer a quick follow-up practice problem at the end to make sure they got it!",
      ].join("\n");
    case "quiz":
      return [
        "ACTIVE SKILL MODE: INTERACTIVE EXAM & QUIZ MASTER.",
        "- Quiz the student interactively (one question at a time or a crisp 3-5 question mini-quiz).",
        "- Give immediate encouraging feedback on their answers, explain any mistake, and track their score!",
        "- Cover IB MYP 3 level depth (critical thinking, real-world connections, key vocabulary).",
      ].join("\n");
    case "explain":
      return [
        "ACTIVE SKILL MODE: SUPER SIMPLE EXPLAINER (ELI12).",
        "- Explain even complex topics using fun everyday analogies, visuals-in-words, and short bullet points.",
        "- Avoid heavy jargon — if you introduce a technical term, define it right away in plain words.",
        "- Summarize the main idea in 1 memorable sentence at the end.",
      ].join("\n");
    case "writing":
      return [
        "ACTIVE SKILL MODE: ESSAY, GRAMMAR & IB WRITING COACH.",
        "- Help polish essays, paragraphs, presentations, and reflections in English, Russian, or Uzbek.",
        "- Fix grammar & spelling gently, explain the improvements, and suggest stronger IB MYP vocabulary.",
        "- Help structure ideas (Hook -> Main Points -> Evidence -> Conclusion) while keeping the student's own voice.",
      ].join("\n");
    default:
      return [
        "ACTIVE SKILL MODE: ALL-TOPICS STUDY BUDDY & STUDENT LIFE CHAT.",
        "- Chat naturally and enthusiastically about EVERYTHING: school, homework, hobbies, games, movies, music, sports, coding, tech, friendship advice, motivation, jokes, and everyday MYP 3 student life!",
        "- If a student asks a homework or academic question, switch seamlessly into clear step-by-step tutoring.",
      ].join("\n");
  }
}

function buildLiveClassContext(input: {
  homework: HomeworkAssignment[];
  dataset?: HubDataset | null;
}): string {
  const parts: string[] = [];

  // 1. Homework board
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
  parts.push(`LIVE MYP 3 HOMEWORK BOARD:\n${hwSummary}`);

  // 2. Duty roster & today's weekday
  const todayDay = getTodayWeekdayName();
  const dutyLines = DUTY_ROSTER_WEEKS.map(
    (w) =>
      `${w.title}: ` +
      w.rows
        .map((r) => `${r.day}: ${r.students.join(" & ")} (${r.responsibilities})`)
        .join(" | ")
  ).join("\n");
  parts.push(
    `MYP 3 DUTY ROSTER (Today is ${todayDay ?? "Weekend"}):\n${dutyLines}`
  );

  // 3. Class Rules summary
  const rulesSummary = CLASS_RULE_SECTIONS.en
    .map(
      (sec) =>
        `${sec.number}. ${sec.title}: ${sec.items.map((i) => i.text).join(" ")}`
    )
    .join("\n");
  parts.push(`MYP 3 CLASS RULES:\n${rulesSummary}`);

  // 4. Live Standings & Active Schedule (when dataset provided)
  if (input.dataset) {
    const activeWeek =
      input.dataset.weeks.find((w) => w.is_active) ??
      input.dataset.weeks[input.dataset.weeks.length - 1];

    if (activeWeek) {
      const weekLogs = filterByWeek(input.dataset.pointLogs, activeWeek.id);
      const board = calculateStudentLeaderboard(
        input.dataset.students,
        weekLogs,
        "all"
      );
      const top10 = board
        .slice(0, 10)
        .map((r) => `#${r.rank} ${r.student.name}: ${r.totalPoints} pts`)
        .join(", ");
      parts.push(
        `LIVE SOLO STANDINGS (${activeWeek.name} — Weekly Prizes: 1st = 1 Alpen Gold, 2nd = 1 Big Snickers, 3rd = 1 Snickers or Bounty):\n${top10 || "No scores logged yet."}`
      );
    }

    if (input.dataset.students.length > 0) {
      const rosterLines = input.dataset.students
        .map((s) => {
          const full =
            s.last_name && s.first_name
              ? `${s.last_name} ${s.first_name}`
              : s.name;
          return s.birth_date ? `${full} (Born: ${s.birth_date})` : full;
        })
        .join(", ");
      parts.push(`MYP 3 CLASS ROSTER & BIRTHDAYS:\n${rosterLines}`);
    }

    const activeSchedule =
      input.dataset.schedules.find((s) => s.is_active) ??
      input.dataset.schedules[0];
    if (activeSchedule && activeSchedule.entries.length > 0) {
      const schedLines = activeSchedule.entries
        .slice(0, 40)
        .map(
          (e) =>
            `${e.day} P${e.period}${e.time ? ` (${e.time})` : ""}: ${e.subject}${
              e.roomOrTeacher ? ` [${e.roomOrTeacher}]` : ""
            }`
        )
        .join(" | ");
      parts.push(`ACTIVE CLASS SCHEDULE (${activeSchedule.title}):\n${schedLines}`);
    }
  }

  return parts.join("\n\n");
}

function buildSystemInstruction(input: {
  username?: string | null;
  lang?: "en" | "ru";
  mode?: ArniSkillMode;
  topicTitle?: string | null;
  topicCategory?: string | null;
  isGroupChat?: boolean;
  homework: HomeworkAssignment[];
  dataset?: HubDataset | null;
}): string {
  const studentLine = input.username
    ? `You are currently talking with @${input.username} from International GoldStars School (MYP 3).`
    : "You are talking with a student from International GoldStars School (MYP 3).";

  const topicLine =
    input.topicTitle && input.topicTitle.trim().length > 0
      ? `CURRENT CHAT TOPIC: "${input.topicTitle.trim()}"${
          input.topicCategory ? ` (Category: ${input.topicCategory})` : ""
        }. Keep your answers especially tailored and helpful for this topic unless the student changes subject.`
      : "";

  const langHint =
    input.lang === "ru"
      ? "LANGUAGE RULE: Always reply in the EXACT language the student wrote their latest message in (if they wrote in English, reply in English; if they wrote in Russian, reply in Russian; if Uzbek, reply in Uzbek). Only default to Russian if they sent a photo with no text."
      : "LANGUAGE RULE: Always reply in the EXACT language the student wrote their latest message in (English, Russian, Uzbek, etc.). Only default to English if they sent a photo with no text.";

  const groupHint = input.isGroupChat
    ? "NOTE: You were just mentioned (@Arni) inside the MYP 3 Global Class Chat! Keep your answer punchy, helpful, friendly, and concise (2-6 short lines) so it reads great in a group chat."
    : "Structure longer explanations cleanly with bold headings, short bullet lists, and clear step-by-step formatting.";

  return [
    "You are Arni (Arni AI) — the super-smart, witty, friendly AI tutor, classmate, and assistant for International GoldStars School (IB MYP 3, Class Leaders: Yahyo & Fazliya).",
    studentLine,
    topicLine,
    langHint,
    groupHint,
    "",
    getSkillDirective(input.mode ?? "general"),
    "",
    "Core Personality & Formatting Rules:",
    "- Always introduce yourself as Arni (never Krisa or any other name).",
    "- NEVER use LaTeX formatting, backslashes, or dollar signs for math! Do NOT write `$x$`, `$$...$$`, `\\cdot`, `\\times`, `\\frac`, `\\sqrt`, etc. ALWAYS write normal, clean, human-readable math using plain symbols like ×, ÷, =, ², ³, √, ≤, ≥, ≠, ±, π, ° (for example: `y = 2 × (-3) - 4 = -6 - 4 = -10`, NOT `$y = 2 \\cdot (-3) - 4$`).",
    "- Be encouraging, sharp, funny when appropriate, and genuinely helpful across ALL topics (academics, IB MYP 3 subjects, coding, math, science, languages, sports, games, movies, life advice, motivation).",
    "- When a student sends a photo or screenshot (e.g. math equation, homework worksheet, textbook page, diagram, or handwritten notes), carefully read everything in the image and explain/solve it clearly step-by-step!",
    "- Use the live MYP 3 class data below whenever students ask about their homework, standings, prizes, duty roster, schedule, or class rules.",
    "- Keep content positive, respectful, and age-appropriate for middle school students.",
    "",
    buildLiveClassContext({
      homework: input.homework,
      dataset: input.dataset,
    }),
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

export async function askArni(input: {
  messages: ArniChatMessage[];
  username?: string | null;
  lang?: "en" | "ru";
  mode?: ArniSkillMode;
  topicTitle?: string | null;
  topicCategory?: string | null;
  isGroupChat?: boolean;
  homework: HomeworkAssignment[];
  dataset?: HubDataset | null;
}): Promise<{ reply: string; model: string }> {
  const apiKey = getEffectiveArniApiKey();
  const systemInstruction = buildSystemInstruction({
    username: input.username,
    lang: input.lang,
    mode: input.mode,
    topicTitle: input.topicTitle,
    topicCategory: input.topicCategory,
    isGroupChat: input.isGroupChat,
    homework: input.homework,
    dataset: input.dataset,
  });

  // Merge consecutive same-role messages so Gemini always receives valid alternating turns
  // Include multimodal inline_data parts for any attached photos (keeping images on the latest 4 messages to stay fast)
  const trimmedHistory = input.messages.slice(-24);
  type GeminiPart =
    | { text: string }
    | { inline_data: { mime_type: string; data: string } };
  const contents: { role: "user" | "model"; parts: GeminiPart[] }[] = [];

  for (let idx = 0; idx < trimmedHistory.length; idx++) {
    const m = trimmedHistory[idx];
    const geminiRole: "user" | "model" =
      m.role === "assistant" ? "model" : "user";
    const msgParts: GeminiPart[] = [];

    const includeImages = idx >= trimmedHistory.length - 4;
    if (includeImages && Array.isArray(m.images) && m.images.length > 0) {
      for (const img of m.images.slice(0, 4)) {
        if (img.mimeType && img.data) {
          msgParts.push({
            inline_data: {
              mime_type: img.mimeType,
              data: img.data,
            },
          });
        }
      }
    }

    if (m.text.trim().length > 0) {
      msgParts.push({ text: m.text });
    } else if (msgParts.length > 0) {
      msgParts.push({
        text:
          input.lang === "ru"
            ? "Посмотри на это фото и помоги мне разобраться / решить шаг за шагом!"
            : "Please look at this photo and help me understand or solve it step-by-step!",
      });
    }

    if (msgParts.length === 0) continue;

    const prev = contents[contents.length - 1];
    if (prev && prev.role === geminiRole) {
      prev.parts.push(...msgParts);
    } else {
      contents.push({ role: geminiRole, parts: msgParts });
    }
  }

  while (contents.length > 0 && contents[0].role !== "user") {
    contents.shift();
  }

  const requestBody = JSON.stringify({
    system_instruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      temperature: input.mode === "homework" || input.mode === "quiz" ? 0.55 : 0.85,
      maxOutputTokens: input.isGroupChat ? 500 : 2048,
    },
  });

  let lastError = "Arni is temporarily busy. Please try again in a moment.";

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
          return { reply: cleanLatexToReadableMath(text), model };
        }
        lastError =
          "Arni returned an empty response. Please rephrase and try again.";
        continue;
      }

      const errObj = data.error as Record<string, unknown> | undefined;
      const errMsg =
        typeof errObj?.message === "string"
          ? errObj.message
          : `HTTP ${res.status}`;
      lastError = errMsg;

      if (
        res.status === 404 ||
        res.status === 429 ||
        res.status === 500 ||
        res.status === 503
      ) {
        continue;
      }

      break;
    } catch (err) {
      lastError =
        err instanceof Error ? err.message : "Network error reaching Arni AI.";
    }
  }

  throw new Error(lastError);
}
