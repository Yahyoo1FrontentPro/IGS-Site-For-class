import { getSessionUser } from "@/lib/auth";
import { ArniChatClient } from "@/components/ArniChatClient";

export const dynamic = "force-dynamic";

export default function ArniPage() {
  const sessionUser = getSessionUser();
  return <ArniChatClient sessionUser={sessionUser} />;
}
