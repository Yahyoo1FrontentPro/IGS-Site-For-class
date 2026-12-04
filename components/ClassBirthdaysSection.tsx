"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Cake, Calendar, PartyPopper, Search, Sparkles, Users } from "lucide-react";
import { Student } from "@/types";
import {
  computeUpcomingBirthdays,
  formatBirthdayFull,
  getStudentNameParts,
  parseBirthDate,
  UpcomingBirthdayInfo,
} from "@/lib/birthdays";
import { useLanguage } from "@/components/LanguageProvider";

interface ClassBirthdaysSectionProps {
  students: Student[];
}

type SortMode = "alphabetical" | "upcoming" | "birthdate";

export function ClassBirthdaysSection({ students }: ClassBirthdaysSectionProps) {
  const { lang, t } = useLanguage();
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [sortMode, setSortMode] = useState<SortMode>("alphabetical");
  const [todayDate, setTodayDate] = useState<Date | null>(null);

  useEffect(() => {
    setTodayDate(new Date());
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const s of students) {
      const parsed = parseBirthDate(s.birth_date);
      if (parsed) years.add(String(parsed.year));
    }
    return Array.from(years).sort();
  }, [students]);

  const upcomingList = useMemo<UpcomingBirthdayInfo[]>(() => {
    if (!todayDate) return [];
    return computeUpcomingBirthdays(students, todayDate);
  }, [students, todayDate]);

  const upcomingById = useMemo(() => {
    const map = new Map<string, UpcomingBirthdayInfo>();
    for (const item of upcomingList) {
      map.set(item.student.id, item);
    }
    return map;
  }, [upcomingList]);

  const todaysBirthdays = useMemo(
    () => upcomingList.filter((u) => u.isToday),
    [upcomingList]
  );

  const nextThreeUpcoming = useMemo(
    () => upcomingList.slice(0, 3),
    [upcomingList]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      const parsed = parseBirthDate(s.birth_date);
      if (yearFilter !== "all" && String(parsed?.year ?? "") !== yearFilter) {
        return false;
      }
      if (!q) return true;
      const parts = getStudentNameParts(s);
      const formattedEn = formatBirthdayFull(s.birth_date, "en").toLowerCase();
      const formattedRu = formatBirthdayFull(s.birth_date, "ru").toLowerCase();
      return (
        parts.fullName.toLowerCase().includes(q) ||
        parts.lastName.toLowerCase().includes(q) ||
        parts.firstName.toLowerCase().includes(q) ||
        (s.birth_date ?? "").includes(q) ||
        formattedEn.includes(q) ||
        formattedRu.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === "upcoming" && upcomingById.size > 0) {
        const aDays = upcomingById.get(a.id)?.daysUntil ?? 9999;
        const bDays = upcomingById.get(b.id)?.daysUntil ?? 9999;
        if (aDays !== bDays) return aDays - bDays;
      } else if (sortMode === "birthdate") {
        const aDate = a.birth_date ?? "9999-99-99";
        const bDate = b.birth_date ?? "9999-99-99";
        if (aDate !== bDate) return aDate.localeCompare(bDate);
      }
      const aParts = getStudentNameParts(a);
      const bParts = getStudentNameParts(b);
      return (
        aParts.lastName.localeCompare(bParts.lastName) ||
        aParts.firstName.localeCompare(bParts.firstName)
      );
    });
  }, [students, search, yearFilter, sortMode, upcomingById]);

  return (
    <section
      id="class-birthdays"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-navy-900"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-amber-500 text-white shadow-md">
            <Cake className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                {t.bdayTitle}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2.5 py-0.5 text-[11px] font-bold text-pink-700 dark:bg-pink-950/60 dark:text-pink-300">
                <Users className="h-3 w-3" />
                {students.length} {t.dashStudentsCount}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.bdaySubtitle}
            </p>
          </div>
        </div>

        {/* Sort Pills */}
        <div className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs dark:border-slate-700 dark:bg-navy-950">
          {(
            [
              { id: "alphabetical", label: t.bdaySortAlpha },
              { id: "upcoming", label: t.bdaySortUpcoming },
              { id: "birthdate", label: t.bdaySortDate },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortMode(opt.id)}
              className={`rounded-lg px-2.5 py-1.5 font-bold transition ${
                sortMode === opt.id
                  ? "bg-white text-slate-900 shadow-sm dark:bg-blue-600 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Happy Birthday Today Banner */}
      {todaysBirthdays.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-pink-50 to-rose-50 px-4 py-3.5 shadow-sm dark:border-amber-700/60 dark:from-amber-950/50 dark:via-pink-950/40 dark:to-rose-950/40">
          <PartyPopper className="h-6 w-6 shrink-0 text-pink-600 dark:text-pink-400" />
          <div className="text-sm font-extrabold text-slate-900 dark:text-white">
            {t.bdayHappyToday}{" "}
            {todaysBirthdays.map((u) => u.student.name).join(" & ")}! 🎉
          </div>
        </div>
      )}

      {/* Next Upcoming Birthdays Highlight */}
      {nextThreeUpcoming.length > 0 && (
        <div className="mt-5">
          <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {t.bdayUpcomingTitle}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {nextThreeUpcoming.map((item) => {
              const parts = getStudentNameParts(item.student);
              return (
                <div
                  key={item.student.id}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                    item.isToday
                      ? "border-pink-400 bg-pink-50/70 dark:border-pink-600/60 dark:bg-pink-950/30"
                      : "border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-navy-950/60"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                      {parts.lastName} {parts.firstName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <Calendar className="h-3 w-3 shrink-0 text-pink-500" />
                      {formatBirthdayFull(item.student.birth_date, lang)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        item.isToday
                          ? "bg-pink-600 text-white"
                          : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
                      }`}
                    >
                      {item.isToday
                        ? t.bdayTodayBadge
                        : `${t.bdayInDaysPrefix} ${item.daysUntil} ${t.bdayDaysShort}`}
                    </span>
                    <p className="mt-1 text-[10px] font-semibold text-slate-400">
                      {t.bdayTurns} {item.turningAge}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search + Birth Year Filters */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.bdaySearchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-pink-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-slate-100"
          />
        </div>

        {availableYears.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setYearFilter("all")}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                yearFilter === "all"
                  ? "bg-navy-800 text-white dark:bg-blue-600"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300"
              }`}
            >
              {t.bdayAllYears}
            </button>
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setYearFilter(yr)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  yearFilter === yr
                    ? "bg-pink-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300"
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Full Roster Table: Last Name, First Name, Birthday Date & Year */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
              <th className="py-3 pr-2">#</th>
              <th className="py-3 px-3">{t.bdayColLastName}</th>
              <th className="py-3 px-3">{t.bdayColFirstName}</th>
              <th className="py-3 px-3">{t.bdayColBirthday}</th>
              <th className="py-3 px-3 text-center">{t.bdayColYear}</th>
              <th className="py-3 pl-3 text-right">{t.bdayColCountdown}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {filteredStudents.map((student, idx) => {
              const parts = getStudentNameParts(student);
              const parsed = parseBirthDate(student.birth_date);
              const upcoming = upcomingById.get(student.id);
              return (
                <tr
                  key={student.id}
                  className="transition hover:bg-slate-50/80 dark:hover:bg-navy-800/40"
                >
                  <td className="py-2.5 pr-2 text-xs font-bold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-extrabold text-slate-900 dark:text-white">
                    {parts.lastName || "—"}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-200">
                    {parts.firstName}
                  </td>
                  <td className="py-2.5 px-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {student.birth_date ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true">🎂</span>
                        {formatBirthdayFull(student.birth_date, lang)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    {parsed ? (
                      <span className="inline-flex rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-extrabold text-slate-700 dark:bg-navy-800 dark:text-slate-200">
                        {parsed.year}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-xs">
                    {upcoming ? (
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-bold ${
                          upcoming.isToday
                            ? "bg-pink-600 text-white"
                            : upcoming.daysUntil <= 30
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                            : "bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-300"
                        }`}
                      >
                        {upcoming.isToday
                          ? t.bdayTodayBadge
                          : `${t.bdayInDaysPrefix} ${upcoming.daysUntil} ${t.bdayDaysShort}`}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}

            {filteredStudents.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  {t.dashNoStudentsMatch}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
