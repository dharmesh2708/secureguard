"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ShieldCheck, ScrollText, Eye, HeartHandshake } from "lucide-react";
import { IntakePanel } from "@/components/IntakePanel";
import { PrivacyShieldBadge } from "@/components/PrivacyShieldBadge";
import { VerdictCard } from "@/components/VerdictCard";
import { AgentTrace } from "@/components/AgentTrace";
import { ActionCenter } from "@/components/ActionCenter";
import { AuditLogDrawer } from "@/components/AuditLogDrawer";
import type {
  AuditEntry,
  DefenseActionPacket,
  DemoPreset,
  InputKind,
  InvestigateResponse,
} from "@/types/agent";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export default function HomePage() {
  const [parentMode, setParentMode] = useState(false);
  const [inputKind, setInputKind] = useState<InputKind>("text");
  const [text, setText] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [familyModeEnabled, setFamilyModeEnabled] = useState(true);
  const [familyContactName, setFamilyContactName] = useState("Ahmed (Family Guardian)");
  const [alreadyInteracted, setAlreadyInteracted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InvestigateResponse | null>(null);
  const [showForensicsInParentMode, setShowForensicsInParentMode] = useState(false);

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);

  useEffect(() => {
    if (parentMode) {
      document.documentElement.setAttribute("data-mode", "parent");
    } else {
      document.documentElement.removeAttribute("data-mode");
    }
  }, [parentMode]);

  const fetchAudit = useCallback(async () => {
    try {
      const res = await fetch("/api/audit");
      if (res.ok) {
        const data = (await res.json()) as { entries: AuditEntry[] };
        setAuditEntries(data.entries ?? []);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const runInvestigationRequest = async (override?: {
    inputKind: InputKind;
    text: string;
    alreadyInteracted: boolean;
    familyModeEnabled: boolean;
  }) => {
    setLoading(true);
    setError(null);
    setShowForensicsInParentMode(false);

    try {
      const activeKind = override?.inputKind ?? inputKind;
      const activeText = override?.text ?? text;
      const activeInteracted = override?.alreadyInteracted ?? alreadyInteracted;
      const activeFamily = override?.familyModeEnabled ?? familyModeEnabled;

      let mediaBase64: string | undefined;
      let mimeType: string | undefined;
      if (!override && mediaFile && activeKind !== "text") {
        mediaBase64 = await fileToBase64(mediaFile);
        mimeType = mediaFile.type;
      }

      const res = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputKind: activeKind,
          text: activeText,
          mediaBase64,
          mimeType,
          familyModeEnabled: activeFamily,
          familyContactName,
          alreadyInteracted: activeInteracted,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Investigation failed.");
        return;
      }

      setResult(data as InvestigateResponse);
      fetchAudit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPreset = (preset: DemoPreset) => {
    setInputKind(preset.inputKind);
    setText(preset.text);
    setMediaFile(null);
    setAlreadyInteracted(preset.alreadyInteracted);
    setFamilyModeEnabled(preset.familyModeEnabled);
    runInvestigationRequest({
      inputKind: preset.inputKind,
      text: preset.text,
      alreadyInteracted: preset.alreadyInteracted,
      familyModeEnabled: preset.familyModeEnabled,
    });
  };

  const handleActionStatusUpdate = (
    actionId: string,
    status: DefenseActionPacket["status"]
  ) => {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        actionPackets: prev.actionPackets.map((p) =>
          p.id === actionId ? { ...p, status } : p
        ),
      };
    });
    fetchAudit();
  };

  return (
    <div className="min-h-screen pb-16">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-primary)]/15 text-[var(--brand-primary)] shadow-[0_0_20px_rgba(14,165,164,0.2)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-extrabold tracking-tight">
                  SecureGuard
                </h1>
                <span className="rounded-full bg-[var(--brand-primary)]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                  Autonomous Agent
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Your Autonomous Scam & Identity Bodyguard
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Forensic <-> Parent Mode Toggle */}
            <button
              type="button"
              onClick={() => setParentMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                parentMode
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
              }`}
            >
              {parentMode ? (
                <>
                  <HeartHandshake className="h-4 w-4" />
                  <span>Parent Mode: ON</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4 text-[var(--brand-primary)]" />
                  <span>Switch to Parent Mode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                fetchAudit();
                setAuditOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)]"
            >
              <ScrollText className="h-4 w-4 text-[var(--brand-secondary)]" />
              <span>Audit Log ({auditEntries.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto mt-6 max-w-6xl space-y-6 px-4 sm:px-6">
        <IntakePanel
          inputKind={inputKind}
          setInputKind={setInputKind}
          text={text}
          setText={setText}
          mediaFile={mediaFile}
          onMediaChange={setMediaFile}
          familyModeEnabled={familyModeEnabled}
          setFamilyModeEnabled={setFamilyModeEnabled}
          familyContactName={familyContactName}
          setFamilyContactName={setFamilyContactName}
          alreadyInteracted={alreadyInteracted}
          setAlreadyInteracted={setAlreadyInteracted}
          loading={loading}
          onSubmit={() => runInvestigationRequest()}
          onSelectPreset={handleSelectPreset}
          parentMode={parentMode}
        />

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/12 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-5">
            {result.engineNotice && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/12 p-4 text-sm text-amber-300">
                <strong className="font-semibold">Engine Notice: </strong>
                {result.engineNotice}
              </div>
            )}

            <VerdictCard result={result} parentMode={parentMode} />

            <PrivacyShieldBadge receipt={result.privacyReceipt} />

            <ActionCenter
              investigationId={result.investigationId}
              packets={result.actionPackets}
              onStatusUpdated={handleActionStatusUpdate}
            />

            {parentMode ? (
              <div>
                <button
                  type="button"
                  onClick={() => setShowForensicsInParentMode((prev) => !prev)}
                  className="text-xs font-semibold text-[var(--brand-primary)] underline"
                >
                  {showForensicsInParentMode
                    ? "Hide technical forensic trace"
                    : "Show technical forensic trace"}
                </button>
                {showForensicsInParentMode && (
                  <div className="mt-3">
                    <AgentTrace trace={result.trace} engineMode={result.engineMode} />
                  </div>
                )}
              </div>
            ) : (
              <AgentTrace trace={result.trace} engineMode={result.engineMode} />
            )}
          </div>
        )}
      </main>

      <AuditLogDrawer
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        entries={auditEntries}
        onRefresh={fetchAudit}
      />
    </div>
  );
}
