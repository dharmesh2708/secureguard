"use client";

import React from "react";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Globe,
  Link2,
} from "lucide-react";
import type { InvestigateResponse, RiskLevel } from "@/types/agent";

interface VerdictCardProps {
  result: InvestigateResponse;
  parentMode: boolean;
}

const RISK_STYLES: Record<
  RiskLevel,
  { label: string; color: string; tint: string; border: string }
> = {
  safe: {
    label: "SAFE",
    color: "text-emerald-500",
    tint: "bg-emerald-500/12",
    border: "border-emerald-500/35",
  },
  caution: {
    label: "CAUTION",
    color: "text-amber-500",
    tint: "bg-amber-500/12",
    border: "border-amber-500/35",
  },
  high: {
    label: "HIGH RISK",
    color: "text-orange-500",
    tint: "bg-orange-500/12",
    border: "border-orange-500/35",
  },
  critical: {
    label: "CRITICAL SCAM",
    color: "text-red-500",
    tint: "bg-red-500/14",
    border: "border-red-500/40",
  },
};

export function VerdictCard({ result, parentMode }: VerdictCardProps) {
  const style = RISK_STYLES[result.riskLevel];
  const Icon =
    result.riskLevel === "safe"
      ? ShieldCheck
      : result.riskLevel === "caution"
        ? AlertTriangle
        : ShieldAlert;

  if (parentMode) {
    return (
      <section
        className={`surface-card rounded-xl border-2 p-6 shadow-md ${style.border}`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className={`flex h-12 w-12 items-center justify-center rounded-full ${style.tint} ${style.color}`}>
            <Icon className="h-7 w-7" />
          </div>
          <div>
            <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold tracking-wide ${style.tint} ${style.color}`}>
              {style.label} • {result.riskScore}/100
            </span>
            <h2 className="font-display mt-1 text-2xl font-extrabold leading-snug sm:text-3xl">
              {result.parentModeGuidance.calmHeadline}
            </h2>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-base font-bold text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              <span>What To Do</span>
            </div>
            <ul className="space-y-2 text-lg leading-relaxed">
              {result.parentModeGuidance.doList.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-base font-bold text-red-700">
              <XCircle className="h-5 w-5" />
              <span>What NOT To Do</span>
            </div>
            <ul className="space-y-2 text-lg leading-relaxed">
              {result.parentModeGuidance.dontList.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`surface-card rounded-xl border p-5 shadow-lg ${style.border}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.tint} ${style.color}`}>
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${style.tint} ${style.color}`}>
                {style.label}
              </span>
              {result.extractedEntities.claimedBrand && (
                <span className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                  Target Brand: {result.extractedEntities.claimedBrand}
                </span>
              )}
              <span className="text-xs text-[var(--text-muted)]">
                Confidence {Math.round(result.confidence * 100)}%
              </span>
            </div>
            <h2 className="font-display mt-1.5 text-xl font-bold">{result.headline}</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{result.summary}</p>
          </div>
        </div>

        {/* Numeric Risk Gauge */}
        <div className={`flex flex-col items-center justify-center rounded-xl border px-4 py-2.5 ${style.tint} ${style.border}`}>
          <span className={`font-display text-3xl font-extrabold ${style.color}`}>
            {result.riskScore}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Risk Score
          </span>
        </div>
      </div>

      {/* Indicators */}
      {result.scamIndicators.length > 0 && (
        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Forensic Evidence & Scam Indicators
          </div>
          <ul className="space-y-1.5 text-sm">
            {result.scamIndicators.map((ind, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${style.color.replace("text-", "bg-")}`} />
                <span>{ind}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Extracted Entities */}
      {(result.extractedEntities.domains.length > 0 || result.extractedEntities.urls.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
          {result.extractedEntities.domains.map((dom) => (
            <span
              key={dom}
              className="font-mono-code inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              {dom}
            </span>
          ))}
          {result.extractedEntities.urls.slice(0, 2).map((u) => (
            <span
              key={u}
              className="font-mono-code inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-muted)]"
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{u}</span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
