import { getSessionUser } from "@/lib/auth";
import { KrisaChatClient } from "@/components/KrisaChatClient";

export const dynamic = "force-dynamic";

export default function KrisaPage() {
  const sessionUser = getSessionUser();
  return <KrisaChatClient sessionUser={sessionUser} />;
}
