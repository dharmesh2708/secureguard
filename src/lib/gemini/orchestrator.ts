import crypto from "crypto";
import type { Content, Part } from "@google/genai";
import { getGeminiClient, getGeminiModelName } from "./client";
import { redactPii } from "@/lib/privacy/redact";
import { extractUrlsFromText, extractAndExpandUrls } from "@/lib/tools/urlExpander";
import { inspectDomainIntel } from "@/lib/tools/domainIntel";
import { checkThreatFeeds } from "@/lib/tools/threatFeeds";
import { detectBrandImpersonation } from "@/lib/tools/impersonation";
import { prepareDefenseActions } from "@/lib/tools/defensePackets";
import { AGENT_TOOL_DECLARATIONS, dispatchAgentTool } from "@/lib/tools";
import { appendAuditEntry, registerActionPackets } from "@/lib/audit/store";
import type {
  AgentStep,
  InvestigateRequestPayload,
  InvestigateResponse,
  ParentModeGuidance,
  RiskLevel,
} from "@/types/agent";

function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "caution";
  return "safe";
}

function extractDomainsFromUrls(urls: string[]): string[] {
  const domains: string[] = [];
  for (const raw of urls) {
    try {
      const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, "");
      if (host) domains.push(host);
    } catch {
      // ignore invalid
    }
  }
  return Array.from(new Set(domains));
}

interface ParsedVerdict {
  riskScore: number;
  confidence: number;
  headline: string;
  summary: string;
  claimedBrand?: string;
  scamIndicators: string[];
  parentModeGuidance: ParentModeGuidance;
}

function safeParseVerdict(rawText: string): ParsedVerdict | null {
  const trimmed = rawText.trim();
  const jsonBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? trimmed;
  const firstBrace = jsonBlock.indexOf("{");
  const lastBrace = jsonBlock.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1) return null;

  try {
    const parsed = JSON.parse(jsonBlock.slice(firstBrace, lastBrace + 1)) as Partial<ParsedVerdict>;
    if (typeof parsed.riskScore !== "number" || typeof parsed.headline !== "string") {
      return null;
    }
    return {
      riskScore: Math.max(0, Math.min(100, Math.round(parsed.riskScore))),
      confidence:
        typeof parsed.confidence === "number"
          ? Math.max(0.1, Math.min(1, parsed.confidence))
          : 0.85,
      headline: parsed.headline,
      summary: typeof parsed.summary === "string" ? parsed.summary : parsed.headline,
      claimedBrand: typeof parsed.claimedBrand === "string" ? parsed.claimedBrand : undefined,
      scamIndicators: Array.isArray(parsed.scamIndicators)
        ? parsed.scamIndicators.filter((s): s is string => typeof s === "string")
        : [],
      parentModeGuidance: {
        calmHeadline:
          parsed.parentModeGuidance?.calmHeadline ||
          parsed.headline,
        doList:
          Array.isArray(parsed.parentModeGuidance?.doList) &&
          parsed.parentModeGuidance.doList.length > 0
            ? parsed.parentModeGuidance.doList
            : [
                "Verify directly using the official app or phone number on the back of your card.",
                "Ask a trusted family member before making any payment.",
              ],
        dontList:
          Array.isArray(parsed.parentModeGuidance?.dontList) &&
          parsed.parentModeGuidance.dontList.length > 0
            ? parsed.parentModeGuidance.dontList
            : [
                "Do not click unverified links or enter your card or Emirates ID.",
                "Never share an OTP or verification code with anyone.",
              ],
      },
    };
  } catch {
    return null;
  }
}

const FALLBACK_GUIDANCE = {
  safeHeadline: "This message appears safe and matches official patterns.",
  scamHeadline: "Stop — this looks like a scam trying to steal your information.",
  doSafe: [
    "You can safely open the official app directly to review your account.",
    "Keep using official websites rather than clicking forwarded links.",
  ],
  dontSafe: ["Still never share OTPs or PINs if anyone asks later."],
  doScam: [
    "Delete or block the sender right away.",
    "Check your account only through the official app or phone number on your card.",
    "Tap 'Notify Family Guardian' if you already clicked or replied.",
  ],
  dontScam: [
    "Do NOT click the link or pay any small fee.",
    "Do NOT share OTP codes, Emirates ID, or card numbers.",
  ],
};

