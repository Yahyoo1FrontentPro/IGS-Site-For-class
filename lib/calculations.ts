import {
  ActivityFeedItem,
  DayOfWeek,
  MostImprovedResult,
  PointLog,
  Student,
  StudentScoreRow,
  Subject,
  SubjectChampion,
  Week,
} from "@/types";

export const DAYS_OF_WEEK: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function filterByWeek<T extends { week_id: string }>(
  items: T[],
  selectedWeekId: string
): T[] {
  if (selectedWeekId === "all") return items;
  return items.filter((item) => item.week_id === selectedWeekId);
}

export function calculateStudentLeaderboard(
  students: Student[],
  pointLogs: PointLog[],
  filterSubjectId?: string
): StudentScoreRow[] {
  const hasSubjectFilter = Boolean(filterSubjectId && filterSubjectId !== "all");
  const logsByStudent = new Map<string, PointLog[]>();

  for (const log of pointLogs) {
    if (hasSubjectFilter && log.subject_id !== filterSubjectId) continue;
    const list = logsByStudent.get(log.student_id);
    if (list) {
      list.push(log);
    } else {
      logsByStudent.set(log.student_id, [log]);
    }
  }

  const activeStudents = students.filter((s) => s.is_active);

  const rows: Omit<StudentScoreRow, "rank">[] = activeStudents.map((student) => {
    const sLogs = logsByStudent.get(student.id) ?? [];
    let totalPoints = 0;
    let positivePoints = 0;
    let penaltyPoints = 0;
    let activeCount = 0;
    let starCount = 0;
    let aceCount = 0;
    let dutyCount = 0;
    let fairPlayCount = 0;
    const subjectPoints: Record<string, number> = {};

    for (const log of sLogs) {
      totalPoints += log.points;
      if (log.points > 0) positivePoints += log.points;
      if (log.points < 0) penaltyPoints += log.points;

      if (log.category === "Active") activeCount += 1;
      else if (log.category === "Star") starCount += 1;
      else if (log.category === "Ace") aceCount += 1;
      else if (log.category === "Duty") dutyCount += 1;
      else if (log.category === "Fair-Play") fairPlayCount += 1;

      subjectPoints[log.subject_id] = (subjectPoints[log.subject_id] ?? 0) + log.points;
    }

    return {
      student,
      totalPoints,
      positivePoints,
      penaltyPoints,
      activeCount,
      starCount,
      aceCount,
      dutyCount,
      fairPlayCount,
      subjectPoints,
    };
  });

  const sorted = [...rows].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.positivePoints !== a.positivePoints) return b.positivePoints - a.positivePoints;
    if (b.aceCount !== a.aceCount) return b.aceCount - a.aceCount;
    if (b.starCount !== a.starCount) return b.starCount - a.starCount;
    return a.student.name.localeCompare(b.student.name);
  });

  let currentRank = 1;
  return sorted.map((row, index) => {
    if (index > 0 && row.totalPoints < sorted[index - 1].totalPoints) {
      currentRank = index + 1;
    }
    return {
      ...row,
      rank: currentRank,
    };
  });
}

export function calculateOverallMVP(leaderboard: StudentScoreRow[]): StudentScoreRow | null {
  if (leaderboard.length === 0) return null;
  const top = leaderboard[0];
  if (top.totalPoints <= 0) return null;
  return top;
}

export function calculateSubjectChampions(
  subjects: Subject[],
  students: Student[],
  pointLogs: PointLog[]
): SubjectChampion[] {
  const activeStudents = students.filter((s) => s.is_active);
  const activeStudentMap = new Map(activeStudents.map((s) => [s.id, s]));
  const visibleSubjects = subjects.filter((sub) => !sub.is_hidden);

  // Single pass O(M) aggregation by subject -> student
  const statsBySubject = new Map<
    string,
    Map<string, { pts: number; aces: number; stars: number }>
  >();

  for (const log of pointLogs) {
    if (!activeStudentMap.has(log.student_id)) continue;
    let subMap = statsBySubject.get(log.subject_id);
    if (!subMap) {
      subMap = new Map();
      statsBySubject.set(log.subject_id, subMap);
    }
    let entry = subMap.get(log.student_id);
    if (!entry) {
      entry = { pts: 0, aces: 0, stars: 0 };
      subMap.set(log.student_id, entry);
    }
    entry.pts += log.points;
    if (log.category === "Ace") entry.aces += 1;
    else if (log.category === "Star") entry.stars += 1;
  }

  return visibleSubjects.map((subject) => {
    const subMap = statsBySubject.get(subject.id);
    if (!subMap || subMap.size === 0) {
      return {
        subject,
        student: null,
        points: 0,
        tiedCount: 0,
      };
    }

    const totals = Array.from(subMap.entries()).map(([studentId, stat]) => ({
      student: activeStudentMap.get(studentId)!,
      pts: stat.pts,
      aces: stat.aces,
      stars: stat.stars,
    }));

    totals.sort((a, b) => {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.aces !== a.aces) return b.aces - a.aces;
      if (b.stars !== a.stars) return b.stars - a.stars;
      return a.student.name.localeCompare(b.student.name);
    });

    const winner = totals[0];
    if (!winner || winner.pts <= 0) {
      return {
        subject,
        student: null,
        points: 0,
        tiedCount: 0,
      };
    }

    const tiedCount = totals.filter((t) => t.pts === winner.pts).length;

    return {
      subject,
      student: winner.student,
      points: winner.pts,
      tiedCount,
    };
  });
}

