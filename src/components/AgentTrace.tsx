"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Cpu,
} from "lucide-react";
import type { AgentStep } from "@/types/agent";

interface AgentTraceProps {
  trace: AgentStep[];
  engineMode: "gemini" | "heuristic_fallback";
}

export function AgentTrace({ trace, engineMode }: AgentTraceProps) {
  const [openStepId, setOpenStepId] = useState<string | null>(null);

  return (
    <section className="surface-card rounded-xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[var(--brand-primary)]" />
          <h3 className="font-display text-base font-bold">Live Autonomous Agent Trace</h3>
        </div>
        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {engineMode === "gemini" ? "Gemini Function-Calling" : "Local Forensic Engine"} •{" "}
          {trace.length} steps
        </span>
      </div>

      <ol className="space-y-2.5">
        {trace.map((step, idx) => {
          const isOpen = openStepId === step.id;
          const StatusIcon =
            step.status === "completed"
              ? CheckCircle2
              : step.status === "warning"
                ? AlertTriangle
                : XCircle;
          const statusColor =
            step.status === "completed"
              ? "text-emerald-400"
              : step.status === "warning"
                ? "text-amber-400"
                : "text-red-400";

          return (
            <li
              key={step.id}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <StatusIcon className={`mt-0.5 h-4 w-4 shrink-0 ${statusColor}`} />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                        0{idx + 1}
                      </span>
                      <span className="text-sm font-semibold">{step.label}</span>
                      {step.toolName && (
                        <span className="font-mono-code rounded bg-[var(--brand-primary)]/15 px-1.5 py-0.5 text-[10px] text-[var(--brand-primary)]">
                          {step.toolName}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{step.summary}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-mono-code text-[11px] text-[var(--text-muted)]">
                    <Clock className="h-3 w-3" />
                    {step.durationMs}ms
                  </span>
                  {step.details && (
                    <button
                      type="button"
                      onClick={() => setOpenStepId(isOpen ? null : step.id)}
                      className="rounded p-1 text-[var(--text-secondary)] hover:bg-black/15"
                      aria-label="Toggle step forensic details"
                    >
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isOpen && step.details && (
                <pre className="font-mono-code mt-2.5 max-h-48 overflow-auto rounded-md bg-[var(--bg-canvas)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                  {JSON.stringify(step.details, null, 2)}
                </pre>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
