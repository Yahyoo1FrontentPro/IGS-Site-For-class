"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bot,
  Loader2,
  LogIn,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { ClassChatMessage, SessionUser } from "@/types";
import { formatTimestampRelative } from "@/lib/calculations";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { useHideOnMobileScroll } from "@/lib/useHideOnMobileScroll";

interface ClassChatClientProps {
  initialMessages: ClassChatMessage[];
  sessionUser: SessionUser | null;
}

const QUICK_EMOJIS = ["👋", "🔥", "😂", "📚", "🍫", "💯", "👏", "❤️"];

export function ClassChatClient({
  initialMessages,
  sessionUser,
}: ClassChatClientProps) {
  const { lang, t } = useLanguage();
  const hideHeaderOnMobile = useHideOnMobileScroll();

  const [messages, setMessages] = useState<ClassChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(initialMessages.length);
  const abortRef = useRef<AbortController | null>(null);

  const fetchLatest = useCallback(async (manual = false) => {
    if (!manual && typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }
    if (manual) setSyncing(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;
      const data = (await res.json()) as { messages?: ClassChatMessage[] };
      if (Array.isArray(data.messages)) {
        const incoming = data.messages;
        setMessages((prev) => {
          if (
            prev.length === incoming.length &&
            prev[0]?.id === incoming[0]?.id &&
            prev[prev.length - 1]?.id === incoming[incoming.length - 1]?.id &&
            prev[prev.length - 1]?.created_at ===
              incoming[incoming.length - 1]?.created_at
          ) {
            return prev;
          }
          return incoming;
        });
      }
    } catch {
      // Ignore transient polling failures or aborted requests
    } finally {
      if (manual) setSyncing(false);
    }
  }, []);

  // Poll every 4 seconds when tab is visible, and refresh immediately when returning to tab
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLatest(false);
      }
    }, 4000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchLatest(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      abortRef.current?.abort();
    };
  }, [fetchLatest]);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  // Initial scroll to bottom on first render
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending || !sessionUser) return;

    setSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, lang }),
      });

      const data = (await res.json()) as {
        message?: ClassChatMessage;
        arniReply?: ClassChatMessage | null;
        error?: string;
      };

      if (!res.ok || !data.message) {
        setErrorMsg(data.error ?? t.chatSendError);
        return;
      }

      setInput("");
      setMessages((prev) => {
        const byId = new Map<string, ClassChatMessage>();
        for (const m of prev) byId.set(m.id, m);
        byId.set(data.message!.id, data.message!);
        if (data.arniReply) byId.set(data.arniReply.id, data.arniReply);
        return Array.from(byId.values()).sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      });
    } catch {
      setErrorMsg(t.chatSendError);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msg: ClassChatMessage) => {
    if (!window.confirm(t.chatDeleteConfirm)) return;
    try {
      const res = await fetch(
        `/api/chat?id=${encodeURIComponent(msg.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      }
    } catch {
      // Ignore
    }
  };

  const insertArniTag = () => {
    setInput((prev) =>
      prev.toLowerCase().includes("@arni") ? prev : `@Arni ${prev}`
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-navy-950">
      {/* Header */}
      <header
        className={`sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md transition-transform duration-300 ease-in-out dark:border-slate-800/80 dark:bg-navy-900/95 ${
          hideHeaderOnMobile ? "-translate-y-full md:translate-y-0" : "translate-y-0"
        }`}
      >
        {/* MOBILE COMPACT HEADER (< 768px only) */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 md:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/"
              aria-label={t.navBackToHub}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm font-black text-slate-900 dark:text-white">
                  {t.chatTitle}
                </h1>
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void fetchLatest(true)}
              disabled={syncing}
              aria-label="Refresh messages"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-4 w-4 ${syncing ? "animate-spin text-emerald-600" : ""}`}
              />
            </button>
            <Link
              href="/arni"
              aria-label={t.navArni}
              className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 p-2 text-white shadow-sm"
            >
              <Bot className="h-4 w-4" />
            </Link>
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        {/* DESKTOP & LAPTOP HEADER (>= 768px — 100% unchanged) */}
        <div className="mx-auto hidden max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 md:flex">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.navBackToHub}
            </Link>

            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-black text-slate-900 sm:text-base dark:text-white">
                    {t.chatTitle}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    Live
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.chatSubtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchLatest(true)}
              disabled={syncing}
              title="Refresh messages"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
            >
              <RefreshCw
                className={`h-4 w-4 ${syncing ? "animate-spin text-emerald-600" : ""}`}
              />
            </button>

            <Link
              href="/arni"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
            >
              <Bot className="h-3.5 w-3.5" />
              {t.navArni}
            </Link>

            {sessionUser ? (
              <Link
                href="/account"
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 sm:inline-flex dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
              >
                <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                @{sessionUser.username}
              </Link>
            ) : (
              <Link
                href="/login?next=/chat"
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-3 py-2 text-xs font-semibold text-white dark:bg-blue-600"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t.navLogIn}
              </Link>
            )}

            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Chat Room Body */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-5 sm:px-6">
        {/* Tip Banner */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
            <span>{t.chatArniTip}</span>
          </div>
          {sessionUser && (
            <button
              type="button"
              onClick={insertArniTag}
              className="rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-violet-500"
            >
              @Arni
            </button>
          )}
        </div>

        {/* Messages Stream */}
        <div className="flex-1 space-y-3 pb-6">
          {messages.length === 0 ? (
            <div className="mx-auto my-10 max-w-md rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-800 dark:bg-navy-900">
              <MessageCircle className="mx-auto h-10 w-10 text-emerald-500" />
              <h2 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">
                {t.chatEmptyTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t.chatEmptyDesc}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine =
                sessionUser !== null &&
                (msg.user_id === sessionUser.id ||
                  msg.username.toLowerCase() ===
                    sessionUser.username.toLowerCase());
              const isAi = msg.user_role === "ai";
              const isAdminMsg = msg.user_role === "admin";
              const canDelete =
                sessionUser !== null &&
                (sessionUser.role === "admin" || isMine);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`group relative max-w-[88%] rounded-3xl px-4 py-3 shadow-sm sm:max-w-[72%] ${
                      isAi
                        ? "rounded-tl-md border border-violet-200 bg-gradient-to-br from-violet-50 to-indigo-50 text-slate-900 dark:border-violet-800/60 dark:from-violet-950/50 dark:to-indigo-950/50 dark:text-slate-100"
                        : isMine
                        ? "rounded-tr-md bg-gradient-to-br from-navy-800 to-blue-700 text-white dark:from-blue-600 dark:to-indigo-600"
                        : "rounded-tl-md border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-100"
                    }`}
                  >
                    {/* Sender meta */}
                    <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {isAi && (
                        <Bot className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                      )}
                      {isAdminMsg && !isMine && (
                        <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      <span
                        className={`font-extrabold ${
                          isMine
                            ? "text-blue-100"
                            : isAi
                            ? "text-violet-700 dark:text-violet-300"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {isAi ? "Arni AI" : `@${msg.username}`}
                      </span>

                      {isAdminMsg && (
                        <span
                          className={`rounded-full px-2 py-0.2 text-[9px] font-black uppercase ${
                            isMine
                              ? "bg-white/20 text-white"
                              : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {msg.role_title || "Admin"}
                        </span>
                      )}

                      {!isAdminMsg && !isAi && msg.role_title && (
                        <span
                          className={`rounded-full px-2 py-0.2 text-[9px] font-bold ${
                            isMine
                              ? "bg-white/20 text-white"
                              : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                          }`}
                        >
                          {msg.role_title}
                        </span>
                      )}

                      {isAi && (
                        <span className="rounded-full bg-violet-600 px-2 py-0.2 text-[9px] font-black uppercase text-white">
                          AI
                        </span>
                      )}

                      <span
                        suppressHydrationWarning
                        className={`ml-1 text-[10px] ${
                          isMine ? "text-blue-200/80" : "text-slate-400"
                        }`}
                      >
                        {formatTimestampRelative(msg.created_at, lang)}
                      </span>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(msg)}
                          title="Delete message"
                          className={`ml-1 rounded p-0.5 opacity-60 transition hover:opacity-100 ${
                            isMine
                              ? "text-rose-200 hover:bg-white/15"
                              : "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"
                          }`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                      {msg.message}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Error Box */}
        {errorMsg && (
          <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Composer or Login Prompt */}
        {sessionUser ? (
          <div className="sticky bottom-3 mt-auto space-y-2">
            {/* Quick Emoji Row */}
            <div className="flex flex-wrap items-center gap-1.5 px-1">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setInput((prev) => `${prev}${em}`)}
                  className="rounded-xl border border-slate-200 bg-white/90 px-2 py-1 text-sm shadow-sm transition hover:scale-110 dark:border-slate-700 dark:bg-navy-900"
                >
                  {em}
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-end gap-2 rounded-3xl border border-slate-200 bg-white/95 p-2.5 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-navy-900/95"
            >
              <textarea
                rows={1}
                maxLength={1000}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend(e);
                  }
                }}
                placeholder={t.chatPlaceholder}
                className="max-h-32 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                type="submit"
                disabled={sending || input.trim().length === 0}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow transition hover:opacity-95 disabled:opacity-40"
                aria-label="Send class message"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        ) : (
          <div className="sticky bottom-3 mt-auto flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white/95 px-5 py-4 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-navy-900/95">
            <p className="text-xs font-semibold text-slate-700 sm:text-sm dark:text-slate-200">
              {t.chatLoginPrompt}
            </p>
            <Link
              href="/login?next=/chat"
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-xs font-bold text-white hover:bg-navy-700 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <LogIn className="h-4 w-4" />
              {t.navLogIn}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
