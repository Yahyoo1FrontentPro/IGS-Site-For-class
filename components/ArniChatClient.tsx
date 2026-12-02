"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Bot,
  Brain,
  Check,
  Copy,
  Edit3,
  FileEdit,
  HelpCircle,
  ImagePlus,
  Loader2,
  LogIn,
  Menu,
  MessageCircle,
  MessageSquarePlus,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { SessionUser } from "@/types";
import { ArniSkillMode } from "@/lib/arni";
import { cleanLatexToReadableMath } from "@/lib/format-arni";
import {
  compressImageFileToDataUrl,
  extractImagesFromClipboard,
} from "@/lib/image-compress";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  images?: string[];
  createdAt: string;
}

type TopicCategoryKey =
  | "general"
  | "science"
  | "math"
  | "english"
  | "design"
  | "ins"
  | "languages"
  | "life";

interface ArniChatThread {
  id: string;
  title: string;
  isAutoTitled: boolean;
  category: TopicCategoryKey;
  mode: ArniSkillMode;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

interface ArniChatClientProps {
  sessionUser: SessionUser | null;
}

const TOPIC_CATEGORIES: {
  key: TopicCategoryKey;
  emoji: string;
  labelEn: string;
  labelRu: string;
  badgeCls: string;
}[] = [
  {
    key: "general",
    emoji: "✨",
    labelEn: "General",
    labelRu: "Общее",
    badgeCls:
      "bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300",
  },
  {
    key: "science",
    emoji: "🧬",
    labelEn: "Science",
    labelRu: "Science",
    badgeCls:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
  {
    key: "math",
    emoji: "📐",
    labelEn: "Mathematics",
    labelRu: "Математика",
    badgeCls:
      "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
  },
  {
    key: "english",
    emoji: "📖",
    labelEn: "English",
    labelRu: "Английский",
    badgeCls:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
  },
  {
    key: "design",
    emoji: "💻",
    labelEn: "Design & IT",
    labelRu: "Дизайн и IT",
    badgeCls:
      "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300",
  },
  {
    key: "ins",
    emoji: "🌍",
    labelEn: "I&S",
    labelRu: "История / I&S",
    badgeCls:
      "bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300",
  },
  {
    key: "languages",
    emoji: "🗣️",
    labelEn: "Languages",
    labelRu: "Языки",
    badgeCls:
      "bg-pink-100 text-pink-700 dark:bg-pink-950/70 dark:text-pink-300",
  },
  {
    key: "life",
    emoji: "💬",
    labelEn: "Student Life",
    labelRu: "Школьная жизнь",
    badgeCls:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300",
  },
];

function getCategoryMeta(key: TopicCategoryKey) {
  return (
    TOPIC_CATEGORIES.find((c) => c.key === key) ?? TOPIC_CATEGORIES[0]
  );
}

function createEmptyThread(opts?: {
  title?: string;
  category?: TopicCategoryKey;
  mode?: ArniSkillMode;
  untitledLabel?: string;
}): ArniChatThread {
  const now = new Date().toISOString();
  const customTitle = opts?.title?.trim();
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: customTitle || opts?.untitledLabel || "New Topic Chat",
    isAutoTitled: !customTitle,
    category: opts?.category ?? "general",
    mode: opts?.mode ?? "general",
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function autoTitleFromMessage(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 42) return cleaned;
  return `${cleaned.slice(0, 42).trim()}...`;
}

function renderInline(line: string) {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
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
          className="rounded-md bg-slate-900/10 px-1.5 py-0.5 font-mono text-[0.86em] dark:bg-white/15"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return (
        <em key={idx} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{tok}</React.Fragment>;
  });
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = trimmed
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function renderFormattedText(rawText: string) {
  const cleanedText = cleanLatexToReadableMath(rawText);
  const blocks = cleanedText.split(/(```[\s\S]*?```)/g);

  return blocks.map((block, bIdx) => {
    if (block.startsWith("```") && block.endsWith("```")) {
      const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
      return (
        <pre
          key={bIdx}
          className="my-2.5 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100 shadow-inner"
        >
          <code>{inner}</code>
        </pre>
      );
    }

    const lines = block.split("\n");
    const elements: React.ReactNode[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Detect Markdown Table (header row + separator row)
      if (
        trimmed.includes("|") &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      ) {
        const headers = parseTableRow(line);
        const bodyRows: string[][] = [];
        i += 2; // skip header & separator
        while (i < lines.length && lines[i].trim().includes("|")) {
          bodyRows.push(parseTableRow(lines[i]));
          i++;
        }
        i--; // compensate for loop increment

        elements.push(
          <div
            key={`tbl-${bIdx}-${i}`}
            className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-100 font-extrabold text-slate-800 dark:bg-navy-800 dark:text-slate-100">
                  {headers.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="border-b border-r border-slate-200 px-3 py-2 last:border-r-0 dark:border-slate-700"
                    >
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-navy-900 dark:even:bg-navy-950/60"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="border-b border-r border-slate-200 px-3 py-2 font-medium last:border-r-0 dark:border-slate-700"
                      >
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // Horizontal Rule (--- or ***)
      if (/^[-*_]{3,}$/.test(trimmed)) {
        elements.push(
          <hr
            key={`hr-${bIdx}-${i}`}
            className="my-3 border-slate-200 dark:border-slate-800"
          />
        );
        continue;
      }

      // Headings (#, ##, ###, ####)
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const cls =
          level <= 2
            ? "mt-3 mb-1 text-base font-black text-slate-900 dark:text-white"
            : "mt-3 mb-1 text-sm font-black text-indigo-700 dark:text-indigo-300";
        elements.push(
          <p key={`h-${bIdx}-${i}`} className={cls}>
            {renderInline(headingMatch[2])}
          </p>
        );
        continue;
      }

      // Bullet list item
      if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
        elements.push(
          <div key={`ul-${bIdx}-${i}`} className="my-0.5 flex items-start gap-2 pl-1">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500 dark:bg-indigo-400" />
            <span>{renderInline(trimmed.slice(2))}</span>
          </div>
        );
        continue;
      }

      // Numbered list item
      const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (numMatch) {
        elements.push(
          <div key={`ol-${bIdx}-${i}`} className="my-1 flex items-start gap-2 pl-1">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-[11px] font-black text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {numMatch[1]}
            </span>
            <span>{renderInline(numMatch[2])}</span>
          </div>
        );
        continue;
      }

      // Empty line spacer
      if (trimmed.length === 0) {
        elements.push(<div key={`sp-${bIdx}-${i}`} className="h-2" />);
        continue;
      }

      // Regular paragraph line
      elements.push(
        <p key={`p-${bIdx}-${i}`} className="my-0.5">
          {renderInline(line)}
        </p>
      );
    }

    return <React.Fragment key={bIdx}>{elements}</React.Fragment>;
  });
}

export function ArniChatClient({ sessionUser }: ArniChatClientProps) {
  const { lang, t } = useLanguage();
  const storageKey = `igs-myp3-arni-threads-v2-${
    sessionUser?.username?.toLowerCase() ?? "guest"
  }`;

  const [threads, setThreads] = useState<ArniChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [input, setInput] = useState("");
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [processingImage, setProcessingImage] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // Create Topic Modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicCategory, setNewTopicCategory] =
    useState<TopicCategoryKey>("general");

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate threads from localStorage (migrating any legacy single-chat messages)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as ArniChatThread[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setThreads(parsed);
          setActiveThreadId(parsed[0].id);
          setHydrated(true);
          return;
        }
      }

      // Migrate legacy single chat if present
      const legacyRaw = window.localStorage.getItem("igs-myp3-arni-chat-v1");
      if (legacyRaw) {
        const legacyMsgs = JSON.parse(legacyRaw) as {
          id: string;
          role: "user" | "assistant";
          text: string;
        }[];
        if (Array.isArray(legacyMsgs) && legacyMsgs.length > 0) {
          const migrated = createEmptyThread({
            title: autoTitleFromMessage(legacyMsgs[0].text),
            category: "general",
          });
          migrated.messages = legacyMsgs.map((m) => ({
            ...m,
            createdAt: new Date().toISOString(),
          }));
          setThreads([migrated]);
          setActiveThreadId(migrated.id);
          setHydrated(true);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    const initial = createEmptyThread({ untitledLabel: "New Topic Chat" });
    setThreads([initial]);
    setActiveThreadId(initial.id);
    setHydrated(true);
  }, [storageKey]);

  // Persist threads on change (gracefully strips older base64 photos if localStorage quota fills)
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(threads));
    } catch {
      try {
        const textOnlyThreads = threads.map((th) => ({
          ...th,
          messages: th.messages.map((m) => ({
            id: m.id,
            role: m.role,
            text: m.text,
            createdAt: m.createdAt,
          })),
        }));
        window.localStorage.setItem(storageKey, JSON.stringify(textOnlyThreads));
      } catch {
        // Ignore storage errors
      }
    }
  }, [threads, hydrated, storageKey]);

  const activeThread = useMemo(
    () => threads.find((th) => th.id === activeThreadId) ?? threads[0] ?? null,
    [threads, activeThreadId]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, loading, activeThreadId]);

  const filteredThreads = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    const sorted = [...threads].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    if (!q) return sorted;
    return sorted.filter((th) => {
      const cat = getCategoryMeta(th.category);
      return (
        th.title.toLowerCase().includes(q) ||
        cat.labelEn.toLowerCase().includes(q) ||
        cat.labelRu.toLowerCase().includes(q)
      );
    });
  }, [threads, chatSearch]);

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

  const topicStarterCards = useMemo(
    () =>
      lang === "ru"
        ? [
            {
              title: "ДНК и генетика (Science)",
              category: "science" as TopicCategoryKey,
              mode: "explain" as ArniSkillMode,
              prompt:
                "Объясни тему ДНК по Science простыми словами: структура, функции и зачем она нужна.",
              subtitle: "Science • Объясни просто",
            },
            {
              title: "Найти наклон прямой (Math)",
              category: "math" as TopicCategoryKey,
              mode: "homework" as ArniSkillMode,
              prompt:
                "Объясни шаг за шагом, как найти наклон прямой (slope) по двум точкам, с примером!",
              subtitle: "Математика • Помощь с ДЗ",
            },
            {
              title: "Мои домашние задания",
              category: "general" as TopicCategoryKey,
              mode: "homework" as ArniSkillMode,
              prompt:
                "Какие у нас сейчас домашние задания на доске MYP 3 и с чего лучше начать?",
              subtitle: "Доска ДЗ MYP 3",
            },
            {
              title: "Болталка о школьной жизни )))",
              category: "life" as TopicCategoryKey,
              mode: "general" as ArniSkillMode,
              prompt:
                "Привет Arni! Давай просто поболтаем про школьную жизнь, учёбу и настроение )))",
              subtitle: "Общение на любые темы",
            },
          ]
        : [
            {
              title: "DNA & Genetics (Science)",
              category: "science" as TopicCategoryKey,
              mode: "explain" as ArniSkillMode,
              prompt:
                "Explain DNA from Science clearly: structure, base pairs, and how it works in our cells!",
              subtitle: "Science • Explain Simply",
            },
            {
              title: "Math: Find a Slope",
              category: "math" as TopicCategoryKey,
              mode: "homework" as ArniSkillMode,
              prompt:
                "Teach me step-by-step how to find the slope of a line between two points with an example!",
              subtitle: "Math • Homework Coach",
            },
            {
              title: "Today's MYP 3 Homework",
              category: "general" as TopicCategoryKey,
              mode: "homework" as ArniSkillMode,
              prompt:
                "What homework assignments do we have posted right now, and how should I plan my study time?",
              subtitle: "Live Homework Board",
            },
            {
              title: "Student Life Chat )))",
              category: "life" as TopicCategoryKey,
              mode: "general" as ArniSkillMode,
              prompt:
                "Hey Arni! Let's chat about student life, school stories, and fun ideas )))",
              subtitle: "All-Topics Buddy",
            },
          ],
    [lang]
  );

  const handleCreateNewThread = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const created = createEmptyThread({
      title: newTopicTitle.trim() || undefined,
      category: newTopicCategory,
      mode:
        newTopicCategory === "math" || newTopicCategory === "science"
          ? "homework"
          : "general",
      untitledLabel: t.arniUntitledChat,
    });
    setThreads((prev) => [created, ...prev]);
    setActiveThreadId(created.id);
    setNewTopicTitle("");
    setNewTopicCategory("general");
    setShowNewModal(false);
    setSidebarOpen(false);
    setErrorMsg(null);
  };

  const handleQuickNewChat = () => {
    const created = createEmptyThread({
      category: "general",
      untitledLabel: t.arniUntitledChat,
    });
    setThreads((prev) => [created, ...prev]);
    setActiveThreadId(created.id);
    setSidebarOpen(false);
    setErrorMsg(null);
  };

  const handleDeleteThread = (threadId: string) => {
    if (!window.confirm(t.arniDeleteChatConfirm)) return;
    setThreads((prev) => {
      const remaining = prev.filter((th) => th.id !== threadId);
      if (remaining.length === 0) {
        const fresh = createEmptyThread({ untitledLabel: t.arniUntitledChat });
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === threadId) {
        setActiveThreadId(remaining[0].id);
      }
      return remaining;
    });
    setErrorMsg(null);
  };

  const handleStartRename = (th: ArniChatThread) => {
    setRenamingId(th.id);
    setRenameValue(th.title);
  };

  const handleSaveRename = (threadId: string) => {
    const trimmed = renameValue.trim();
    if (trimmed.length > 0) {
      setThreads((prev) =>
        prev.map((th) =>
          th.id === threadId
            ? { ...th, title: trimmed.slice(0, 80), isAutoTitled: false }
            : th
        )
      );
    }
    setRenamingId(null);
  };

  const handleChangeMode = (mode: ArniSkillMode) => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((th) => (th.id === activeThread.id ? { ...th, mode } : th))
    );
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(cleanLatexToReadableMath(msg.text));
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleAddImageFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (fileArr.length === 0) return;

    const remainingSlots = Math.max(0, 3 - attachedImages.length);
    if (remainingSlots === 0) {
      setErrorMsg(t.arniPhotoLimitError);
      return;
    }

    setErrorMsg(null);
    setProcessingImage(true);
    try {
      const compressed: string[] = [];
      for (const file of fileArr.slice(0, remainingSlots)) {
        const dataUrl = await compressImageFileToDataUrl(file);
        compressed.push(dataUrl);
      }
      setAttachedImages((prev) => [...prev, ...compressed].slice(0, 3));
    } catch {
      setErrorMsg(t.arniPhotoReadError);
    } finally {
      setProcessingImage(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedImages = extractImagesFromClipboard(e);
    if (pastedImages.length > 0) {
      e.preventDefault();
      void handleAddImageFiles(pastedImages);
    }
  };

  const sendMessage = async (
    textToSend: string,
    starter?: {
      title: string;
      category: TopicCategoryKey;
      mode: ArniSkillMode;
    }
  ) => {
    const trimmed = textToSend.trim();
    const imagesToSend = starter ? [] : [...attachedImages];
    if ((!trimmed && imagesToSend.length === 0) || loading || !activeThread) {
      return;
    }

    setErrorMsg(null);
    const nowIso = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      images: imagesToSend.length > 0 ? imagesToSend : undefined,
      createdAt: nowIso,
    };

    const targetId = activeThread.id;
    const effectiveCategory = starter?.category ?? activeThread.category;
    const effectiveMode = starter?.mode ?? activeThread.mode;
    const fallbackAutoTitle =
      trimmed.length > 0
        ? autoTitleFromMessage(trimmed)
        : lang === "ru"
        ? "Вопрос по фото"
        : "Photo Question";
    const effectiveTitle = starter?.title
      ? starter.title
      : activeThread.isAutoTitled && activeThread.messages.length === 0
      ? fallbackAutoTitle
      : activeThread.title;

    const updatedHistory = [...activeThread.messages, userMsg];

    setThreads((prev) =>
      prev.map((th) =>
        th.id === targetId
          ? {
              ...th,
              title: effectiveTitle,
              isAutoTitled: false,
              category: effectiveCategory,
              mode: effectiveMode,
              messages: updatedHistory,
              updatedAt: nowIso,
            }
          : th
      )
    );
    setInput("");
    setAttachedImages([]);
    setLoading(true);

    try {
      const catMeta = getCategoryMeta(effectiveCategory);
      const recentHistory = updatedHistory.slice(-24);
      const res = await fetch("/api/arni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          mode: effectiveMode,
          topicTitle: effectiveTitle,
          topicCategory: catMeta.labelEn,
          messages: recentHistory.map((m, idx) => ({
            role: m.role,
            text: m.text,
            // Only transmit images from the 2 most recent turns so long photo chats stay fast
            images: idx >= recentHistory.length - 2 ? m.images : undefined,
          })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setErrorMsg(data.error ?? t.arniErrorGeneric);
        return;
      }

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: data.reply,
        createdAt: new Date().toISOString(),
      };

      setThreads((prev) =>
        prev.map((th) =>
          th.id === targetId
            ? {
                ...th,
                messages: [...th.messages, aiMsg],
                updatedAt: aiMsg.createdAt,
              }
            : th
        )
      );
    } catch {
      setErrorMsg(t.arniErrorGeneric);
    } finally {
      setLoading(false);
    }
  };

  const activeCatMeta = activeThread
    ? getCategoryMeta(activeThread.category)
    : TOPIC_CATEGORIES[0];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-navy-900">
      {/* Brand + New Topic Chat Button */}
      <div className="border-b border-slate-200/80 p-4 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/20">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black tracking-tight text-slate-900 dark:text-white">
                  {t.arniTitle}
                </h1>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                MYP 3 AI Workspace
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 md:hidden dark:hover:bg-navy-800"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-3.5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-indigo-500/20 transition hover:opacity-95"
          >
            <MessageSquarePlus className="h-4 w-4" />
            {t.arniNewChat}
          </button>
          <button
            type="button"
            onClick={handleQuickNewChat}
            title="Quick blank chat"
            className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200 dark:hover:bg-navy-700"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Search Chats */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
            placeholder={t.arniSearchChats}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Topic Threads List */}
      <div className="flex-1 overflow-y-auto p-3">
        <p className="mb-2 px-2 text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {t.arniYourChats} ({threads.length})
        </p>

        {filteredThreads.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-slate-400">
            {t.arniNoChatsYet}
          </p>
        ) : (
          <div className="space-y-1.5">
            {filteredThreads.map((th) => {
              const isSelected = th.id === activeThread?.id;
              const cat = getCategoryMeta(th.category);
              const isRenaming = renamingId === th.id;

              return (
                <div
                  key={th.id}
                  onClick={() => {
                    if (!isRenaming) {
                      setActiveThreadId(th.id);
                      setSidebarOpen(false);
                      setErrorMsg(null);
                    }
                  }}
                  className={`group flex cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 transition ${
                    isSelected
                      ? "border-indigo-300 bg-indigo-50/90 shadow-sm dark:border-indigo-700/70 dark:bg-indigo-950/50"
                      : "border-transparent bg-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-navy-800/60"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-sm shadow-sm dark:bg-navy-950">
                      {cat.emoji}
                    </span>

                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => handleSaveRename(th.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveRename(th.id);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          className="w-full rounded-lg border border-indigo-400 bg-white px-2 py-0.5 text-xs font-bold text-slate-900 focus:outline-none dark:bg-navy-950 dark:text-white"
                        />
                      ) : (
                        <p
                          className={`truncate text-xs font-bold ${
                            isSelected
                              ? "text-indigo-950 dark:text-white"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {th.title}
                        </p>
                      )}
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span>{lang === "ru" ? cat.labelRu : cat.labelEn}</span>
                        <span>•</span>
                        <span>
                          {th.messages.length} {t.arniMsgsWord}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Rename & Delete Actions */}
                  <div
                    className="flex shrink-0 items-center gap-0.5 opacity-80 transition group-hover:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleStartRename(th)}
                      title="Rename chat"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-indigo-600 dark:hover:bg-navy-900 dark:hover:text-indigo-400"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteThread(th.id)}
                      title="Delete chat"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Quick Links */}
      <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
          <Link
            href="/"
            className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2 text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Hub</span>
          </Link>
          <Link
            href="/chat"
            className="flex flex-col items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50/70 py-2 text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="truncate px-1">{t.navClassChat}</span>
          </Link>
          <Link
            href="/homework"
            className="flex flex-col items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50/70 py-2 text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-300"
          >
            <BookMarked className="h-3.5 w-3.5" />
            <span className="truncate px-1">HW</span>
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-slate-50 dark:bg-navy-950">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-slate-200/90 md:block lg:w-80 dark:border-slate-800">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <div className="relative z-10 h-full w-80 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Chat Panel (supports Drag & Drop photos from laptop folders) */}
      <div
        className="relative flex min-w-0 flex-1 flex-col"
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDraggingOver) setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          setIsDraggingOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          if (e.dataTransfer?.files?.length) {
            void handleAddImageFiles(e.dataTransfer.files);
          }
        }}
      >
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-indigo-500 bg-indigo-50/90 backdrop-blur-xs dark:bg-indigo-950/85">
            <ImagePlus className="h-12 w-12 text-indigo-600 dark:text-indigo-400" />
            <p className="mt-2 text-sm font-black text-indigo-900 dark:text-indigo-200">
              {t.arniDropPhotoHint}
            </p>
          </div>
        )}
        {/* Top Bar */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/90 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-navy-900/90">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100 md:hidden dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
              aria-label="Open topic chats"
            >
              <Menu className="h-4 w-4" />
            </button>

            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-base dark:bg-navy-800">
              {activeCatMeta.emoji}
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-black text-slate-900 sm:text-base dark:text-white">
                  {activeThread?.title ?? t.arniTitle}
                </h2>
                <span
                  className={`hidden rounded-full px-2 py-0.5 text-[10px] font-extrabold sm:inline-flex ${activeCatMeta.badgeCls}`}
                >
                  {lang === "ru"
                    ? activeCatMeta.labelRu
                    : activeCatMeta.labelEn}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {t.arniSubtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {activeThread && (
              <button
                type="button"
                onClick={() => handleDeleteThread(activeThread.id)}
                title="Delete current chat"
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Delete</span>
              </button>
            )}

            {sessionUser ? (
              <Link
                href="/account"
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 lg:inline-flex dark:border-slate-700 dark:bg-navy-800 dark:text-slate-200"
              >
                <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                @{sessionUser.username}
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden items-center gap-1.5 rounded-xl bg-navy-800 px-3 py-2 text-xs font-semibold text-white lg:inline-flex dark:bg-blue-600"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t.navLogIn}
              </Link>
            )}

            <LanguageToggle />
            <ThemeToggle />
          </div>
        </header>

        {/* Skill Modes Strip */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-200/70 bg-slate-50/90 px-4 py-2 dark:border-slate-800/80 dark:bg-navy-950/80">
          {skillOptions.map((opt) => {
            const Icon = opt.icon;
            const active = (activeThread?.mode ?? "general") === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeMode(opt.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-navy-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Messages Viewport */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {!activeThread || activeThread.messages.length === 0 ? (
              <div className="pt-4 sm:pt-8">
                {/* Hero Welcome Card */}
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-slate-800 dark:bg-navy-900">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 text-white shadow-xl shadow-indigo-500/25">
                    <Sparkles className="h-8 w-8" />
                  </div>
                  <h3 className="mt-4 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                    {t.arniWelcomeTitle}
                  </h3>
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t.arniWelcomeDesc}
                  </p>
                </div>

                {/* Topic Starter Cards Grid */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {topicStarterCards.map((card) => {
                    const meta = getCategoryMeta(card.category);
                    return (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() =>
                          void sendMessage(card.prompt, {
                            title: card.title,
                            category: card.category,
                            mode: card.mode,
                          })
                        }
                        className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-800 dark:bg-navy-900 dark:hover:border-indigo-600"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl transition group-hover:scale-110 dark:bg-navy-800">
                          {meta.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {card.title}
                          </p>
                          <p className="mt-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            {card.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              activeThread.messages.map((m) => {
                const isUser = m.role === "user";
                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-3 ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isUser && (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-md shadow-indigo-500/20">
                        <Bot className="h-5 w-5" />
                      </div>
                    )}

                    <div
                      className={`max-w-[88%] rounded-3xl px-4 py-3.5 text-sm leading-relaxed sm:max-w-[80%] ${
                        isUser
                          ? "rounded-tr-md bg-gradient-to-br from-navy-800 via-blue-700 to-indigo-700 text-white shadow-md"
                          : "rounded-tl-md border border-slate-200/90 bg-white text-slate-800 shadow-sm dark:border-slate-800 dark:bg-navy-900 dark:text-slate-100"
                      }`}
                    >
                      {!isUser && (
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <span className="text-[11px] font-black uppercase tracking-wider text-violet-600 dark:text-violet-400">
                            Arni AI
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopy(m)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800 dark:hover:text-slate-200"
                          >
                            {copiedMsgId === m.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                {t.arniCopied}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                {t.arniCopy}
                              </>
                            )}
                          </button>
                        </div>
                      )}
                      {m.images && m.images.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-2">
                          {m.images.map((imgUrl, iIdx) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={iIdx}
                              src={imgUrl}
                              alt="Uploaded attachment"
                              onClick={() => setZoomPhotoUrl(imgUrl)}
                              className="max-h-52 max-w-[220px] cursor-zoom-in rounded-2xl border border-white/20 object-cover shadow-sm transition hover:opacity-95"
                            />
                          ))}
                        </div>
                      )}
                      {m.text && (
                        <div className="break-words">
                          {renderFormattedText(m.text)}
                        </div>
                      )}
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
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-md">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="inline-flex items-center gap-2.5 rounded-3xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-500 shadow-sm dark:border-slate-800 dark:bg-navy-900 dark:text-slate-300">
                  <span className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-violet-500 [animation-delay:-0.2s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.1s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-blue-500" />
                  </span>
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
        </div>

        {/* Elevated Bottom Composer with Photo Upload + Ctrl+V Paste */}
        <div className="shrink-0 border-t border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-navy-900/90">
          <div className="mx-auto max-w-3xl">
            {/* Hidden file picker (works with Phone Camera/Gallery & Laptop Folders) */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleAddImageFiles(e.target.files);
                }
                e.target.value = "";
              }}
            />

            {/* Attached Photo Previews */}
            {attachedImages.length > 0 && (
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                {attachedImages.map((imgUrl, idx) => (
                  <div key={idx} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgUrl}
                      alt="Preview"
                      className="h-16 w-16 rounded-2xl border border-indigo-300 object-cover shadow-sm dark:border-indigo-700"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAttachedImages((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Remove photo"
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow hover:bg-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {t.arniPhotoAttachedHint}
                </span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-end gap-2 rounded-3xl border border-slate-200 bg-slate-50 p-2 shadow-inner transition focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:bg-navy-950 dark:focus-within:bg-navy-950"
            >
              <button
                type="button"
                disabled={processingImage || loading}
                onClick={() => fileInputRef.current?.click()}
                title={t.arniAttachPhoto}
                aria-label={t.arniAttachPhoto}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-40 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-300 dark:hover:text-indigo-400"
              >
                {processingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
              </button>

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(input);
                  }
                }}
                placeholder={t.arniPlaceholder}
                className="max-h-36 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                type="submit"
                disabled={
                  loading ||
                  processingImage ||
                  (input.trim().length === 0 && attachedImages.length === 0)
                }
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 text-white shadow-md transition hover:opacity-95 disabled:opacity-40"
                aria-label="Send message"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {zoomPhotoUrl && (
        <div
          onClick={() => setZoomPhotoUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setZoomPhotoUrl(null)}
            className="fixed right-5 top-5 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
          >
            <X className="h-6 w-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomPhotoUrl}
            alt="Zoomed photo"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[94vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Create New Topic Chat Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white">
                  <MessageSquarePlus className="h-5 w-5" />
                </div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {t.arniCreateTopicModalTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewThread} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.arniTopicNameLabel}
                </label>
                <input
                  type="text"
                  autoFocus
                  maxLength={80}
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder={t.arniTopicNamePlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.arniTopicCategoryLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {TOPIC_CATEGORIES.map((cat) => {
                    const selected = newTopicCategory === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setNewTopicCategory(cat.key)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          selected
                            ? "border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300"
                        }`}
                      >
                        <span>{cat.emoji}</span>
                        <span>{lang === "ru" ? cat.labelRu : cat.labelEn}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  {t.arniCancelBtn}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2 text-xs font-extrabold text-white shadow-md hover:opacity-95"
                >
                  <Plus className="h-4 w-4" />
                  {t.arniCreateChatBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
