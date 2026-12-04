import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_STUDENT_PASSWORD_HASH,
  isAdminAuthenticated,
} from "@/lib/auth";
import {
  generateId,
  readLocalStore,
  writeLocalStore,
} from "@/lib/local-store";
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase";

const STUDENT_SELECT =
  "id, name, first_name, last_name, birth_date, is_active, created_at";

function normalizeBirthDate(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : undefined;
}

function buildFullName(
  firstName: string | null,
  lastName: string | null,
  fallbackName: string
): string {
  if (lastName && firstName) return `${lastName} ${firstName}`;
  if (fallbackName) return fallbackName;
  return [lastName, firstName].filter(Boolean).join(" ");
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      name?: unknown;
      firstName?: unknown;
      lastName?: unknown;
      birthDate?: unknown;
    };

    const rawFirst =
      typeof body.firstName === "string" ? body.firstName.trim() : "";
    const rawLast =
      typeof body.lastName === "string" ? body.lastName.trim() : "";
    const rawName = typeof body.name === "string" ? body.name.trim() : "";

    let firstName: string | null = rawFirst || null;
    let lastName: string | null = rawLast || null;
    const name = buildFullName(firstName, lastName, rawName);

    if (!firstName && !lastName && name.includes(" ")) {
      const parts = name.split(/\s+/);
      lastName = parts[0] || null;
      firstName = parts.slice(1).join(" ") || null;
    }

    const birthDate = normalizeBirthDate(body.birthDate) ?? null;

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Student last name and first name are required." },
        { status: 400 }
      );
    }

    if (isSupabaseAdminConfigured()) {
      const supabase = getSupabaseAdminClient();
      let { data, error } = await supabase
        .from("students")
        .insert({
          name,
          first_name: firstName,
          last_name: lastName,
          birth_date: birthDate,
          is_active: true,
        })
        .select(STUDENT_SELECT)
        .single();

      // Fallback if first_name/last_name/birth_date columns don't exist yet
      if (
        error &&
        (error.message.includes("first_name") ||
          error.message.includes("last_name") ||
          error.message.includes("birth_date"))
      ) {
        const retry = await supabase
          .from("students")
          .insert({ name, is_active: true })
          .select("id, name, is_active, created_at")
          .single();
        data = retry.data
          ? {
              ...retry.data,
              first_name: firstName,
              last_name: lastName,
              birth_date: birthDate,
            }
          : null;
        error = retry.error;
      }

      // Backward compatibility if legacy team_id column still exists on students in Supabase
      if (error && error.message.includes("team_id")) {
        const { data: firstTeam } = await supabase
          .from("teams")
          .select("id")
          .limit(1)
          .maybeSingle();
        const retry = await supabase
          .from("students")
          .insert({
            name,
            first_name: firstName,
            last_name: lastName,
            birth_date: birthDate,
            team_id: firstTeam?.id,
            is_active: true,
          })
          .select(STUDENT_SELECT)
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message ?? "Failed to add student." },
          { status: 500 }
        );
      }

      const safeUsername = (firstName || name).replace(/\s+/g, "_");
      const { data: existingAcc } = await supabase
        .from("app_users")
        .select("id")
        .eq("username_lower", safeUsername.toLowerCase())
        .maybeSingle();

      if (!existingAcc) {
        await supabase.from("app_users").insert({
          username: safeUsername,
          password_hash: DEFAULT_STUDENT_PASSWORD_HASH,
          role: "student",
        });
      }

      return NextResponse.json({ student: data });
    }

    const store = readLocalStore();
    const created = {
      id: generateId(),
      name,
      first_name: firstName,
      last_name: lastName,
      birth_date: birthDate,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    store.students.push(created);

    const safeUsername = (firstName || name).replace(/\s+/g, "_");
    if (!store.appUsers.some((u) => u.username_lower === safeUsername.toLowerCase())) {
      store.appUsers.push({
        id: generateId(),
        username: safeUsername,
        username_lower: safeUsername.toLowerCase(),
        phone: null,
        phone_normalized: null,
        password_hash: DEFAULT_STUDENT_PASSWORD_HASH,
        role: "student",
        created_at: new Date().toISOString(),
      });
    }

    writeLocalStore(store);
    return NextResponse.json({ student: created });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      studentId?: unknown;
      name?: unknown;
      firstName?: unknown;
      lastName?: unknown;
      birthDate?: unknown;
      isActive?: unknown;
    };

    const studentId = typeof body.studentId === "string" ? body.studentId.trim() : "";
    if (!studentId) {
      return NextResponse.json({ error: "Missing studentId." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    const hasFirst = typeof body.firstName === "string";
    const hasLast = typeof body.lastName === "string";

    if (hasFirst) {
      updates.first_name = (body.firstName as string).trim() || null;
    }
    if (hasLast) {
      updates.last_name = (body.lastName as string).trim() || null;
    }

    if (hasFirst || hasLast) {
      const combined = buildFullName(
        (updates.first_name as string | null) ?? null,
        (updates.last_name as string | null) ?? null,
        typeof body.name === "string" ? body.name.trim() : ""
      );
      if (combined.length >= 2) {
        updates.name = combined;
      }
    } else if (typeof body.name === "string" && body.name.trim().length >= 2) {
      updates.name = body.name.trim();
    }

    const normalizedBirth = normalizeBirthDate(body.birthDate);
    if (normalizedBirth !== undefined) {
      updates.birth_date = normalizedBirth;
    }

    if (typeof body.isActive === "boolean") {
      updates.is_active = body.isActive;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid fields to update." }, { status: 400 });
    }

    if (isSupabaseAdminConfigured()) {
      const supabase = getSupabaseAdminClient();
      let { data, error } = await supabase
        .from("students")
        .update(updates)
        .eq("id", studentId)
        .select(STUDENT_SELECT)
        .single();

      // Graceful fallback if optional profile columns aren't migrated yet
      if (
        error &&
        (error.message.includes("first_name") ||
          error.message.includes("last_name") ||
          error.message.includes("birth_date"))
      ) {
        const legacyUpdates: Record<string, unknown> = {};
        if (typeof updates.name === "string") legacyUpdates.name = updates.name;
        if (typeof updates.is_active === "boolean") {
          legacyUpdates.is_active = updates.is_active;
        }
        const retry = await supabase
          .from("students")
          .update(legacyUpdates)
          .eq("id", studentId)
          .select("id, name, is_active, created_at")
          .single();
        data = retry.data
          ? {
              ...retry.data,
              first_name: (updates.first_name as string | null) ?? null,
              last_name: (updates.last_name as string | null) ?? null,
              birth_date: (updates.birth_date as string | null) ?? null,
            }
          : null;
        error = retry.error;
      }

      if (error || !data) {
        return NextResponse.json(
          { error: error?.message ?? "Failed to update student." },
          { status: 500 }
        );
      }

      return NextResponse.json({ student: data });
    }

    const store = readLocalStore();
    const target = store.students.find((s) => s.id === studentId);
    if (!target) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }
    if (typeof updates.name === "string") target.name = updates.name;
    if ("first_name" in updates) {
      target.first_name = updates.first_name as string | null;
    }
    if ("last_name" in updates) {
      target.last_name = updates.last_name as string | null;
    }
    if ("birth_date" in updates) {
      target.birth_date = updates.birth_date as string | null;
    }
    if (typeof updates.is_active === "boolean") target.is_active = updates.is_active;
    writeLocalStore(store);

    return NextResponse.json({ student: target });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
