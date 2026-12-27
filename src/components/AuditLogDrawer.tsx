"use client";

import React from "react";
import { ScrollText, X, RefreshCw } from "lucide-react";
import type { AuditEntry } from "@/types/agent";

interface AuditLogDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: AuditEntry[];
  onRefresh: () => void;
}

export function AuditLogDrawer({
  open,
  onClose,
  entries,
  onRefresh,
}: AuditLogDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
      <div className="surface-card flex h-full w-full max-w-md flex-col p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-[var(--brand-primary)]" />
            <div>
              <h3 className="font-display text-base font-bold">Immutable Audit Log</h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Zero raw PII stored • Timestamped decisions
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              aria-label="Refresh audit log"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              aria-label="Close audit log"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {entries.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--text-muted)]">
              No audit events recorded yet. Run an investigation to see live logs.
            </p>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code rounded bg-[var(--brand-primary)]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--brand-primary)]">
                    {entry.eventType}
                  </span>
                  <span className="font-mono-code text-[10px] text-[var(--text-muted)]">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]">
                  {entry.summary}
                </p>
                <div className="font-mono-code mt-1 text-[10px] text-[var(--text-muted)]">
                  ID: {entry.investigationId}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
