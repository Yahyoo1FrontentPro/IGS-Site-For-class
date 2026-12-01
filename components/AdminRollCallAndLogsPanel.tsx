"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Ban,
  BarChart3,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Edit3,
  Eye,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserX,
  X,
} from "lucide-react";
import {
  AbsenceReport,
  AppLanguage,
  LessonIncident,
  LessonIncidentType,
  RollCallEntry,
  RollCallStatus,
  Student,
  Subject,
} from "@/types";
import { getTodayDateISO } from "@/lib/calculations";
import { useLanguage } from "@/components/LanguageProvider";

interface AdminRollCallAndLogsPanelProps {
  students: Student[];
  subjects: Subject[];
  absences: AbsenceReport[];
  rollCalls: RollCallEntry[];
  onRollCallsChange: (next: RollCallEntry[]) => void;
  incidents: LessonIncident[];
  onIncidentsChange: (next: LessonIncident[]) => void;
  onNotify: (msg: {
    title: string;
    subtitle?: string;
    variant: "success" | "warning" | "error";
  }) => void;
}

function formatLocalizedDate(dateStr: string, lang: AppLanguage): string {
  const iso = dateStr.slice(0, 10);
  const parts = iso.split("-");
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(dt.getTime())) return dateStr;

  return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function AdminRollCallAndLogsPanel({
  students,
  subjects,
  absences,
  rollCalls,
  onRollCallsChange,
  incidents,
  onIncidentsChange,
  onNotify,
}: AdminRollCallAndLogsPanelProps) {
  const { lang, t } = useLanguage();

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.is_active)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [students]
  );

  const visibleSubjects = useMemo(
    () => subjects.filter((s) => !s.is_hidden && !s.is_duty_category),
    [subjects]
  );

  // ---- PART A: ROLL-CALL STATE ----
  const [rollDate, setRollDate] = useState<string>(() => getTodayDateISO());
  const [viewedHistoryDate, setViewedHistoryDate] = useState<string | null>(
    null
  );
  const [statusMap, setStatusMap] = useState<Record<string, RollCallStatus>>(
    {}
  );
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [studentGridSearch, setStudentGridSearch] = useState<string>("");
  const [savingRollCall, setSavingRollCall] = useState<boolean>(false);
  const [deletingRollDate, setDeletingRollDate] = useState<string | null>(null);
  const [copiedTelegram, setCopiedTelegram] = useState<boolean>(false);

  // History Searcher + Cumulative Stats toggle
  const [historySearchText, setHistorySearchText] = useState<string>("");
  const [historyDateFilter, setHistoryDateFilter] = useState<string>("");
  const [showAttendanceStats, setShowAttendanceStats] =
    useState<boolean>(false);

  // Sync statusMap & noteMap whenever rollDate or rollCalls changes
  useEffect(() => {
    const existingForDate = rollCalls.filter(
      (r) => r.roll_date.slice(0, 10) === rollDate
    );
    const nextMap: Record<string, RollCallStatus> = {};
    const nextNotes: Record<string, string> = {};

    for (const st of activeStudents) {
      const match = existingForDate.find(
        (r) =>
          r.student_id === st.id ||
          r.student_name.toLowerCase() === st.name.toLowerCase()
      );
      if (match) {
        nextMap[st.id] = match.status;
        if (match.note) nextNotes[st.id] = match.note;
      } else {
        const reported = absences.find(
          (a) =>
            a.absence_date.slice(0, 10) === rollDate &&
            a.username.toLowerCase() === st.name.toLowerCase()
        );
        nextMap[st.id] = reported ? "excused" : "present";
        if (reported?.reason) {
          nextNotes[st.id] = reported.reason.slice(0, 120);
        }
      }
    }
    setStatusMap(nextMap);
    setNoteMap(nextNotes);
  }, [rollDate, rollCalls, activeStudents, absences]);

  const filteredActiveStudents = useMemo(() => {
    const q = studentGridSearch.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter((s) => s.name.toLowerCase().includes(q));
  }, [activeStudents, studentGridSearch]);

  // All saved roll-call dates with counts + searchable entries
  const allRollCallSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        present: number;
        late: number;
        absent: number;
        excused: number;
        entries: RollCallEntry[];
      }
    >();
    for (const r of rollCalls) {
      const dKey = r.roll_date.slice(0, 10);
      const curr = map.get(dKey) ?? {
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        entries: [],
      };
      curr[r.status] += 1;
      curr.entries.push(r);
      map.set(dKey, curr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [rollCalls]);

  // Filtered roll-call history based on date picker & text/student search
  const filteredHistorySummaries = useMemo(() => {
    const q = historySearchText.trim().toLowerCase();
    return allRollCallSummaries.filter(([dateStr, summary]) => {
      if (historyDateFilter && dateStr !== historyDateFilter) {
        return false;
      }
      if (!q) return true;
      const enDate = formatLocalizedDate(dateStr, "en").toLowerCase();
      const ruDate = formatLocalizedDate(dateStr, "ru").toLowerCase();
      if (
        dateStr.toLowerCase().includes(q) ||
        enDate.includes(q) ||
        ruDate.includes(q)
      ) {
        return true;
      }
      // Also match if any student with non-present or matching name is in that date
      return summary.entries.some(
        (e) =>
          e.student_name.toLowerCase().includes(q) ||
          (e.note && e.note.toLowerCase().includes(q))
      );
    });
  }, [allRollCallSummaries, historySearchText, historyDateFilter]);

  const viewedDateEntries = useMemo(() => {
    if (!viewedHistoryDate) return [];
    return rollCalls
      .filter((r) => r.roll_date.slice(0, 10) === viewedHistoryDate)
      .sort((a, b) => a.student_name.localeCompare(b.student_name));
  }, [rollCalls, viewedHistoryDate]);

  const viewedDateGroups = useMemo(() => {
    const groups: Record<RollCallStatus, RollCallEntry[]> = {
      present: [],
      late: [],
      absent: [],
      excused: [],
    };
    for (const entry of viewedDateEntries) {
      groups[entry.status].push(entry);
    }
    return groups;
  }, [viewedDateEntries]);

  // Cumulative attendance stats across all saved roll-call dates
  const studentAttendanceStats = useMemo(() => {
    const statsMap = new Map<
      string,
      {
        name: string;
        present: number;
        late: number;
        absent: number;
        excused: number;
        total: number;
      }
    >();

    for (const st of activeStudents) {
      statsMap.set(st.name.toLowerCase(), {
        name: st.name,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        total: 0,
      });
    }

    for (const r of rollCalls) {
      const key = r.student_name.toLowerCase();
      const rec = statsMap.get(key) ?? {
        name: r.student_name,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        total: 0,
      };
      rec[r.status] += 1;
      rec.total += 1;
      statsMap.set(key, rec);
    }

    return Array.from(statsMap.values())
      .map((rec) => {
        const attended = rec.present + rec.late;
        const rate =
          rec.total > 0 ? Math.round((attended / rec.total) * 100) : 100;
        const perfect =
          rec.total > 0 &&
          rec.late === 0 &&
          rec.absent === 0 &&
          rec.excused === 0;
        return { ...rec, rate, perfect };
      })
      .sort((a, b) => {
        if (b.absent !== a.absent) return b.absent - a.absent;
        if (b.late !== a.late) return b.late - a.late;
        return a.name.localeCompare(b.name);
      });
  }, [activeStudents, rollCalls]);

  const currentCounts = useMemo(() => {
    const counts = { present: 0, late: 0, absent: 0, excused: 0 };
    for (const st of activeStudents) {
      const s = statusMap[st.id] ?? "present";
      counts[s] += 1;
    }
    return counts;
  }, [activeStudents, statusMap]);

  const handleMarkAllPresent = () => {
    const next: Record<string, RollCallStatus> = {};
    for (const st of activeStudents) {
      next[st.id] = "present";
    }
    setStatusMap(next);
  };

  const handleSaveRollCall = async () => {
    setSavingRollCall(true);
    try {
      const entries = activeStudents.map((st) => ({
        studentId: st.id,
        studentName: st.name,
        status: statusMap[st.id] ?? "present",
        note: noteMap[st.id]?.trim() || null,
      }));

      const res = await fetch("/api/admin/roll-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rollDate, entries }),
      });

      const data = (await res.json()) as {
        entries?: RollCallEntry[];
        error?: string;
      };

      if (!res.ok || !data.entries) {
        onNotify({
          title: t.rcSaveErrorToast,
          subtitle: data.error,
          variant: "error",
        });
        return;
      }

      const others = rollCalls.filter(
        (r) => r.roll_date.slice(0, 10) !== rollDate
      );
      onRollCallsChange([...data.entries, ...others]);
      setViewedHistoryDate(rollDate);
      onNotify({
        title: `${t.rcSavedToast} ${formatLocalizedDate(rollDate, lang)}`,
        subtitle: `${currentCounts.present} ${t.rcPresent} • ${currentCounts.late} ${t.rcLate} • ${currentCounts.absent} ${t.rcAbsent} • ${currentCounts.excused} ${t.rcExcused}`,
        variant: "success",
      });
    } finally {
      setSavingRollCall(false);
    }
  };

  const handleDeleteRollCallDate = async (dateStr: string) => {
    if (!window.confirm(t.rcDeleteDateConfirm)) return;
    setDeletingRollDate(dateStr);
    try {
      const res = await fetch(
        `/api/admin/roll-call?date=${encodeURIComponent(dateStr)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        onNotify({ title: t.rcSaveErrorToast, variant: "error" });
        return;
      }
      onRollCallsChange(
        rollCalls.filter((r) => r.roll_date.slice(0, 10) !== dateStr)
      );
      if (viewedHistoryDate === dateStr) {
        setViewedHistoryDate(null);
      }
      onNotify({
        title: `${t.rcDeletedToast} (${formatLocalizedDate(dateStr, lang)})`,
        variant: "warning",
      });
    } finally {
      setDeletingRollDate(null);
    }
  };

  const handleCopyTelegramSummary = async () => {
    if (!viewedHistoryDate || viewedDateEntries.length === 0) return;

    const dateLabel = formatLocalizedDate(viewedHistoryDate, lang);
    const fmtNames = (arr: RollCallEntry[]) =>
      arr.length === 0
        ? t.rcNoneInGroup
        : arr
            .map((e) => (e.note ? `${e.student_name} (${e.note})` : e.student_name))
            .join(", ");

    const lines = [
      `📋 MYP 3 — ${t.rcDetailsFor} ${dateLabel}`,
      `✅ ${t.rcPresent}: ${viewedDateGroups.present.length}`,
      `⏰ ${t.rcLate} (${viewedDateGroups.late.length}): ${fmtNames(viewedDateGroups.late)}`,
      `❌ ${t.rcAbsent} (${viewedDateGroups.absent.length}): ${fmtNames(viewedDateGroups.absent)}`,
      `📄 ${t.rcExcused} (${viewedDateGroups.excused.length}): ${fmtNames(viewedDateGroups.excused)}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedTelegram(true);
      setTimeout(() => setCopiedTelegram(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  // ---- PART B: TEACHER NO-SHOW & CANCELLED CLASSES LOG ----
  const [incidentType, setIncidentType] =
    useState<LessonIncidentType>("teacher_noshow");
  const [incidentDate, setIncidentDate] = useState<string>(() =>
    getTodayDateISO()
  );
  const [incidentSubject, setIncidentSubject] = useState<string>(
    () => visibleSubjects[0]?.name ?? "Mathematics"
  );
  const [customSubject, setCustomSubject] = useState<string>("");
  const [teacherName, setTeacherName] = useState<string>("");
  const [periodLabel, setPeriodLabel] = useState<string>("");
  const [incidentNotes, setIncidentNotes] = useState<string>("");
  const [savingIncident, setSavingIncident] = useState<boolean>(false);
  const [incidentFilter, setIncidentFilter] = useState<
    "all" | LessonIncidentType
  >("all");
  const [deletingIncidentId, setDeletingIncidentId] = useState<string | null>(
    null
  );

  const filteredIncidents = useMemo(() => {
    if (incidentFilter === "all") return incidents;
    return incidents.filter((i) => i.incident_type === incidentFilter);
  }, [incidents, incidentFilter]);

  const teacherNoShowCount = useMemo(
    () => incidents.filter((i) => i.incident_type === "teacher_noshow").length,
    [incidents]
  );

  const cancelledCount = useMemo(
    () => incidents.filter((i) => i.incident_type === "class_cancelled").length,
    [incidents]
  );

  const handleRecordIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveSubject =
      incidentSubject === "__custom__"
        ? customSubject.trim()
        : incidentSubject;

    if (!effectiveSubject) return;

    setSavingIncident(true);
    try {
      const res = await fetch("/api/admin/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          incidentDate,
          incidentType,
          subjectName: effectiveSubject,
          teacherName: teacherName.trim() || undefined,
          periodLabel: periodLabel.trim() || undefined,
          notes: incidentNotes.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        incident?: LessonIncident;
        error?: string;
      };

      if (!res.ok || !data.incident) {
        onNotify({
          title: t.rcIncErrorToast,
          subtitle: data.error,
          variant: "error",
        });
        return;
      }

      onIncidentsChange([data.incident, ...incidents]);
      setTeacherName("");
      setPeriodLabel("");
      setIncidentNotes("");
      onNotify({
        title:
          data.incident.incident_type === "teacher_noshow"
            ? `${t.rcIncSavedTeacher} (${data.incident.subject_name})`
            : `${t.rcIncSavedCancelled} (${data.incident.subject_name})`,
        subtitle: formatLocalizedDate(data.incident.incident_date, lang),
        variant: "success",
      });
    } finally {
      setSavingIncident(false);
    }
  };

  const handleDeleteIncident = async (item: LessonIncident) => {
    if (!window.confirm(`${t.rcIncDeleteConfirm} (${item.subject_name})`)) {
      return;
    }
    setDeletingIncidentId(item.id);
    try {
      const res = await fetch(
        `/api/admin/incidents?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        onNotify({ title: t.rcIncErrorToast, variant: "error" });
        return;
      }
      onIncidentsChange(incidents.filter((i) => i.id !== item.id));
      onNotify({ title: t.rcIncDeletedToast, variant: "warning" });
    } finally {
      setDeletingIncidentId(null);
    }
  };

  const hasHistoryFilter =
    historySearchText.trim().length > 0 || historyDateFilter.length > 0;

  return (
    <div className="space-y-8">
      {/* SECTION 1: DAILY ROLL-CALL */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-navy-900">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.rcTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.rcSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={rollDate}
              onChange={(e) => setRollDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
            />
            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {t.rcMarkAllPresent}
            </button>
            <button
              type="button"
              disabled={savingRollCall}
              onClick={handleSaveRollCall}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-xs font-bold text-white shadow hover:bg-navy-700 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {savingRollCall ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {t.rcSaveBtn}
            </button>
          </div>
        </div>

        {/* Live Counters + Quick Student Search + Attendance Stats Toggle */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {t.rcPresent}: {currentCounts.present}
            </span>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              {t.rcLate}: {currentCounts.late}
            </span>
            <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
              {t.rcAbsent}: {currentCounts.absent}
            </span>
            <span className="rounded-full bg-blue-100 px-3 py-1 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
              {t.rcExcused}: {currentCounts.excused}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={studentGridSearch}
                onChange={(e) => setStudentGridSearch(e.target.value)}
                placeholder={t.rcStudentSearchPh}
                className="w-44 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>

            {allRollCallSummaries.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAttendanceStats((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  showAttendanceStats
                    ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                    : "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {showAttendanceStats ? t.rcStatsBtnHide : t.rcStatsBtnShow}
              </button>
            )}
          </div>
        </div>

        {/* Cumulative Student Attendance Statistics Panel */}
        {showAttendanceStats && allRollCallSummaries.length > 0 && (
          <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
                  <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  {t.rcStatsTitle}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.rcStatsSubtitle} ({allRollCallSummaries.length}{" "}
                  {t.rcStatsDays})
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {studentAttendanceStats.map((st) => (
                <div
                  key={st.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-navy-900"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-extrabold text-slate-900 dark:text-white">
                        {st.name}
                      </span>
                      {st.perfect && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          <Award className="h-2.5 w-2.5" />
                          {t.rcStatsPerfect}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {st.present}
                      {t.rcAbbrPresent} • {st.late}
                      {t.rcAbbrLate} • {st.absent}
                      {t.rcAbbrAbsent} • {st.excused}
                      {t.rcAbbrExcused}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 text-xs font-black ${
                      st.rate >= 90
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : st.rate >= 75
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    }`}
                  >
                    {st.rate}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Student Roll-Call Grid */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredActiveStudents.map((st) => {
            const stStatus = statusMap[st.id] ?? "present";
            const selfAbsence = absences.find(
              (a) =>
                a.absence_date.slice(0, 10) === rollDate &&
                a.username.toLowerCase() === st.name.toLowerCase()
            );

            return (
              <div
                key={st.id}
                className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {st.name}
                  </span>
                  {selfAbsence && (
                    <span
                      title={selfAbsence.reason}
                      className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    >
                      {t.rcReportedAbsent}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      {
                        key: "present",
                        label: t.rcPresent,
                        active: "bg-emerald-600 text-white",
                      },
                      {
                        key: "late",
                        label: t.rcLate,
                        active: "bg-amber-500 text-white",
                      },
                      {
                        key: "absent",
                        label: t.rcAbsent,
                        active: "bg-rose-600 text-white",
                      },
                      {
                        key: "excused",
                        label: t.rcExcused,
                        active: "bg-blue-600 text-white",
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setStatusMap((prev) => ({ ...prev, [st.id]: opt.key }))
                      }
                      className={`truncate rounded-lg px-1 py-1.5 text-[10px] font-bold transition ${
                        stStatus === opt.key
                          ? opt.active
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Optional note input when student is Late, Absent, or Excused */}
                {stStatus !== "present" && (
                  <input
                    type="text"
                    maxLength={120}
                    value={noteMap[st.id] ?? ""}
                    onChange={(e) =>
                      setNoteMap((prev) => ({
                        ...prev,
                        [st.id]: e.target.value,
                      }))
                    }
                    placeholder={t.rcNotePlaceholder}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-navy-900 dark:text-slate-200"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Past Roll-Call Dates History + Searcher */}
        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {t.rcSavedDates} ({allRollCallSummaries.length})
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.rcClickDateHint}
              </p>
            </div>

            {/* Roll-Call Date & Student Searcher */}
            {allRollCallSummaries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-64 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={historySearchText}
                    onChange={(e) => setHistorySearchText(e.target.value)}
                    placeholder={t.rcSearchPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                  />
                </div>

                <input
                  type="date"
                  aria-label={t.rcPickDateFilter}
                  value={historyDateFilter}
                  onChange={(e) => {
                    const picked = e.target.value;
                    setHistoryDateFilter(picked);
                    if (
                      picked &&
                      allRollCallSummaries.some(([d]) => d === picked)
                    ) {
                      setViewedHistoryDate(picked);
                    }
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />

                {hasHistoryFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setHistorySearchText("");
                      setHistoryDateFilter("");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.rcClearFilter}
                  </button>
                )}
              </div>
            )}
          </div>

          {allRollCallSummaries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-6 text-center text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {t.rcNoSavedYet}
            </p>
          ) : filteredHistorySummaries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 py-6 text-center text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {t.rcNoMatchDates}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {filteredHistorySummaries.map(([dateStr, counts]) => {
                const isViewed = viewedHistoryDate === dateStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() =>
                      setViewedHistoryDate((prev) =>
                        prev === dateStr ? null : dateStr
                      )
                    }
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      isViewed
                        ? "border-blue-500 bg-blue-600 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200 dark:hover:border-blue-700"
                    }`}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{formatLocalizedDate(dateStr, lang)}</span>
                    <span
                      className={`text-[10px] ${
                        isViewed ? "text-blue-100" : "opacity-80"
                      }`}
                    >
                      ({counts.present}
                      {t.rcAbbrPresent} / {counts.late}
                      {t.rcAbbrLate} / {counts.absent}
                      {t.rcAbbrAbsent} / {counts.excused}
                      {t.rcAbbrExcused})
                    </span>
                    <Eye className="h-3.5 w-3.5 opacity-80" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Detailed Day Attendance Breakdown Panel */}
          {viewedHistoryDate && viewedDateEntries.length > 0 && (
            <div className="mt-4 rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/60 via-white to-white p-5 shadow-sm dark:border-blue-800/60 dark:from-blue-950/30 dark:via-navy-950 dark:to-navy-950">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                    <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    {t.rcDetailsFor}{" "}
                    {formatLocalizedDate(viewedHistoryDate, lang)}
                  </h3>
                  {viewedDateEntries[0]?.recorded_by && (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t.rcRecordedBy} @{viewedDateEntries[0].recorded_by} •{" "}
                      {viewedDateEntries.length} {t.dashStudentsCount}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyTelegramSummary()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    {copiedTelegram ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {t.rcCopiedTelegram}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {t.rcCopyTelegram}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRollDate(viewedHistoryDate);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {t.rcEditDateBtn}
                  </button>

                  <button
                    type="button"
                    disabled={deletingRollDate === viewedHistoryDate}
                    onClick={() =>
                      void handleDeleteRollCallDate(viewedHistoryDate)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.rcDeleteDateBtn}
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewedHistoryDate(null)}
                    aria-label="Close day report"
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* 4 Status Breakdown Cards: Late, Absent, Excused, Present */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* LATE */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/25">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      <Clock className="h-4 w-4" />
                      {t.rcLate}
                    </span>
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-black text-white">
                      {viewedDateGroups.late.length}
                    </span>
                  </div>
                  {viewedDateGroups.late.length === 0 ? (
                    <p className="mt-2 text-xs italic text-amber-700/70 dark:text-amber-400/70">
                      {t.rcNoneInGroup}
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {viewedDateGroups.late.map((entry) => (
                        <span
                          key={entry.id}
                          className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-navy-900 dark:text-amber-200"
                        >
                          {entry.student_name}
                          {entry.note && (
                            <span className="ml-1 font-normal opacity-75">
                              — {entry.note}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* ABSENT */}
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/25">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-rose-800 dark:text-rose-300">
                      <UserX className="h-4 w-4" />
                      {t.rcAbsent}
                    </span>
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-black text-white">
                      {viewedDateGroups.absent.length}
                    </span>
                  </div>
                  {viewedDateGroups.absent.length === 0 ? (
                    <p className="mt-2 text-xs italic text-rose-700/70 dark:text-rose-400/70">
                      {t.rcNoneInGroup}
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {viewedDateGroups.absent.map((entry) => (
                        <span
                          key={entry.id}
                          className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-bold text-rose-900 dark:border-rose-800 dark:bg-navy-900 dark:text-rose-200"
                        >
                          {entry.student_name}
                          {entry.note && (
                            <span className="ml-1 font-normal opacity-75">
                              — {entry.note}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* EXCUSED */}
                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/25">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-blue-800 dark:text-blue-300">
                      <UserMinus className="h-4 w-4" />
                      {t.rcExcused}
                    </span>
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-black text-white">
                      {viewedDateGroups.excused.length}
                    </span>
                  </div>
                  {viewedDateGroups.excused.length === 0 ? (
                    <p className="mt-2 text-xs italic text-blue-700/70 dark:text-blue-400/70">
                      {t.rcNoneInGroup}
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {viewedDateGroups.excused.map((entry) => (
                        <span
                          key={entry.id}
                          className="rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-xs font-bold text-blue-900 dark:border-blue-800 dark:bg-navy-900 dark:text-blue-200"
                        >
                          {entry.student_name}
                          {entry.note && (
                            <span className="ml-1 font-normal opacity-75">
                              — {entry.note}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* PRESENT */}
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/25">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      <UserCheck className="h-4 w-4" />
                      {t.rcPresent}
                    </span>
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-black text-white">
                      {viewedDateGroups.present.length}
                    </span>
                  </div>
                  {viewedDateGroups.present.length === 0 ? (
                    <p className="mt-2 text-xs italic text-emerald-700/70 dark:text-emerald-400/70">
                      {t.rcNoneInGroup}
                    </p>
                  ) : (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {viewedDateGroups.present.map((entry) => (
                        <span
                          key={entry.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-bold text-emerald-900 dark:border-emerald-800 dark:bg-navy-900 dark:text-emerald-200"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                          {entry.student_name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 2: TEACHER NO-SHOW & CANCELLED CLASSES LOG */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-navy-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.incTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.incSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-xl bg-amber-50 px-3 py-1.5 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              {t.incTypeTeacher}: {teacherNoShowCount}
            </span>
            <span className="rounded-xl bg-rose-50 px-3 py-1.5 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {t.incTypeCancelled}: {cancelledCount}
            </span>
          </div>
        </div>

        {/* Record Incident Form */}
        <form
          onSubmit={handleRecordIncident}
          className="mt-5 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-navy-950/60"
        >
          {/* Incident Type Toggle */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setIncidentType("teacher_noshow")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                incidentType === "teacher_noshow"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              <UserX className="h-4 w-4" />
              {t.incTypeTeacher}
            </button>
            <button
              type="button"
              onClick={() => setIncidentType("class_cancelled")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                incidentType === "class_cancelled"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-300"
              }`}
            >
              <Ban className="h-4 w-4" />
              {t.incTypeCancelled}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.incDateLabel}
              </label>
              <input
                type="date"
                required
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.incSubjectLabel}
              </label>
              <select
                value={incidentSubject}
                onChange={(e) => setIncidentSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
              >
                {visibleSubjects.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
                <option value="__custom__">{t.rcCustomSubjectOpt}</option>
              </select>
              {incidentSubject === "__custom__" && (
                <input
                  type="text"
                  required
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder={t.rcCustomSubjectPh}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-900 dark:text-white"
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.incTeacherLabel}
              </label>
              <input
                type="text"
                maxLength={100}
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder={t.rcTeacherPh}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.incPeriodLabel}
              </label>
              <input
                type="text"
                maxLength={60}
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder={t.rcPeriodPh}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.incNotesLabel}
              </label>
              <input
                type="text"
                maxLength={500}
                value={incidentNotes}
                onChange={(e) => setIncidentNotes(e.target.value)}
                placeholder={t.rcNotesPh}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingIncident}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-navy-800 px-5 py-2.5 text-xs font-bold text-white shadow hover:bg-navy-700 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {savingIncident ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {t.incRecordBtn}
            </button>
          </div>
        </form>

        {/* History Filter & List */}
        <div className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {t.incHistoryTitle} ({filteredIncidents.length})
            </h3>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-navy-950">
              {(
                [
                  { id: "all", label: t.incFilterAll },
                  { id: "teacher_noshow", label: t.incTypeTeacher },
                  { id: "class_cancelled", label: t.incTypeCancelled },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setIncidentFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    incidentFilter === tab.id
                      ? "bg-white text-navy-900 shadow-sm dark:bg-blue-600 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredIncidents.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.incEmpty}
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredIncidents.map((inc) => {
                const isTeacher = inc.incident_type === "teacher_noshow";
                return (
                  <div
                    key={inc.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-navy-950/60"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isTeacher
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                          }`}
                        >
                          {isTeacher ? (
                            <UserX className="h-3 w-3" />
                          ) : (
                            <Ban className="h-3 w-3" />
                          )}
                          {isTeacher ? t.incTypeTeacher : t.incTypeCancelled}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-2 py-0.5 text-[11px] font-bold text-white dark:bg-blue-600">
                          <Calendar className="h-3 w-3" />
                          {formatLocalizedDate(inc.incident_date, lang)}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {inc.subject_name}
                        </span>
                        {inc.teacher_name && (
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            • {inc.teacher_name}
                          </span>
                        )}
                        {inc.period_label && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3" />
                            {inc.period_label}
                          </span>
                        )}
                      </div>
                      {inc.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {inc.notes}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={deletingIncidentId === inc.id}
                      onClick={() => handleDeleteIncident(inc)}
                      title={t.rcDeleteDateBtn}
                      className="inline-flex shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
