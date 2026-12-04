"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Award,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  Bot,
  Calendar,
  CalendarDays,
  CalendarX2,
  CheckCircle2,
  Crown,
  FileText,
  GraduationCap,
  Home,
  LogIn,
  LogOut,
  Medal,
  Menu,
  MessageCircle,
  MonitorPlay,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  User,
  UserPlus,
  Vote,
  X,
} from "lucide-react";
import { ElectionState, HubDataset, SessionUser } from "@/types";
import {
  buildActivityFeed,
  calculateMostImproved,
  calculateOverallMVP,
  calculateStudentLeaderboard,
  calculateSubjectChampions,
  filterByWeek,
  formatShortDate,
  formatTimestampRelative,
} from "@/lib/calculations";
import { WEEKLY_PRIZES, getPrizeForPlace } from "@/lib/prizes";
import { ScheduleViewer } from "@/components/ScheduleViewer";
import { LeaderElectionCard } from "@/components/LeaderElectionCard";
import { ClassBirthdaysSection } from "@/components/ClassBirthdaysSection";
import { formatBirthdayCompact } from "@/lib/birthdays";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { useHideOnMobileScroll } from "@/lib/useHideOnMobileScroll";

const SoloRaceChart = dynamic(
  () => import("@/components/TeamRaceChart").then((m) => m.SoloRaceChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[340px] w-full animate-pulse rounded-2xl bg-slate-100/80 dark:bg-navy-800/50" />
    ),
  }
);

interface PublicDashboardClientProps {
  dataset: HubDataset;
  sessionUser?: SessionUser | null;
  electionState: ElectionState;
}

