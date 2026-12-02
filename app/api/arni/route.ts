import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { fetchAllHomework } from "@/lib/homework";
import { fetchHubDataset } from "@/lib/supabase";
import {
  askArni,
  ArniChatImage,
  ArniChatMessage,
  ArniSkillMode,
} from "@/lib/arni";

const VALID_MODES: ArniSkillMode[] = [
  "general",
  "homework",
  "quiz",
  "explain",
  "writing",
];

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      messages?: unknown;
      lang?: unknown;
      mode?: unknown;
      topicTitle?: unknown;
      topicCategory?: unknown;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json(
        { error: "Please send a message to Arni." },
        { status: 400 }
      );
    }

    const sanitized: ArniChatMessage[] = body.messages
      .map((item) => {
        const obj = item as Record<string, unknown>;
        const role: "user" | "assistant" =
          obj.role === "assistant" ? "assistant" : "user";
        const text =
          typeof obj.text === "string" ? obj.text.trim().slice(0, 4000) : "";

        const images: ArniChatImage[] = [];
        if (Array.isArray(obj.images)) {
          for (const rawImg of obj.images.slice(0, 4)) {
            if (typeof rawImg === "string" && rawImg.startsWith("data:image/")) {
              const commaIdx = rawImg.indexOf(",");
              if (commaIdx > 0) {
                const header = rawImg.slice(5, commaIdx); // e.g. image/jpeg;base64
                const mimeType = header.split(";")[0] || "image/jpeg";
                const data = rawImg.slice(commaIdx + 1);
                if (data.length > 0 && data.length <= 5_500_000) {
                  images.push({ mimeType, data });
                }
              }
            } else if (rawImg && typeof rawImg === "object") {
              const imgObj = rawImg as Record<string, unknown>;
              const mimeType =
                typeof imgObj.mimeType === "string" &&
                imgObj.mimeType.startsWith("image/")
                  ? imgObj.mimeType
                  : "image/jpeg";
              const data =
                typeof imgObj.data === "string" ? imgObj.data.trim() : "";
              if (data.length > 0 && data.length <= 5_500_000) {
                images.push({ mimeType, data });
              }
            }
          }
        }

        return {
          role,
          text,
          images: images.length > 0 ? images : undefined,
        };
      })
      .filter((m) => m.text.length > 0 || (m.images && m.images.length > 0));

    if (sanitized.length === 0) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }

    const sessionUser = getSessionUser();
    const lang = body.lang === "ru" ? "ru" : "en";
    const mode: ArniSkillMode = VALID_MODES.includes(body.mode as ArniSkillMode)
      ? (body.mode as ArniSkillMode)
      : "general";

    const [homework, dataset] = await Promise.all([
      fetchAllHomework().catch(() => []),
      fetchHubDataset({ includeScheduleImages: false, pointLogLimit: 1000 }).catch(
        () => null
      ),
    ]);

    const topicTitle =
      typeof body.topicTitle === "string"
        ? body.topicTitle.trim().slice(0, 120)
        : null;
    const topicCategory =
      typeof body.topicCategory === "string"
        ? body.topicCategory.trim().slice(0, 60)
        : null;

    const result = await askArni({
      messages: sanitized,
      username: sessionUser?.username ?? null,
      lang,
      mode,
      topicTitle,
      topicCategory,
      homework,
      dataset,
    });

    return NextResponse.json({
      reply: result.reply,
      model: result.model,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Arni could not reply right now. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
