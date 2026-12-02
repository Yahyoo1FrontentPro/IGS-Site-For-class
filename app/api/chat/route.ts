import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  createClassChatMessage,
  deleteClassChatMessage,
  fetchClassChatMessages,
} from "@/lib/class-chat";
import { fetchAllHomework } from "@/lib/homework";
import { fetchHubDataset } from "@/lib/supabase";
import { askArni } from "@/lib/arni";

export async function GET() {
  const messages = await fetchClassChatMessages(120);
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in to send messages in the MYP 3 Class Chat." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      message?: unknown;
      lang?: unknown;
    };

    const text =
      typeof body.message === "string" ? body.message.trim().slice(0, 1000) : "";

    if (!text) {
      return NextResponse.json(
        { error: "Message cannot be empty." },
        { status: 400 }
      );
    }

    const saved = await createClassChatMessage({
      userId: user.id,
      username: user.username,
      userRole: user.role,
      roleTitle: user.role_title ?? null,
      message: text,
    });

    let arniReplyMessage = null;

    // If someone mentions @Arni in the class chat, Arni joins in and replies publicly!
    if (/(^|\s)@arni\b/i.test(text)) {
      try {
        const [homework, dataset] = await Promise.all([
          fetchAllHomework().catch(() => []),
          fetchHubDataset({ includeScheduleImages: false, pointLogLimit: 1000 }).catch(
            () => null
          ),
        ]);
        const cleanPrompt = text.replace(/@arni\b/gi, "").trim() || text;
        const ai = await askArni({
          messages: [{ role: "user", text: cleanPrompt }],
          username: user.username,
          lang: body.lang === "ru" ? "ru" : "en",
          mode: "general",
          isGroupChat: true,
          homework,
          dataset,
        });

        arniReplyMessage = await createClassChatMessage({
          userId: "arni-ai-bot",
          username: "Arni",
          userRole: "ai",
          roleTitle: "Class AI",
          message: ai.reply,
        });
      } catch {
        // Don't fail the user's own chat message if Arni has a transient hiccup
      }
    }

    return NextResponse.json(
      {
        message: saved,
        arniReply: arniReplyMessage,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json({ error: "Missing message id." }, { status: 400 });
  }

  const result = await deleteClassChatMessage({
    id,
    requesterId: user.id,
    isAdmin: user.role === "admin",
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Could not delete message." },
      { status: 403 }
    );
  }

  return NextResponse.json({ deleted: true });
}
