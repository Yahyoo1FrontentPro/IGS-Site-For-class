import { getSessionUser } from "@/lib/auth";
import { fetchClassChatMessages } from "@/lib/class-chat";
import { ClassChatClient } from "@/components/ClassChatClient";

export const dynamic = "force-dynamic";

export default async function ClassChatPage() {
  const [messages, sessionUser] = await Promise.all([
    fetchClassChatMessages(120),
    Promise.resolve(getSessionUser()),
  ]);

  return (
    <ClassChatClient
      initialMessages={messages}
      sessionUser={sessionUser}
    />
  );
}