export function calculateMostImproved(
  selectedWeekId: string,
  weeks: Week[],
  students: Student[],
  allPointLogs: PointLog[]
): MostImprovedResult {
  if (selectedWeekId === "all") {
    const sortedWeeks = [...weeks].sort((a, b) => b.week_number - a.week_number);
    if (sortedWeeks.length < 2) {
      return {
        hasPreviousWeek: false,
        previousWeekName: null,
        student: null,
        currentPoints: 0,
        previousPoints: 0,
        delta: 0,
      };
    }
    const activeOrLatest = weeks.find((w) => w.is_active) ?? sortedWeeks[0];
    return calculateMostImproved(activeOrLatest.id, weeks, students, allPointLogs);
  }

  const currentWeek = weeks.find((w) => w.id === selectedWeekId);
  if (!currentWeek) {
    return {
      hasPreviousWeek: false,
      previousWeekName: null,
      student: null,
      currentPoints: 0,
      previousPoints: 0,
      delta: 0,
    };
  }

  const previousWeeks = weeks
    .filter((w) => w.week_number < currentWeek.week_number)
    .sort((a, b) => b.week_number - a.week_number);

  const prevWeek = previousWeeks[0];
  if (!prevWeek) {
    return {
      hasPreviousWeek: false,
      previousWeekName: null,
      student: null,
      currentPoints: 0,
      previousPoints: 0,
      delta: 0,
    };
  }

  // Single pass O(M) accumulation for both current and previous weeks
  const currentPtsByStudent = new Map<string, number>();
  const prevPtsByStudent = new Map<string, number>();
  for (const log of allPointLogs) {
    if (log.week_id === currentWeek.id) {
      currentPtsByStudent.set(
        log.student_id,
        (currentPtsByStudent.get(log.student_id) ?? 0) + log.points
      );
    } else if (log.week_id === prevWeek.id) {
      prevPtsByStudent.set(
        log.student_id,
        (prevPtsByStudent.get(log.student_id) ?? 0) + log.points
      );
    }
  }

  const activeStudents = students.filter((s) => s.is_active);
  const comparisons = activeStudents.map((student) => {
    const currentPoints = currentPtsByStudent.get(student.id) ?? 0;
    const previousPoints = prevPtsByStudent.get(student.id) ?? 0;
    const delta = currentPoints - previousPoints;
    return { student, currentPoints, previousPoints, delta };
  });

  comparisons.sort((a, b) => {
    if (b.delta !== a.delta) return b.delta - a.delta;
    if (b.currentPoints !== a.currentPoints) return b.currentPoints - a.currentPoints;
    return a.student.name.localeCompare(b.student.name);
  });

  const best = comparisons[0];
  if (!best || best.delta <= 0) {
    return {
      hasPreviousWeek: true,
      previousWeekName: prevWeek.name,
      student: null,
      currentPoints: 0,
      previousPoints: 0,
      delta: 0,
    };
  }

  return {
    hasPreviousWeek: true,
    previousWeekName: prevWeek.name,
    student: best.student,
    currentPoints: best.currentPoints,
    previousPoints: best.previousPoints,
    delta: best.delta,
  };
}

export function buildActivityFeed(
  pointLogs: PointLog[],
  students: Student[],
  subjects: Subject[],
  limit = 25
): ActivityFeedItem[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const subjectMap = new Map(subjects.map((sub) => [sub.id, sub]));

  return pointLogs
    .map((log) => ({
      log,
      ts: Date.parse(log.created_at) || 0,
    }))
    .sort((a, b) => b.ts - a.ts)
    .slice(0, limit)
    .map(({ log }) => {
      const student = studentMap.get(log.student_id);
      const subject = subjectMap.get(log.subject_id);

      return {
        id: log.id,
        studentName: student?.name ?? "Student",
        subjectName: subject?.name ?? "General",
        category: log.category,
        points: log.points,
        reason: log.reason,
        date: log.date,
        createdAt: log.created_at,
      };
    });
}

export function getCurrentDayOfWeek(): DayOfWeek {
  const dayIdx = new Date().getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  if (dayIdx >= 1 && dayIdx <= 6) {
    return DAYS_OF_WEEK[dayIdx - 1];
  }
  return "Monday";
}

export function formatShortDate(dateStr: string, lang: "en" | "ru" = "en"): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatTimestampRelative(
  isoStr: string,
  lang: "en" | "ru" = "en"
): string {
  if (!isoStr) return "";
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(lang === "ru" ? "ru-RU" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getTodayDateISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
