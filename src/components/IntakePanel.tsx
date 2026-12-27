"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Mic,
  Shield,
  Sparkles,
  Upload,
  Users,
  AlertTriangle,
  Loader2,
  X,
} from "lucide-react";
import { DEMO_PRESETS } from "@/lib/demo/presets";
import type { DemoPreset, InputKind } from "@/types/agent";

interface IntakePanelProps {
  inputKind: InputKind;
  setInputKind: (kind: InputKind) => void;
  text: string;
  setText: (val: string) => void;
  mediaFile: File | null;
  onMediaChange: (file: File | null) => void;
  familyModeEnabled: boolean;
  setFamilyModeEnabled: (val: boolean) => void;
  familyContactName: string;
  setFamilyContactName: (val: string) => void;
  alreadyInteracted: boolean;
  setAlreadyInteracted: (val: boolean) => void;
  loading: boolean;
  onSubmit: () => void;
  onSelectPreset: (preset: DemoPreset) => void;
  parentMode: boolean;
}

export function IntakePanel({
  inputKind,
  setInputKind,
  text,
  setText,
  mediaFile,
  onMediaChange,
  familyModeEnabled,
  setFamilyModeEnabled,
  familyContactName,
  setFamilyContactName,
  alreadyInteracted,
  setAlreadyInteracted,
  loading,
  onSubmit,
  onSelectPreset,
  parentMode,
}: IntakePanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!mediaFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(mediaFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [mediaFile]);

  const acceptAttr =
    inputKind === "image"
      ? "image/png,image/jpeg,image/webp"
      : "audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/webm";

  const handleTabChange = (nextKind: InputKind) => {
    setInputKind(nextKind);
    onMediaChange(null);
    if (nextKind !== "text") {
      setText("");
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <section className="surface-card rounded-xl p-5 shadow-lg">
      <div className="mb-4">
        <h2 className={`font-display font-bold ${parentMode ? "text-2xl" : "text-lg"}`}>
          {parentMode ? "Check a Suspicious Message or Call" : "Multimodal Threat Intake"}
        </h2>
        <p className={`text-[var(--text-secondary)] ${parentMode ? "text-base" : "text-xs"}`}>
          {parentMode
            ? "Paste a message or upload a screenshot. Sensitive details are hidden automatically."
            : "Text, WhatsApp/SMS screenshots, or voicemail audio — PII is redacted locally before AI analysis."}
        </p>
      </div>

      {/* Input Kind Tabs */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        {[
          { kind: "text" as InputKind, label: "Paste Text / Link", icon: FileText },
          { kind: "image" as InputKind, label: "Screenshot", icon: ImageIcon },
          { kind: "audio" as InputKind, label: "Voicemail Audio", icon: Mic },
        ].map(({ kind, label, icon: Icon }) => {
          const active = inputKind === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => handleTabChange(kind)}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Text / Link Input */}
      {inputKind === "text" && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={parentMode ? 4 : 5}
          placeholder="Paste the suspicious SMS, WhatsApp message, email, or link here..."
          className={`w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none ${
            parentMode ? "text-lg leading-relaxed" : "text-sm leading-relaxed"
          }`}
        />
      )}

      {/* Tab 2 & 3: Screenshot or Audio Upload */}
      {inputKind !== "text" && (
        <div className="space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptAttr}
            className="hidden"
            onChange={(e) => onMediaChange(e.target.files?.[0] ?? null)}
          />

          {mediaFile ? (
            <div className="rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--bg-elevated)]/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{mediaFile.name}</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {(mediaFile.size / 1024).toFixed(1)} KB • {mediaFile.type || inputKind}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onMediaChange(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>

              {inputKind === "image" && previewUrl && (
                <div className="mt-3 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-black/30 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Uploaded screenshot preview"
                    className="mx-auto max-h-64 rounded object-contain"
                  />
                </div>
              )}

              {inputKind === "audio" && previewUrl && (
                <div className="mt-3">
                  <audio controls src={previewUrl} className="w-full" />
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-4 py-10 text-center transition hover:border-[var(--brand-primary)]"
            >
              <Upload className="h-7 w-7 text-[var(--brand-primary)]" />
              <span className="text-sm font-semibold">
                {inputKind === "image"
                  ? "Click to upload WhatsApp / SMS Screenshot"
                  : "Click to upload Suspicious Voicemail / Call Audio"}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                {inputKind === "image"
                  ? "PNG, JPEG, or WEBP (max 5 MB) — Gemini Vision extracts text & links automatically"
                  : "MP3, WAV, M4A, OGG, or WEBM (max 10 MB) — Gemini Audio analyzes speech & scam cues"}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Protection Options */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3">
          <input
            type="checkbox"
            checked={familyModeEnabled}
            onChange={(e) => setFamilyModeEnabled(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--brand-primary)]"
          />
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <Users className="h-4 w-4 text-[var(--brand-secondary)]" />
              <span>Family Guardian Protection</span>
            </div>
            <input
              type="text"
              value={familyContactName}
              onChange={(e) => setFamilyContactName(e.target.value)}
              placeholder="Guardian name (e.g., Ahmed / Mom)"
              disabled={!familyModeEnabled}
              className="mt-1.5 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-primary)] disabled:opacity-50"
            />
          </div>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3">
          <input
            type="checkbox"
            checked={alreadyInteracted}
            onChange={(e) => setAlreadyInteracted(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--risk-high)]"
          />
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <AlertTriangle className="h-4 w-4 text-[var(--risk-high)]" />
              <span>I already clicked or replied</span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Prioritizes immediate bank freeze, cybercrime report & PDPL deletion drafts.
            </p>
          </div>
        </label>
      </div>

      {/* Submit Button */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[var(--privacy-accent)]">
          <Shield className="h-4 w-4" />
          <span>Local PII Redaction active before AI analysis</span>
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={loading || (inputKind === "text" ? !text.trim() : !mediaFile)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--brand-primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[var(--brand-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Investigating with Forensic Tools...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Run Autonomous Investigation</span>
            </>
          )}
        </button>
      </div>

      {/* One-Click Demo Presets (shown on Text tab) */}
      {inputKind === "text" && (
        <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              One-Click Demo Scenarios
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              Includes UAE & global test cases
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                disabled={loading}
                className="group rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2.5 text-left transition hover:border-[var(--brand-primary)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--brand-primary)]">
                    {preset.title}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      preset.category === "legitimate"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    {preset.badge}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                  {preset.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