export function PublicDashboardClient({
  dataset,
  sessionUser = null,
  electionState,
}: PublicDashboardClientProps) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const { lang, t } = useLanguage();
  const hideHeaderOnMobile = useHideOnMobileScroll();

  const activeWeek = useMemo(
    () =>
      dataset.weeks.find((w) => w.is_active) ??
      dataset.weeks[dataset.weeks.length - 1],
    [dataset.weeks]
  );

  const [selectedWeekId, setSelectedWeekId] = useState<string>(
    activeWeek?.id ?? "all"
  );
  const [selectedSubjectFilter, setSelectedSubjectFilter] =
    useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const weekPointLogs = useMemo(
    () => filterByWeek(dataset.pointLogs, selectedWeekId),
    [dataset.pointLogs, selectedWeekId]
  );

  const overallLeaderboard = useMemo(
    () =>
      calculateStudentLeaderboard(dataset.students, weekPointLogs, "all"),
    [dataset.students, weekPointLogs]
  );

  const filteredLeaderboard = useMemo(() => {
    const base =
      selectedSubjectFilter === "all"
        ? overallLeaderboard
        : calculateStudentLeaderboard(
            dataset.students,
            weekPointLogs,
            selectedSubjectFilter
          );
    const trimmedQuery = searchQuery.trim().toLowerCase();
    if (!trimmedQuery) return base;
    return base.filter(
      (row) =>
        row.student.name.toLowerCase().includes(trimmedQuery) ||
        (row.student.last_name ?? "").toLowerCase().includes(trimmedQuery) ||
        (row.student.first_name ?? "").toLowerCase().includes(trimmedQuery) ||
        (row.student.birth_date ?? "").includes(trimmedQuery)
    );
  }, [
    overallLeaderboard,
    dataset.students,
    weekPointLogs,
    selectedSubjectFilter,
    searchQuery,
  ]);

  const mvp = useMemo(
    () => calculateOverallMVP(overallLeaderboard),
    [overallLeaderboard]
  );

  const top3Podium = useMemo(
    () => overallLeaderboard.slice(0, 3),
    [overallLeaderboard]
  );

  const subjectChampions = useMemo(
    () =>
      calculateSubjectChampions(
        dataset.subjects,
        dataset.students,
        weekPointLogs
      ),
    [dataset.subjects, dataset.students, weekPointLogs]
  );

  const mostImproved = useMemo(
    () =>
      calculateMostImproved(
        selectedWeekId,
        dataset.weeks,
        dataset.students,
        dataset.pointLogs
      ),
    [selectedWeekId, dataset.weeks, dataset.students, dataset.pointLogs]
  );

  const topActiveStudent = useMemo(() => {
    if (overallLeaderboard.length === 0) return null;
    const sorted = [...overallLeaderboard].sort((a, b) => {
      const aTotalActs = a.activeCount + a.starCount + a.aceCount + a.dutyCount;
      const bTotalActs = b.activeCount + b.starCount + b.aceCount + b.dutyCount;
      if (bTotalActs !== aTotalActs) return bTotalActs - aTotalActs;
      return b.totalPoints - a.totalPoints;
    });
    const best = sorted[0];
    const count =
      best.activeCount + best.starCount + best.aceCount + best.dutyCount;
    return count > 0 ? { row: best, count } : null;
  }, [overallLeaderboard]);

  const activityFeed = useMemo(
    () =>
      buildActivityFeed(
        weekPointLogs,
        dataset.students,
        dataset.subjects,
        24
      ),
    [weekPointLogs, dataset.students, dataset.subjects]
  );

  const selectedWeekObj = useMemo(
    () => dataset.weeks.find((w) => w.id === selectedWeekId) ?? null,
    [dataset.weeks, selectedWeekId]
  );

  const visibleSubjects = useMemo(
    () => dataset.subjects.filter((s) => !s.is_hidden),
    [dataset.subjects]
  );

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-0 dark:bg-navy-950">
      {/* Top School Navigation Header */}
      <header
        className={`sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md transition-transform duration-300 ease-in-out dark:border-slate-800/80 dark:bg-navy-900/95 ${
          hideHeaderOnMobile ? "-translate-y-full md:translate-y-0" : "translate-y-0"
        }`}
      >
        {/* MOBILE COMPACT HEADER (< 768px only) */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-blue-700 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-black tracking-tight text-slate-900 dark:text-white">
                IGS MYP 3 Hub
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {selectedWeekId === "all"
                  ? t.allTimeCumulative
                  : selectedWeekObj?.name ?? t.dashWeeklyView}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <LanguageToggle />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t.navMenu}
              className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-100"
            >
              <Menu className="h-5 w-5" />
              {electionState.openElection && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-navy-900" />
              )}
            </button>
          </div>
        </div>

        {/* DESKTOP & LAPTOP HEADER (>= 768px — 100% unchanged) */}
        <div className="mx-auto hidden max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 md:flex lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-blue-700 text-white shadow-md">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                  {t.siteTitle}
                </h1>
                <span className="hidden rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 sm:inline-flex dark:bg-amber-950/70 dark:text-amber-300">
                  {t.leadersBadge}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.siteSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Active Week Selector */}
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <select
                aria-label="Select week"
                value={selectedWeekId}
                onChange={(e) => setSelectedWeekId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs font-semibold text-slate-800 shadow-sm transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:text-sm dark:border-slate-700 dark:bg-navy-800 dark:text-slate-100"
              >
                {dataset.weeks.map((week) => (
                  <option key={week.id} value={week.id}>
                    {week.name}
                    {week.is_active ? ` ${t.activeSuffix}` : ""}
                  </option>
                ))}
                <option value="all">{t.allTimeCumulative}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh live scores"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-200 dark:hover:bg-navy-800"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin text-blue-600" : ""}`}
              />
            </button>

            <Link
              href="/vote"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-sm transition sm:text-sm ${
                electionState.openElection
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
              }`}
            >
              <Vote className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                {electionState.openElection ? t.navVoteOpen : t.navVote}
              </span>
            </Link>

            <Link
              href="/schedule"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
            >
              <CalendarDays className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>{t.navSchedule}</span>
            </Link>

            <Link
              href="/homework"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 shadow-sm transition hover:bg-indigo-100 sm:text-sm dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950"
            >
              <BookMarked className="h-4 w-4" />
              <span>{t.navHomework}</span>
            </Link>

            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-100 sm:text-sm dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{t.navClassChat}</span>
            </Link>

            <Link
              href="/arni"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
            >
              <Bot className="h-4 w-4" />
              <span>{t.navArni}</span>
            </Link>

            <Link
              href="/rules"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
            >
              <BookOpenCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>{t.navRulesDuty}</span>
            </Link>

            <Link
              href="/absence"
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 shadow-sm transition hover:bg-rose-100 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
            >
              <CalendarX2 className="h-4 w-4" />
              <span>{t.navReportAbsence}</span>
            </Link>

            <Link
              href={`/report?week=${encodeURIComponent(selectedWeekId)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
            >
              <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span>{t.navReport}</span>
            </Link>

            <Link
              href="/tv"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 sm:text-sm"
            >
              <MonitorPlay className="h-4 w-4" />
              <span>{t.navTvMode}</span>
            </Link>

            {sessionUser ? (
              <>
                {sessionUser.role === "admin" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-navy-700 sm:text-sm dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{t.navAdmin}</span>
                  </Link>
                )}
                <Link
                  href="/account"
                  title="Account Settings & Change Password"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
                >
                  <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>@{sessionUser.username}</span>
                  {sessionUser.role_title && (
                    <span className="hidden rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 sm:inline dark:bg-indigo-950 dark:text-indigo-300">
                      {sessionUser.role_title}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log Out"
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{t.navRegister}</span>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-navy-700 sm:text-sm dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{t.navLogIn}</span>
                </Link>
              </>
            )}

            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        {/* Selected Period Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm dark:border-slate-800 dark:bg-navy-900">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Sparkles className="h-3.5 w-3.5" />
              {selectedWeekId === "all"
                ? t.dashAllTimeStandings
                : selectedWeekObj?.name ?? t.dashWeeklyView}
            </span>
            {selectedWeekObj && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {formatShortDate(selectedWeekObj.start_date)} –{" "}
                {formatShortDate(selectedWeekObj.end_date)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong className="text-slate-800 dark:text-slate-200">
                {dataset.students.filter((s) => s.is_active).length}
              </strong>{" "}
              {t.dashSoloCompetitors}
            </span>
            <span>•</span>
            <span>
              <strong className="text-slate-800 dark:text-slate-200">
                {weekPointLogs.length}
              </strong>{" "}
              {t.dashActivityLogs}
            </span>
          </div>
        </div>

        {/* Class Leader Vote (only active when admin opens it) */}
        <LeaderElectionCard initialState={electionState} sessionUser={sessionUser} />

        {/* SECTION 1: LIVE SOLO STANDINGS RACE & TOP 3 PODIUM */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-navy-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {t.dashRaceTitle}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              {t.dashRaceSubtitle}
            </p>
          </div>

          {/* Weekly Chocolate Prizes */}
          <div className="mt-5 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-4 dark:border-amber-800/50 dark:from-amber-950/30 dark:via-orange-950/20 dark:to-amber-950/30">
            <p className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
              {t.dashWeeklyPrizesTitle}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {WEEKLY_PRIZES.map((p) => {
                const localizedLabel =
                  p.place === 1
                    ? t.dashPlace1
                    : p.place === 2
                    ? t.dashPlace2
                    : t.dashPlace3;
                const localizedPrize =
                  p.place === 1
                    ? t.dashPrize1
                    : p.place === 2
                    ? t.dashPrize2
                    : t.dashPrize3;
                return (
                  <div
                    key={p.place}
                    className="flex items-center gap-3 rounded-xl border border-amber-200/80 bg-white/80 px-3.5 py-2.5 dark:border-amber-800/40 dark:bg-navy-900/70"
                  >
                    <span className="text-2xl">{p.emoji}</span>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {localizedLabel}
                      </p>
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        {localizedPrize}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top 3 Solo Podium Cards */}
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {top3Podium.map((item, idx) => {
              const rankColors =
                idx === 0
                  ? "border-amber-300 bg-gradient-to-br from-amber-50/70 via-white to-white dark:border-amber-600/50 dark:from-amber-950/25 dark:via-navy-900 dark:to-navy-900"
                  : idx === 1
                  ? "border-indigo-200 bg-gradient-to-br from-indigo-50/50 via-white to-white dark:border-indigo-700/50 dark:from-indigo-950/25 dark:via-navy-900 dark:to-navy-900"
                  : "border-emerald-200 bg-gradient-to-br from-emerald-50/50 via-white to-white dark:border-emerald-700/50 dark:from-emerald-950/25 dark:via-navy-900 dark:to-navy-900";

              const pillColors =
                idx === 0
                  ? "bg-amber-500 text-white"
                  : idx === 1
                  ? "bg-indigo-600 text-white"
                  : "bg-emerald-600 text-white";

              const prizeText =
                idx === 0
                  ? t.dashPrize1
                  : idx === 1
                  ? t.dashPrize2
                  : t.dashPrize3;

              return (
                <div
                  key={item.student.id}
                  className={`rounded-2xl border p-5 shadow-sm ${rankColors}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black ${pillColors}`}
                    >
                      <Medal className="h-3.5 w-3.5" />#{item.rank}{" "}
                      {idx === 0
                        ? t.dashLeaderTag
                        : idx === 1
                        ? t.dashPlace2
                        : t.dashPlace3}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">
                      {t.dashSoloRank}
                    </span>
                  </div>
                  <p className="mt-3 text-xl font-black text-slate-900 dark:text-white">
                    {item.student.name}
                  </p>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      {item.totalPoints}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t.dashPoints}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    Active ×{item.activeCount} • Star ×{item.starCount} • Ace ×
                    {item.aceCount} • Duty ×{item.dutyCount}
                  </p>
                  {getPrizeForPlace(idx + 1) && (
                    <p className="mt-3 rounded-lg bg-amber-100/80 px-2.5 py-1.5 text-xs font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {t.dashPrizeLabel} {prizeText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Animated Top 8 Solo Students Bar Chart */}
          <div className="mt-6">
            <SoloRaceChart leaderboard={overallLeaderboard} maxBars={8} height={280} />
          </div>
        </section>

        {/* SECTION 2: CLASS SCHEDULE */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-navy-900">
          <ScheduleViewer
            schedules={dataset.schedules}
            sessionUser={sessionUser}
            standalone={false}
          />
        </section>

        {/* SECTION 3: WEEKLY SOLO HONORS & SUBJECT CHAMPIONS */}
        <section className="space-y-5">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {selectedWeekId === "all"
                ? t.dashAllTimeHonors
                : t.dashWeeklyHonors}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* 1. Overall Solo MVP */}
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-sm dark:border-amber-800/50 dark:from-amber-950/30 dark:via-navy-900 dark:to-navy-900">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                  <Crown className="h-3.5 w-3.5" />
                  {t.dashMvpBadge}
                </span>
                <Star className="h-5 w-5 text-amber-500" />
              </div>
              {mvp ? (
                <div className="mt-4">
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {mvp.student.name}
                  </p>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-amber-600 dark:text-amber-400">
                      {mvp.totalPoints}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t.dashMvpSub}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.dashMvpEmptyTitle}
                  </p>
                  <p className="mt-1 text-xs">{t.dashMvpEmptyDesc}</p>
                </div>
              )}
            </div>

            {/* 2. Most Active Participant */}
            <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-white p-5 shadow-sm dark:border-blue-800/50 dark:from-blue-950/30 dark:via-navy-900 dark:to-navy-900">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-900/60 dark:text-blue-300">
                  <Trophy className="h-3.5 w-3.5" />
                  {t.dashMostActiveBadge}
                </span>
                <Medal className="h-5 w-5 text-blue-500" />
              </div>
              {topActiveStudent ? (
                <div className="mt-4">
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {topActiveStudent.row.student.name}
                  </p>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-blue-600 dark:text-blue-400">
                      {topActiveStudent.count}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t.dashMostActiveSub}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.dashMostActiveEmptyTitle}
                  </p>
                  <p className="mt-1 text-xs">{t.dashMostActiveEmptyDesc}</p>
                </div>
              )}
            </div>

            {/* 3. Most Improved Student */}
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5 shadow-sm dark:border-emerald-800/50 dark:from-emerald-950/30 dark:via-navy-900 dark:to-navy-900">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  {t.dashMostImprovedBadge}
                </span>
                <Sparkles className="h-5 w-5 text-emerald-500" />
              </div>

              {!mostImproved.hasPreviousWeek ? (
                <div className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.dashBaselineTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {t.dashBaselineDesc}
                  </p>
                </div>
              ) : mostImproved.student ? (
                <div className="mt-4">
                  <p className="text-2xl font-black text-slate-900 dark:text-white">
                    {mostImproved.student.name}
                  </p>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                      +{mostImproved.delta} {t.dashPts}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ({mostImproved.previousPoints} → {mostImproved.currentPoints} vs{" "}
                      {mostImproved.previousWeekName})
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-5 text-sm text-slate-500 dark:text-slate-400">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.dashComparingVs} {mostImproved.previousWeekName}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {t.dashComparingDesc}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Subject Champions Grid */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <BookOpen className="h-4 w-4" />
              {t.dashSubjectChampsTitle}
            </h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {subjectChampions.map((champ) => (
                <div
                  key={champ.subject.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-navy-900 dark:hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-navy-800 dark:text-slate-300">
                        {champ.subject.award_title}
                      </span>
                      {champ.points > 0 && (
                        <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400">
                          {champ.points} {t.dashPts}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {champ.subject.name}
                    </p>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {champ.student ? (
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {champ.student.name}
                          </p>
                          {champ.tiedCount > 1 && (
                            <p className="text-[11px] text-slate-500">
                              +{champ.tiedCount - 1} {t.dashTied}
                            </p>
                          )}
                        </div>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                      </div>
                    ) : (
                      <p className="text-xs italic text-slate-400 dark:text-slate-500">
                        {t.dashNoPointsYet}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: FULL SOLO LEADERBOARD + RECENT ACTIVITY FEED */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Solo Leaderboard Table */}
          <section className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t.dashLeaderboardTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.dashLeaderboardSub}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                  {filteredLeaderboard.length} {t.dashStudentsCount}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.dashSearchStudent}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-slate-100"
                  />
                </div>

                <div className="relative">
                  <BookOpen className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <select
                    aria-label="Filter by subject"
                    value={selectedSubjectFilter}
                    onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-slate-100"
                  >
                    <option value="all">{t.dashAllSubjects}</option>
                    {visibleSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                    <th className="py-3 pr-3">{t.dashColRank}</th>
                    <th className="py-3 px-3">{t.dashColStudent}</th>
                    <th className="py-3 px-3">{t.dashColBreakdown}</th>
                    <th className="py-3 pl-3 text-right">{t.dashColPoints}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredLeaderboard.map((row) => {
                    const medalColor =
                      row.rank === 1 && row.totalPoints > 0
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                        : row.rank === 2 && row.totalPoints > 0
                        ? "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200"
                        : row.rank === 3 && row.totalPoints > 0
                        ? "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300"
                        : "bg-slate-100 text-slate-600 dark:bg-navy-800 dark:text-slate-400";

                    return (
                      <tr
                        key={row.student.id}
                        className="transition hover:bg-slate-50/80 dark:hover:bg-navy-800/40"
                      >
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold ${medalColor}`}
                          >
                            #{row.rank}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.student.name}
                          </div>
                          {row.student.birth_date && (
                            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              🎂 {formatBirthdayCompact(row.student.birth_date, lang)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                            {row.activeCount > 0 && (
                              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                                Active ×{row.activeCount}
                              </span>
                            )}
                            {row.starCount > 0 && (
                              <span className="rounded bg-violet-50 px-1.5 py-0.5 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                                Star ×{row.starCount}
                              </span>
                            )}
                            {row.aceCount > 0 && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                                Ace ×{row.aceCount}
                              </span>
                            )}
                            {row.dutyCount > 0 && (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Duty ×{row.dutyCount}
                              </span>
                            )}
                            {row.fairPlayCount > 0 && (
                              <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                Fair-Play ×{row.fairPlayCount}
                              </span>
                            )}
                            {row.activeCount === 0 &&
                              row.starCount === 0 &&
                              row.aceCount === 0 &&
                              row.dutyCount === 0 &&
                              row.fairPlayCount === 0 && (
                                <span className="text-slate-400 dark:text-slate-500">
                                  —
                                </span>
                              )}
                          </div>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <span className="text-base font-black text-slate-900 dark:text-white">
                            {row.totalPoints}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredLeaderboard.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-8 text-center text-sm text-slate-400"
                      >
                        {t.dashNoStudentsMatch}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recent Activity Feed */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-navy-900">
            <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.dashActivityTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.dashActivitySub}
              </p>
            </div>

            <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
              {activityFeed.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center dark:border-slate-800">
                  <Sparkles className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                    {t.dashActivityEmptyTitle}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {t.dashActivityEmptyDesc}
                  </p>
                </div>
              ) : (
                activityFeed.map((item) => {
                  const isNegative = item.points < 0;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 transition dark:border-slate-800 dark:bg-navy-950/60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {item.studentName}
                          </span>
                          <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <span className="font-semibold">{item.category}</span> •{" "}
                            {item.subjectName}
                          </p>
                          {item.reason && (
                            <p className="mt-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] italic text-slate-600 dark:bg-navy-900 dark:text-slate-400">
                              {t.dashReasonLabel} &ldquo;{item.reason}&rdquo;
                            </p>
                          )}
                        </div>

                        <span
                          className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-black ${
                            isNegative
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          }`}
                        >
                          {item.points > 0 ? `+${item.points}` : item.points}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          {lang === "ru" ? "Дата:" : "Date:"}{" "}
                          {formatShortDate(item.date, lang)}
                        </span>
                        <span suppressHydrationWarning>
                          {formatTimestampRelative(item.createdAt, lang)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* SECTION 5: MYP 3 CLASS ROSTER & BIRTHDAYS */}
        <ClassBirthdaysSection students={dataset.students} />
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-300">
          International GoldStars School • IB MYP 3 Solo Activity Hub
        </p>
        <p className="mt-1">
          Maintained by Class Leaders Yahyo &amp; Fazliya
        </p>
      </footer>

      {/* MOBILE SLIDE-OVER NAVIGATION DRAWER (< 768px only) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <div className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col overflow-y-auto bg-white shadow-2xl dark:bg-navy-900">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-blue-700 text-white">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    IGS MYP 3 Hub
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t.leadersBadge}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 p-4">
              {/* Account Card */}
              {sessionUser ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-navy-950">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href="/account"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-w-0 items-center gap-2.5"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                          @{sessionUser.username}
                        </p>
                        <p className="truncate text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                          {sessionUser.role_title ||
                            (sessionUser.role === "admin" ? "Admin" : "Student")}
                        </p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void handleLogout();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t.navLogout}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy-800 px-3 py-2.5 text-xs font-bold text-white shadow-sm dark:bg-blue-600"
                  >
                    <LogIn className="h-4 w-4" />
                    {t.navLogIn}
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
                  >
                    <UserPlus className="h-4 w-4" />
                    {t.navRegister}
                  </Link>
                </div>
              )}

              {/* Week Selector & Refresh */}
              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {t.navWeekFilter}
                </p>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Calendar className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <select
                      aria-label="Select week mobile"
                      value={selectedWeekId}
                      onChange={(e) => setSelectedWeekId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-100"
                    >
                      {dataset.weeks.map((week) => (
                        <option key={week.id} value={week.id}>
                          {week.name}
                          {week.is_active ? ` ${t.activeSuffix}` : ""}
                        </option>
                      ))}
                      <option value="all">{t.allTimeCumulative}</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    title="Refresh live scores"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-700 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${isRefreshing ? "animate-spin text-blue-600" : ""}`}
                    />
                  </button>
                </div>
              </div>

              {/* All Features Grid */}
              <div>
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {t.navQuickActions}
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/homework"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-3 py-3 text-xs font-bold text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200"
                  >
                    <BookMarked className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.navHomework}</span>
                  </Link>

                  <Link
                    href="/chat"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3 py-3 text-xs font-bold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.navClassChat}</span>
                  </Link>

                  <Link
                    href="/arni"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-3 text-xs font-bold text-white shadow-sm"
                  >
                    <Bot className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.navArni}</span>
                  </Link>

                  <Link
                    href="/schedule"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200"
                  >
                    <CalendarDays className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="truncate">{t.navSchedule}</span>
                  </Link>

                  <Link
                    href="/rules"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200"
                  >
                    <BookOpenCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="truncate">{t.navRulesDuty}</span>
                  </Link>

                  <Link
                    href="/vote"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 rounded-2xl border px-3 py-3 text-xs font-bold ${
                      electionState.openElection
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200"
                    }`}
                  >
                    <Vote className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span className="truncate">
                      {electionState.openElection ? t.navVoteOpen : t.navVote}
                    </span>
                  </Link>

                  <Link
                    href="/absence"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/80 px-3 py-3 text-xs font-bold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    <CalendarX2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.navReportAbsence}</span>
                  </Link>

                  <Link
                    href={`/report?week=${encodeURIComponent(selectedWeekId)}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-slate-700 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                    <span className="truncate">{t.navReport}</span>
                  </Link>

                  <Link
                    href="/tv"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl bg-indigo-600 px-3 py-3 text-xs font-bold text-white shadow-sm"
                  >
                    <MonitorPlay className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t.navTvMode}</span>
                  </Link>

                  {sessionUser?.role === "admin" && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-2xl bg-navy-800 px-3 py-3 text-xs font-bold text-white shadow-sm dark:bg-blue-600"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span className="truncate">{t.navAdmin}</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR (< 768px only) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-navy-900/95"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          <Link
            href="/"
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-extrabold text-blue-700 dark:text-blue-400"
          >
            <Home className="h-5 w-5" />
            <span>{t.navHubShort}</span>
          </Link>

          <Link
            href="/homework"
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold text-slate-600 hover:text-indigo-700 dark:text-slate-300"
          >
            <BookMarked className="h-5 w-5" />
            <span>{t.navHwShort}</span>
          </Link>

          <Link
            href="/chat"
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold text-slate-600 hover:text-emerald-700 dark:text-slate-300"
          >
            <MessageCircle className="h-5 w-5" />
            <span>{t.navChatShort}</span>
          </Link>

          <Link
            href="/arni"
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-1.5 text-[10px] font-extrabold text-white shadow-sm"
          >
            <Bot className="h-5 w-5" />
            <span>{t.navArniShort}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300"
          >
            <Menu className="h-5 w-5" />
            <span>{t.navMore}</span>
            {electionState.openElection && (
              <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>
        </div>
      </nav>
    </div>
  );
}
