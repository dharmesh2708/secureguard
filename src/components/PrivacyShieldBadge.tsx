"use client";

import React, { useState } from "react";
import { EyeOff, ChevronDown, ChevronUp, Lock } from "lucide-react";
import type { RedactionReceipt } from "@/types/agent";

interface PrivacyShieldBadgeProps {
  receipt: RedactionReceipt;
}

export function PrivacyShieldBadge({ receipt }: PrivacyShieldBadgeProps) {
  const [expanded, setExpanded] = useState(receipt.totalRedacted > 0);

  return (
    <div className="surface-card rounded-xl p-4">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-400/15 text-[var(--privacy-accent)]">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-bold">Local Privacy Shield</h3>
              <span className="rounded-full bg-sky-400/15 px-2.5 py-0.5 text-xs font-semibold text-[var(--privacy-accent)]">
                {receipt.totalRedacted} PII item{receipt.totalRedacted === 1 ? "" : "s"} redacted
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Zero raw Emirates IDs, cards, IBANs, OTPs, or phone numbers were sent to Gemini.
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-[var(--text-secondary)]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[var(--text-secondary)]" />
        )}
      </button>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-3">
          {receipt.items.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {receipt.items.map((item) => (
                <div
                  key={item.token}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs"
                >
                  <EyeOff className="h-3.5 w-3.5 text-[var(--privacy-accent)]" />
                  <span className="font-mono-code font-medium text-[var(--privacy-accent)]">
                    {item.token}
                  </span>
                  <span className="text-[var(--text-secondary)]">({item.maskedPreview})</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Input scanned locally — no personal identifiers detected.
            </p>
          )}

          {receipt.sanitizedText && (
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Sanitized Payload Sent to AI Agent
              </div>
              <pre className="font-mono-code max-h-28 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                {receipt.sanitizedText}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