/**
 * Deterministic OSINT + heuristic fallback when GEMINI_API_KEY is not configured.
 * Still executes all real forensic tools so the app is testable out of the box.
 */
async function runHeuristicFallback(
  sanitizedText: string,
  urls: string[],
  domains: string[],
  trace: AgentStep[]
): Promise<ParsedVerdict> {
  let score = 10;
  const indicators: string[] = [];
  let claimedBrand: string | undefined;
  let verifiedOfficial = false;

  if (urls.length > 0) {
    const t0 = Date.now();
    const exp = await extractAndExpandUrls(urls);
    trace.push({
      id: `step_${crypto.randomBytes(3).toString("hex")}`,
      phase: "tool",
      toolName: "extract_and_expand_urls",
      label: "Trace & Expand URLs",
      status: exp.results.some((r) => r.blockedBySsrf) ? "warning" : "completed",
      summary: `Checked ${exp.results.length} URL(s) safely.`,
      durationMs: Date.now() - t0,
      details: { results: exp.results },
    });
  }

  for (const domain of domains.slice(0, 2)) {
    const tImp = Date.now();
    const imp = detectBrandImpersonation(domain, sanitizedText);
    trace.push({
      id: `step_${crypto.randomBytes(3).toString("hex")}`,
      phase: "tool",
      toolName: "detect_brand_impersonation",
      label: `Brand Impersonation Check (${domain})`,
      status: imp.isImpersonation ? "warning" : "completed",
      summary: imp.reason ?? "Checked brand similarity.",
      durationMs: Date.now() - tImp,
      details: { ...imp },
    });

    if (imp.isImpersonation) {
      score += 55;
      claimedBrand = imp.targetBrand;
      if (imp.reason) indicators.push(imp.reason);
    } else if (imp.officialDomain && imp.similarityScore === 1) {
      verifiedOfficial = true;
      claimedBrand = imp.targetBrand;
    }

    if (imp.suspiciousTld) {
      score += 15;
      indicators.push(`Uses high-abuse TLD on domain "${domain}".`);
    }
    if (imp.matchedScamTokens.length > 0) {
      score += 12;
      indicators.push(
        `Domain contains phishing keywords: ${imp.matchedScamTokens.join(", ")}.`
      );
    }

    const tDom = Date.now();
    const domIntel = await inspectDomainIntel(domain);
    trace.push({
      id: `step_${crypto.randomBytes(3).toString("hex")}`,
      phase: "tool",
      toolName: "inspect_domain_intel",
      label: `Domain & TLS Forensics (${domain})`,
      status: domIntel.riskFlags.length > 0 ? "warning" : "completed",
      summary: `${domain}: ${domIntel.domainAgeDays !== undefined ? `${domIntel.domainAgeDays}d old` : "age unknown"}, ${domIntel.riskFlags.length} flag(s).`,
      durationMs: Date.now() - tDom,
      details: { ...domIntel },
    });

    if (domIntel.domainAgeDays !== undefined && domIntel.domainAgeDays < 30) {
      score += 20;
      indicators.push(`Domain registered only ${domIntel.domainAgeDays} days ago.`);
    }
    if (!verifiedOfficial && domIntel.riskFlags.length > 0) {
      score += Math.min(15, domIntel.riskFlags.length * 5);
    }

    const targetUrl = urls.find((u) => u.toLowerCase().includes(domain)) ?? `https://${domain}`;
    const tFeed = Date.now();
    const feed = await checkThreatFeeds(targetUrl, domain);
    trace.push({
      id: `step_${crypto.randomBytes(3).toString("hex")}`,
      phase: "tool",
      toolName: "check_threat_feeds",
      label: `Threat Intelligence Feed (${domain})`,
      status: feed.listed ? "warning" : "completed",
      summary: feed.details,
      durationMs: Date.now() - tFeed,
      details: { ...feed },
    });

    if (feed.listed) {
      score += 45;
      indicators.push(feed.details);
    }
  }

  // Social engineering text cues
  const lower = sanitizedText.toLowerCase();
  const urgencyPatterns = [
    "urgent", "immediately", "suspended", "within 30 minutes", "tonight",
    "unpaid", "blocked", "permanent closure", "verify your identity",
  ];
  const matchedUrgency = urgencyPatterns.filter((p) => lower.includes(p));
  if (matchedUrgency.length > 0) {
    score += Math.min(20, matchedUrgency.length * 8);
    indicators.push(`Urgency/fear pressure language detected (${matchedUrgency.join(", ")}).`);
  }
  if (lower.includes("[redacted_otp_") || lower.includes("otp")) {
    score += 20;
    indicators.push("Requests or exposes a One-Time Password (OTP).");
  }
  if (lower.includes("earn aed") || lower.includes("daily working") || lower.includes("register your wallet")) {
    score += 35;
    indicators.push("Matches high-frequency task/job/crypto advance-fee scam pattern.");
  }

  if (verifiedOfficial && indicators.length === 0) {
    score = 8;
  }

  score = Math.max(0, Math.min(100, score));
  const isSafe = score < 25;

  return {
    riskScore: score,
    confidence: 0.82,
    headline: isSafe
      ? verifiedOfficial && claimedBrand
        ? `Likely Legitimate (${claimedBrand})`
        : "No Scam Signals Detected in Text"
      : `Suspected ${claimedBrand ? `${claimedBrand} ` : ""}Phishing / Scam Attempt`,
    summary: isSafe
      ? verifiedOfficial && claimedBrand
        ? `No malicious indicators found. The referenced domain matches verified official records for ${claimedBrand}.`
        : "No obvious scam links or social-engineering patterns were detected in the provided text."
      : `Detected ${indicators.length} strong scam signal(s) including ${indicators[0] ?? "suspicious domain and social engineering cues"}.`,
    claimedBrand,
    scamIndicators: indicators,
    parentModeGuidance: {
      calmHeadline: isSafe ? FALLBACK_GUIDANCE.safeHeadline : FALLBACK_GUIDANCE.scamHeadline,
      doList: isSafe ? FALLBACK_GUIDANCE.doSafe : FALLBACK_GUIDANCE.doScam,
      dontList: isSafe ? FALLBACK_GUIDANCE.dontSafe : FALLBACK_GUIDANCE.dontScam,
    },
  };
}

