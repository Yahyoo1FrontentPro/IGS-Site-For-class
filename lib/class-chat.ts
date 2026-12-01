import { ClassChatMessage, UserRole } from "@/types";
import { generateId, readLocalStore, writeLocalStore } from "@/lib/local-store";
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase";

function mapRow(row: Record<string, unknown>): ClassChatMessage {
  const rawRole = String(row.user_role ?? "student");
  const userRole: UserRole | "ai" =
    rawRole === "admin" || rawRole === "ai" ? rawRole : "student";

  return {
    id: String(row.id),
    user_id: String(row.user_id ?? ""),
    username: String(row.username ?? "Student"),
    user_role: userRole,
    role_title: typeof row.role_title === "string" ? row.role_title : null,
    message: String(row.message ?? ""),
    created_at: String(row.created_at ?? ""),
  };
}

export async function fetchClassChatMessages(
  limit = 120
): Promise<ClassChatMessage[]> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from("class_chat_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (!error && data) {
        return data
          .map((r) => mapRow(r as Record<string, unknown>))
          .reverse();
      }
    } catch {
      // Fallback to local store
    }
  }

  const store = readLocalStore();
  return [...store.chatMessages]
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )
    .slice(-limit);
}

export async function createClassChatMessage(input: {
  userId: string;
  username: string;
  userRole: UserRole | "ai";
  roleTitle?: string | null;
  message: string;
}): Promise<ClassChatMessage> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      const { data, error } = await supabase
        .from("class_chat_messages")
        .insert({
          user_id: input.userId,
          username: input.username,
          user_role: input.userRole,
          role_title: input.roleTitle ?? null,
          message: input.message,
        })
        .select("*")
        .single();

      if (!error && data) {
        return mapRow(data as Record<string, unknown>);
      }
      if (error) {
        console.error("[class-chat] insert error:", error.message);
      }
    } catch (err) {
      console.error("[class-chat] insert exception:", err);
    }
  }

  const store = readLocalStore();
  const created: ClassChatMessage = {
    id: generateId(),
    user_id: input.userId,
    username: input.username,
    user_role: input.userRole,
    role_title: input.roleTitle ?? null,
    message: input.message,
    created_at: new Date().toISOString(),
  };
  store.chatMessages.push(created);
  if (store.chatMessages.length > 500) {
    store.chatMessages = store.chatMessages.slice(-500);
  }
  writeLocalStore(store);
  return created;
}

export async function deleteClassChatMessage(input: {
  id: string;
  requesterId: string;
  isAdmin: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = getSupabaseAdminClient();
      const { data: existing } = await supabase
        .from("class_chat_messages")
        .select("id, user_id")
        .eq("id", input.id)
        .maybeSingle();

      if (!existing) {
        return { ok: false, error: "Message not found." };
      }

      if (!input.isAdmin && String(existing.user_id) !== input.requesterId) {
        return { ok: false, error: "You can only delete your own messages." };
      }

      const { error } = await supabase
        .from("class_chat_messages")
        .delete()
        .eq("id", input.id);

      if (!error) return { ok: true };
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  const found = store.chatMessages.find((m) => m.id === input.id);
  if (!found) return { ok: false, error: "Message not found." };
  if (!input.isAdmin && found.user_id !== input.requesterId) {
    return { ok: false, error: "You can only delete your own messages." };
  }
  store.chatMessages = store.chatMessages.filter((m) => m.id !== input.id);
  writeLocalStore(store);
  return { ok: true };
}
