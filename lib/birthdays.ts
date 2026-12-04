import { AppLanguage, Student } from "@/types";

export interface ParsedStudentName {
  lastName: string;
  firstName: string;
  fullName: string;
}

export function getStudentNameParts(student: Student): ParsedStudentName {
  const last = student.last_name?.trim() ?? "";
  const first = student.first_name?.trim() ?? "";
  if (last && first) {
    return { lastName: last, firstName: first, fullName: `${last} ${first}` };
  }
  const parts = student.name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return {
      lastName: last || parts[0],
      firstName: first || parts.slice(1).join(" "),
      fullName: student.name.trim(),
    };
  }
  return {
    lastName: last || "",
    firstName: first || student.name.trim(),
    fullName: student.name.trim(),
  };
}

export function parseBirthDate(
  birthDate: string | null | undefined
): { year: number; month: number; day: number } | null {
  if (!birthDate) return null;
  const match = birthDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatBirthdayFull(
  birthDate: string | null | undefined,
  lang: AppLanguage = "en"
): string {
  const parsed = parseBirthDate(birthDate);
  if (!parsed) return "—";
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  if (lang === "ru") {
    return dt.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  return dt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatBirthdayCompact(
  birthDate: string | null | undefined,
  lang: AppLanguage = "en"
): string {
  const parsed = parseBirthDate(birthDate);
  if (!parsed) return "";
  const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  if (lang === "ru") {
    return dt.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export interface UpcomingBirthdayInfo {
  student: Student;
  daysUntil: number;
  isToday: boolean;
  turningAge: number;
  birthYear: number;
}

/**
 * Computes days until each student's next birthday relative to the given local date
 * (pass a client-side `new Date()` inside `useEffect` to stay 100% hydration-safe).
 */
export function computeUpcomingBirthdays(
  students: Student[],
  referenceDate: Date
): UpcomingBirthdayInfo[] {
  const todayYear = referenceDate.getFullYear();
  const todayStart = Date.UTC(
    todayYear,
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  const list: UpcomingBirthdayInfo[] = [];
  for (const student of students) {
    const parsed = parseBirthDate(student.birth_date);
    if (!parsed) continue;

    let nextYear = todayYear;
    let nextTs = Date.UTC(nextYear, parsed.month - 1, parsed.day);
    if (nextTs < todayStart) {
      nextYear = todayYear + 1;
      nextTs = Date.UTC(nextYear, parsed.month - 1, parsed.day);
    }

    const daysUntil = Math.round((nextTs - todayStart) / 86_400_000);
    list.push({
      student,
      daysUntil,
      isToday: daysUntil === 0,
      turningAge: nextYear - parsed.year,
      birthYear: parsed.year,
    });
  }

  return list.sort((a, b) => {
    if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
    return a.student.name.localeCompare(b.student.name);
  });
}
