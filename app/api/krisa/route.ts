import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { fetchAllHomework } from "@/lib/homework";
import { askKrisa, KrisaChatMessage } from "@/lib/krisa";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      messages?: unknown;
      lang?: unknown;
    };

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return NextResponse.json(
        { error: "Please send a message to Krisa." },
        { status: 400 }
      );
    }

    const sanitized: KrisaChatMessage[] = body.messages
      .map((item) => {
        const obj = item as Record<string, unknown>;
        const role: "user" | "assistant" =
          obj.role === "assistant" ? "assistant" : "user";
        const text =
          typeof obj.text === "string" ? obj.text.trim().slice(0, 4000) : "";
        return { role, text };
      })
      .filter((m) => m.text.length > 0);

    if (sanitized.length === 0) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }

    const sessionUser = getSessionUser();
    const lang = body.lang === "ru" ? "ru" : "en";
    const homework = await fetchAllHomework().catch(() => []);

    const result = await askKrisa({
      messages: sanitized,
      username: sessionUser?.username ?? null,
      lang,
      homework,
    });

    return NextResponse.json({
      reply: result.reply,
      model: result.model,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Krisa could not reply right now. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
