"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Brain,
  FileEdit,
  HelpCircle,
  Loader2,
  LogIn,
  MessageCircle,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { SessionUser } from "@/types";
import { ArniSkillMode } from "@/lib/arni";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { useHideOnMobileScroll } from "@/lib/useHideOnMobileScroll";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  model?: string;
}

interface ArniChatClientProps {
  sessionUser: SessionUser | null;
}

const STORAGE_KEY = "igs-myp3-arni-chat-v1";

function renderInline(line: string) {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={idx} className="font-extrabold">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[0.88em] dark:bg-white/15"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{tok}</React.Fragment>;
  });
}

function renderFormattedText(text: string) {
  // Handle fenced code blocks ```...``` and markdown-lite lines
  const blocks = text.split(/(```[\s\S]*?```)/g);
  return blocks.map((block, bIdx) => {
    if (block.startsWith("```") && block.endsWith("```")) {
      const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
      return (
        <pre
          key={bIdx}
          className="my-2 overflow-x-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-slate-100 dark:bg-black/60"
        >
          <code>{inner}</code>
        </pre>
      );
    }

    const lines = block.split("\n");
    return (
      <React.Fragment key={bIdx}>
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith("### ")) {
            return (
              <p key={lIdx} className="mt-2 font-black text-indigo-700 dark:text-indigo-300">
                {renderInline(trimmed.slice(4))}
              </p>
            );
          }
          if (trimmed.startsWith("## ")) {
            return (
              <p key={lIdx} className="mt-2 text-base font-black">
                {renderInline(trimmed.slice(3))}
              </p>
            );
          }
          if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
            return (
              <div key={lIdx} className="flex items-start gap-2 pl-1">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                <span>{renderInline(trimmed.slice(2))}</span>
              </div>
            );
          }
          return (
            <React.Fragment key={lIdx}>
              {renderInline(line)}
              {lIdx < lines.length - 1 && <br />}
            </React.Fragment>
          );
        })}
      </React.Fragment>
    );
  });
}

export function ArniChatClient({ sessionUser }: ArniChatClientProps) {
  const { lang, t } = useLanguage();
  const hideHeaderOnMobile = useHideOnMobileScroll();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [skillMode, setSkillMode] = useState<ArniSkillMode>("general");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const skillOptions: {
    id: ArniSkillMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "general", label: t.arniModeGeneral, icon: Sparkles },
    { id: "homework", label: t.arniModeHomework, icon: BookOpen },
    { id: "quiz", label: t.arniModeQuiz, icon: Brain },
    { id: "explain", label: t.arniModeExplain, icon: HelpCircle },
    { id: "writing", label: t.arniModeWriting, icon: FileEdit },
  ];

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setMessages(parsed as ChatMessage[]);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-40))
      );
    } catch {
      // Ignore storage errors
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (textToSend: string, overrideMode?: ArniSkillMode) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const activeMode = overrideMode ?? skillMode;
    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/arni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          mode: activeMode,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.reply) {
        setErrorMsg(data.error ?? t.arniErrorGeneric);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply!,
          model: data.model,
        },
      ]);
    } catch {
      setErrorMsg(t.arniErrorGeneric);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleClearChat = () => {
    setMessages([]);
    setErrorMsg(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-navy-950">
      {/* Header */}
      <header
        className={`sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md transition-transform duration-300 ease-in-out dark:border-slate-800/80 dark:bg-navy-900/95 ${
          hideHeaderOnMobile ? "-translate-y-full md:translate-y-0" : "translate-y-0"
        }`}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.navBackToHub}
            </Link>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 text-white shadow-md">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-black text-slate-900 sm:text-base dark:text-white">
                    {t.arniTitle}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.arniSubtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {t.navClassChat}
            </Link>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.arniNewChat}
              </button>
            )}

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
                href="/login"
                className="hidden items-center gap-1.5 rounded-xl bg-navy-800 px-3 py-2 text-xs font-semibold text-white sm:inline-flex dark:bg-blue-600"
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

      {/* Main Chat Canvas */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-5 sm:px-6">
        {/* Skill Mode Selector Pills */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {skillOptions.map((opt) => {
            const Icon = opt.icon;
            const active = skillMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSkillMode(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-navy-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-4 pb-6">
          {messages.length === 0 ? (
            <section className="mx-auto mt-2 max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-navy-900">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 text-white shadow-lg">
                <Sparkles className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-2xl font-black text-slate-900 dark:text-white">
                {t.arniWelcomeTitle}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t.arniWelcomeDesc}
              </p>

              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {t.arniSuggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200 dark:hover:bg-indigo-950"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            messages.map((m) => {
              const isUser = m.role === "user";
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-3 ${
                    isUser ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isUser && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-sm">
                      <Bot className="h-5 w-5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[86%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm sm:max-w-[78%] ${
                      isUser
                        ? "rounded-tr-md bg-gradient-to-br from-navy-800 to-blue-700 text-white dark:from-blue-600 dark:to-indigo-600"
                        : "rounded-tl-md border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-100"
                    }`}
                  >
                    {!isUser && (
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <p className="text-[11px] font-black uppercase tracking-wider text-violet-600 dark:text-violet-400">
                          Arni AI
                        </p>
                      </div>
                    )}
                    <div className="break-words">{renderFormattedText(m.text)}</div>
                  </div>

                  {isUser && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-200 text-slate-700 dark:bg-navy-800 dark:text-slate-200">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-sm">
                <Bot className="h-5 w-5" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-3xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-500 shadow-sm dark:border-slate-800 dark:bg-navy-900 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                {t.arniThinking}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Sticky Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="sticky bottom-3 mt-auto flex items-end gap-2 rounded-3xl border border-slate-200 bg-white/95 p-2.5 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-navy-900/95"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            placeholder={t.arniPlaceholder}
            className="max-h-36 flex-1 resize-none bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length === 0}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow transition hover:opacity-95 disabled:opacity-40"
            aria-label="Send message"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </form>
      </main>
    </div>
  );
}
