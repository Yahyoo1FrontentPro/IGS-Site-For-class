"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot,
  ImagePlus,
  Loader2,
  Maximize2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  compressImageFileToDataUrl,
  extractImagesFromClipboard,
} from "@/lib/image-compress";
import { cleanLatexToReadableMath } from "@/lib/format-arni";
import { useLanguage } from "@/components/LanguageProvider";

interface MiniMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  images?: string[];
}

const STORAGE_KEY = "igs-myp3-arni-chat-v1";

export function ArniFloatingWidget() {
  const pathname = usePathname();
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<MiniMsg[]>([]);
  const [input, setInput] = useState("");
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [processingImage, setProcessingImage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setMessages(parsed as MiniMsg[]);
      }
    } catch {
      // Ignore
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open]);

  if (
    pathname === "/arni" ||
    pathname === "/krisa" ||
    pathname === "/chat" ||
    pathname === "/tv"
  ) {
    return null;
  }

  const handleAddFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (fileArr.length === 0) return;

    const slots = Math.max(0, 3 - attachedImages.length);
    if (slots === 0) {
      setErrorMsg(t.arniPhotoLimitError);
      return;
    }

    setErrorMsg(null);
    setProcessingImage(true);
    try {
      const next: string[] = [];
      for (const file of fileArr.slice(0, slots)) {
        next.push(await compressImageFileToDataUrl(file));
      }
      setAttachedImages((prev) => [...prev, ...next].slice(0, 3));
    } catch {
      setErrorMsg(t.arniPhotoReadError);
    } finally {
      setProcessingImage(false);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    const imagesToSend = [...attachedImages];
    if ((!trimmed && imagesToSend.length === 0) || loading) return;

    setErrorMsg(null);
    const nextHistory: MiniMsg[] = [
      ...messages,
      {
        id: `u-${Date.now()}`,
        role: "user",
        text: trimmed,
        images: imagesToSend.length > 0 ? imagesToSend : undefined,
      },
    ];
    setMessages(nextHistory);
    setInput("");
    setAttachedImages([]);
    setLoading(true);

    try {
      const recentMessages = nextHistory.slice(-20);
      const res = await fetch("/api/arni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          mode: "general",
          messages: recentMessages.map((m, idx) => ({
            role: m.role,
            text: m.text,
            // Only transmit images from the 2 most recent messages to keep payloads fast
            images: idx >= recentMessages.length - 2 ? m.images : undefined,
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

      const updated: MiniMsg[] = [
        ...nextHistory,
        { id: `a-${Date.now()}`, role: "assistant", text: data.reply },
      ];
      setMessages(updated);
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(
            updated.slice(-40).map((m) => ({
              id: m.id,
              role: m.role,
              text: m.text,
            }))
          )
        );
      } catch {
        // Ignore
      }
    } catch {
      setErrorMsg(t.arniErrorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 ${
        pathname === "/" ? "hidden md:block" : ""
      }`}
    >
      {open ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer?.files?.length) {
              void handleAddFiles(e.dataTransfer.files);
            }
          }}
          className="flex h-[500px] w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-navy-900"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-black leading-tight">Arni AI</p>
                <p className="text-[10px] text-indigo-100">
                  {t.arniMiniSubtitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/arni"
                onClick={() => setOpen(false)}
                title="Open full chat"
                className="rounded-lg p-1.5 text-white/90 hover:bg-white/20"
              >
                <Maximize2 className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close"
                className="rounded-lg p-1.5 text-white/90 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.length === 0 ? (
              <div className="space-y-3 py-4 text-center">
                <Sparkles className="mx-auto h-7 w-7 text-violet-500" />
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  {t.arniWelcomeTitle}
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {t.arniSuggestions.slice(0, 3).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendMessage(s)}
                      className="rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-200"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 leading-relaxed ${
                      m.role === "user"
                        ? "rounded-tr-sm bg-blue-600 text-white"
                        : "rounded-tl-sm border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-100"
                    }`}
                  >
                    {m.images && m.images.length > 0 && (
                      <div className="mb-1.5 flex flex-wrap gap-1.5">
                        {m.images.map((url, idx) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={idx}
                            src={url}
                            alt="Uploaded photo"
                            className="max-h-32 max-w-[160px] rounded-xl object-cover"
                          />
                        ))}
                      </div>
                    )}
                    {m.role === "assistant"
                      ? cleanLatexToReadableMath(m.text)
                      : m.text}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-navy-950">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-600" />
                {t.arniThinking}
              </div>
            )}

            {errorMsg && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {errorMsg}
              </p>
            )}
            <div ref={endRef} />
          </div>

          {/* Attached Photo Previews */}
          {attachedImages.length > 0 && (
            <div className="flex items-center gap-1.5 border-t border-slate-100 px-3 pt-2 dark:border-slate-800">
              {attachedImages.map((url, idx) => (
                <div key={idx} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt="Preview"
                    className="h-11 w-11 rounded-xl border border-indigo-300 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAttachedImages((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-white"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-1.5 border-t border-slate-200 p-2 dark:border-slate-800"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleAddFiles(e.target.files);
                }
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={processingImage || loading}
              onClick={() => fileInputRef.current?.click()}
              title={t.arniAttachPhoto}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:text-indigo-600 disabled:opacity-40 dark:border-slate-700 dark:bg-navy-950 dark:text-slate-300"
            >
              {processingImage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={(e) => {
                const imgs = extractImagesFromClipboard(e);
                if (imgs.length > 0) {
                  e.preventDefault();
                  void handleAddFiles(imgs);
                }
              }}
              placeholder={t.arniPlaceholder}
              className="flex-1 rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:bg-navy-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={
                loading ||
                processingImage ||
                (!input.trim() && attachedImages.length === 0)
              }
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 text-white disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-4 py-3 text-xs font-extrabold text-white shadow-xl transition hover:scale-105 hover:shadow-2xl"
        >
          <Bot className="h-4 w-4" />
          <span>{t.navArni}</span>
        </button>
      )}
    </div>
  );
}