export async function runInvestigation(
  payload: InvestigateRequestPayload
): Promise<InvestigateResponse> {
  const investigationId = `inv_${crypto.randomBytes(5).toString("hex")}`;
  const timestamp = new Date().toISOString();
  const trace: AgentStep[] = [];

  // 1. Local PII Redaction Gateway (ALWAYS runs before Gemini or OSINT tools)
  const tRedact = Date.now();
  const privacyReceipt = redactPii(payload.text ?? "");
  trace.push({
    id: `step_${crypto.randomBytes(3).toString("hex")}`,
    phase: "privacy",
    label: "Local PII Redaction Gateway",
    status: "completed",
    summary:
      privacyReceipt.totalRedacted > 0
        ? `Protected ${privacyReceipt.totalRedacted} sensitive PII item(s) locally before AI analysis.`
        : "Scanned input locally: no raw personal identifiers found.",
    durationMs: Date.now() - tRedact,
    details: {
      redactedTypes: privacyReceipt.items.map((i) => i.type),
      totalRedacted: privacyReceipt.totalRedacted,
    },
  });

  if (privacyReceipt.totalRedacted > 0) {
    await appendAuditEntry({
      eventType: "pii_redacted",
      investigationId,
      summary: `Redacted ${privacyReceipt.totalRedacted} PII item(s): ${privacyReceipt.items.map((i) => i.type).join(", ")}`,
      metadata: { count: privacyReceipt.totalRedacted },
    });
  }

  const initialUrls = extractUrlsFromText(privacyReceipt.sanitizedText);
  const initialDomains = extractDomainsFromUrls(initialUrls);
  const discoveredUrls = new Set<string>(initialUrls);
  const discoveredDomains = new Set<string>(initialDomains);

  const ai = getGeminiClient();
  let verdict: ParsedVerdict | null = null;
  let engineMode: "gemini" | "heuristic_fallback" = "heuristic_fallback";
  let engineNotice: string | undefined;

  if (!ai) {
    engineNotice =
      "GEMINI_API_KEY is not active on the server. Add GEMINI_API_KEY to .env or .env.local and restart `npm run dev` to enable multimodal Screenshot, Audio, and Gemini tool-calling analysis.";
  }

  if (ai) {
    engineMode = "gemini";
    const model = getGeminiModelName();
    const tAi = Date.now();

    const systemInstruction = [
      "You are SecureGuard, an autonomous Scam & Identity Bodyguard AI agent protecting everyday users and aging parents (especially in Dubai/UAE and globally).",
      "You have access to real forensic OSINT tools: extract_and_expand_urls, inspect_domain_intel, check_threat_feeds, and detect_brand_impersonation.",
      "RULES:",
      "1. Whenever ANY URL or domain appears in the text, screenshot, or audio, you MUST call detect_brand_impersonation and inspect_domain_intel (and extract_and_expand_urls / check_threat_feeds when URLs are present) before giving your verdict.",
      "2. Sensitive PII has already been replaced with [REDACTED_*] tokens by the local gateway. Never ask the user to re-enter raw PII.",
      "3. Write headline, summary, scamIndicators, and parentModeGuidance in clear, plain English.",
      "4. Keep parentModeGuidance ultra-calm, respectful, jargon-free, with 2-3 clear items in doList and 2-3 items in dontList.",
      "5. After completing tool calls, respond ONLY with a valid JSON object matching this schema:",
      `{
  "riskScore": number (0-100),
  "confidence": number (0.1-1.0),
  "headline": string,
  "summary": string,
  "claimedBrand": string | null,
  "scamIndicators": string[],
  "parentModeGuidance": {
    "calmHeadline": string,
    "doList": string[],
    "dontList": string[]
  }
}`,
    ].join("\n");

    const userParts: Part[] = [];
    if (privacyReceipt.sanitizedText) {
      userParts.push({
        text: `Investigate this ${payload.inputKind} submission (alreadyInteracted=${payload.alreadyInteracted}):\n\n${privacyReceipt.sanitizedText}`,
      });
    } else {
      userParts.push({
        text: `Investigate the attached ${payload.inputKind} for phishing, impersonation, or scam tactics (alreadyInteracted=${payload.alreadyInteracted}). Extract any URLs/domains visible or spoken and run your forensic tools on them.`,
      });
    }

    if (payload.mediaBase64 && payload.mimeType) {
      userParts.push({
        inlineData: {
          mimeType: payload.mimeType,
          data: payload.mediaBase64,
        },
      });
    }

    const contents: Content[] = [{ role: "user", parts: userParts }];

    try {
      const MAX_TURNS = 6;
      for (let turn = 0; turn < MAX_TURNS; turn++) {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.2,
            tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }],
          },
        });

        const functionCalls = response.functionCalls;
        if (functionCalls && functionCalls.length > 0) {
          // Record model's tool-request turn
          const modelParts = response.candidates?.[0]?.content?.parts ?? [];
          contents.push({ role: "model", parts: modelParts });

          const responseParts: Part[] = [];
          for (const call of functionCalls) {
            const toolName = call.name ?? "unknown_tool";
            const toolArgs = (call.args ?? {}) as Record<string, unknown>;
            if (Array.isArray(toolArgs.urls)) {
              for (const u of toolArgs.urls) {
                if (typeof u === "string") {
                  discoveredUrls.add(u);
                  for (const d of extractDomainsFromUrls([u])) discoveredDomains.add(d);
                }
              }
            }
            if (typeof toolArgs.url === "string") {
              discoveredUrls.add(toolArgs.url);
              for (const d of extractDomainsFromUrls([toolArgs.url])) discoveredDomains.add(d);
            }
            if (typeof toolArgs.domain === "string") {
              discoveredDomains.add(toolArgs.domain.toLowerCase());
            }
            const tTool = Date.now();
            const dispatched = await dispatchAgentTool(toolName, toolArgs);

            trace.push({
              id: `step_${crypto.randomBytes(3).toString("hex")}`,
              phase: "tool",
              toolName,
              label: toolName.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
              status: dispatched.status,
              summary: dispatched.summary,
              durationMs: Date.now() - tTool,
              details: { args: toolArgs, result: dispatched.result },
            });

            responseParts.push({
              functionResponse: {
                name: toolName,
                response: { result: dispatched.result },
              },
            });
          }

          contents.push({ role: "user", parts: responseParts });
          continue;
        }

        const finalText = response.text ?? "";
        verdict = safeParseVerdict(finalText);
        trace.push({
          id: `step_${crypto.randomBytes(3).toString("hex")}`,
          phase: "synthesis",
          label: `Gemini Forensic Synthesis (${model})`,
          status: verdict ? "completed" : "warning",
          summary: verdict
            ? `Synthesized final verdict: ${verdict.riskScore}/100 (${scoreToRiskLevel(verdict.riskScore).toUpperCase()}).`
            : "Model response needed structured fallback.",
          durationMs: Date.now() - tAi,
        });
        break;
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Unknown Gemini error";
      engineNotice = `Gemini API request failed (${errMsg}). Check your GEMINI_API_KEY, quota, or GEMINI_MODEL in .env.`;
      trace.push({
        id: `step_${crypto.randomBytes(3).toString("hex")}`,
        phase: "synthesis",
        label: "Gemini Agent Orchestrator",
        status: "failed",
        summary: `Gemini API error: ${errMsg}`,
        durationMs: Date.now() - tAi,
      });
      engineMode = "heuristic_fallback";
    }
  }

  if (!verdict) {
    engineMode = "heuristic_fallback";
    if (payload.inputKind !== "text" && payload.mediaBase64 && !privacyReceipt.sanitizedText.trim()) {
      verdict = {
        riskScore: 45,
        confidence: 0.2,
        headline: `Unable to Inspect ${payload.inputKind === "image" ? "Screenshot" : "Voicemail Audio"} Without Gemini API`,
        summary:
          engineNotice ||
          "Multimodal screenshot and audio inspection requires an active GEMINI_API_KEY on the server.",
        scamIndicators: [
          `Unverified ${payload.inputKind} — multimodal AI analysis did not run.`,
          "Do not trust links, phone numbers, or instructions in this media until verified.",
        ],
        parentModeGuidance: {
          calmHeadline: "We could not read this image/audio yet — please be cautious.",
          doList: [
            "Check that GEMINI_API_KEY is set in .env and restart the app.",
            "Do not click any links or call numbers shown until verified.",
          ],
          dontList: [
            "Do NOT assume this message is safe.",
            "Do NOT share OTP codes, card numbers, or Emirates ID.",
          ],
        },
      };
    } else {
      verdict = await runHeuristicFallback(
        privacyReceipt.sanitizedText,
        initialUrls,
        initialDomains,
        trace
      );
    }
  }

  const allUrls = Array.from(discoveredUrls);
  const allDomains = Array.from(discoveredDomains);

  const riskLevel = scoreToRiskLevel(verdict.riskScore);
  const tDef = Date.now();
  const actionPackets = prepareDefenseActions({
    riskLevel,
    riskScore: verdict.riskScore,
    claimedBrand: verdict.claimedBrand,
    suspiciousUrl: allUrls[0],
    alreadyInteracted: payload.alreadyInteracted,
    familyModeEnabled: payload.familyModeEnabled,
    familyContactName: payload.familyContactName,
    headline: verdict.headline,
  });

  const familyGuardianTriggered = actionPackets.some(
    (p) => p.type === "family_guardian_alert"
  );

  if (actionPackets.length > 0) {
    registerActionPackets(investigationId, actionPackets);
    trace.push({
      id: `step_${crypto.randomBytes(3).toString("hex")}`,
      phase: "defense",
      toolName: "prepare_defense_actions",
      label: "Human-in-the-Loop Defense Packets",
      status: "completed",
      summary: `Prepared ${actionPackets.length} defense action packet(s) awaiting 1-click user approval.`,
      durationMs: Date.now() - tDef,
      details: { actionTypes: actionPackets.map((p) => p.type) },
    });
  }

  await appendAuditEntry({
    eventType: "investigation",
    investigationId,
    summary: `[${riskLevel.toUpperCase()} ${verdict.riskScore}/100] ${verdict.headline}`,
    metadata: {
      inputKind: payload.inputKind,
      engineMode,
      toolsExecuted: trace.filter((t) => t.phase === "tool").length,
      piiRedacted: privacyReceipt.totalRedacted,
    },
  });

  return {
    investigationId,
    timestamp,
    riskScore: verdict.riskScore,
    riskLevel,
    confidence: verdict.confidence,
    headline: verdict.headline,
    summary: verdict.summary,
    parentModeGuidance: verdict.parentModeGuidance,
    scamIndicators: verdict.scamIndicators,
    extractedEntities: {
      urls: allUrls,
      domains: allDomains,
      claimedBrand: verdict.claimedBrand,
    },
    privacyReceipt,
    trace,
    familyGuardianTriggered,
    actionPackets,
    engineMode,
    engineNotice,
  };
}
