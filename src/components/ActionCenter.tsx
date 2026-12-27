"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  FileWarning,
  Landmark,
  ShieldOff,
  Users,
  Check,
  X,
} from "lucide-react";
import type { ActionType, DefenseActionPacket } from "@/types/agent";

interface ActionCenterProps {
  investigationId: string;
  packets: DefenseActionPacket[];
  onStatusUpdated: (actionId: string, status: DefenseActionPacket["status"]) => void;
}

const ACTION_ICONS: Record<ActionType, React.ComponentType<{ className?: string }>> = {
  family_guardian_alert: Users,
  bank_fraud_dispute: Landmark,
  cybercrime_report: FileWarning,
  privacy_deletion_request: ShieldOff,
};

export function ActionCenter({
  investigationId,
  packets,
  onStatusUpdated,
}: ActionCenterProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (packets.length === 0) return null;

  const handleDecision = async (
    packet: DefenseActionPacket,
    decision: "approved" | "dismissed"
  ) => {
    setBusyId(packet.id);
    try {
      const res = await fetch("/api/actions/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          investigationId,
          actionId: packet.id,
          decision,
          actionTitle: packet.title,
          actionType: packet.type,
          subject: packet.subject,
          body: packet.body,
        }),
      });
      if (res.ok) {
        onStatusUpdated(packet.id, decision);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCopy = async (packet: DefenseActionPacket) => {
    const full = `To: ${packet.recipientLabel}\nSubject: ${packet.subject}\n\n${packet.body}`;
    await navigator.clipboard.writeText(full);
    setCopiedId(packet.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownload = (packet: DefenseActionPacket) => {
    const full = `To: ${packet.recipientLabel}\nSubject: ${packet.subject}\n\n${packet.body}`;
    const blob = new Blob([full], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `secureguard-${packet.type}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="surface-card rounded-xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold">
            Autonomous Defense & Recovery Center (Human-in-the-Loop)
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            SecureGuard drafted these protective actions. Nothing is sent without your 1-click approval.
          </p>
        </div>
        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-500">
          HITL Gate Active
        </span>
      </div>

      <div className="space-y-3">
        {packets.map((packet) => {
          const Icon = ACTION_ICONS[packet.type];
          const isApproved = packet.status === "approved";
          const isDismissed = packet.status === "dismissed";

          return (
            <div
              key={packet.id}
              className={`rounded-xl border p-4 transition ${
                isApproved
                  ? "border-emerald-500/40 bg-emerald-500/8"
                  : isDismissed
                    ? "border-[var(--border-subtle)] opacity-60"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold">{packet.title}</h4>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          packet.urgency === "immediate"
                            ? "bg-red-500/15 text-red-400"
                            : packet.urgency === "recommended"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-slate-500/15 text-slate-400"
                        }`}
                      >
                        {packet.urgency}
                      </span>
                      {isApproved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" /> Approved & Logged
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Recipient: <span className="font-medium">{packet.recipientLabel}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {packet.status === "pending_approval" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === packet.id}
                        onClick={() => handleDecision(packet, "approved")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === packet.id}
                        onClick={() => handleDecision(packet, "dismissed")}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Dismiss</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopy(packet)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--brand-primary)]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedId === packet.id ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(packet)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--brand-primary)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.txt</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 rounded-lg bg-[var(--bg-canvas)] p-3">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Subject: {packet.subject}
                </div>
                <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--text-secondary)]">
                  {packet.body}
                </pre>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
