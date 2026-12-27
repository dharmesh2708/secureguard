# SecureGuard — Functional & Technical Specification

> Concrete engineering contracts for **SecureGuard**, bridging [PLAN.md](./PLAN.md), [TECH_STACK.md](./TECH_STACK.md), and [BRANDS.md](./BRANDS.md).

---

## 1. Scope

### In Scope (Round 1 MVP)
- Multimodal scam investigation via **Text/URL**, **Screenshot Image**, and **Audio Voicemail**.
- Server-side **Local PII Redaction Gateway** executed strictly before any Gemini API call.
- Autonomous **Gemini (`@google/genai`) function-calling loop** with 6 forensic & defense tools.
- **Forensic Mode** (dark theme, full tool trace & OSINT evidence) and **Parent Mode** (accessible light theme, calm 3-bullet guidance) in **English (`en`), Arabic (`ar`), Hindi (`hi`), and Urdu (`ur`)**.
- **Human-in-the-Loop (HITL) Action Center** for approving Family Guardian alerts, bank fraud freeze/dispute drafts, cybercrime report packets, and PDPL/GDPR data-broker deletion requests.
- Timestamped **Audit Log** and **4 built-in demo presets**.

### Out of Scope (Deferred to Accelerator / Post-Round 1)
- Live WhatsApp/Telegram bot webhooks and real-time phone call interception.
- Multi-tenant user authentication / OAuth accounts and production PostgreSQL billing.
- Direct automated submission to external bank or police APIs (Round 1 drafts ready-to-send packets and supports optional webhook dispatch on approval).

---

## 2. Core Data Contracts (TypeScript)

```ts
export type InputKind = "text" | "image" | "audio";
export type SupportedLanguage = "en" | "ar" | "hi" | "ur";
export type RiskLevel = "safe" | "caution" | "high" | "critical";
export type ActionType =
  | "family_guardian_alert"
  | "bank_fraud_dispute"
  | "cybercrime_report"
  | "privacy_deletion_request";

export interface RedactionItem {
  type: "EMIRATES_ID" | "CARD_NUMBER" | "IBAN" | "OTP" | "PHONE" | "EMAIL";
  token: string;        // e.g. "[REDACTED_CARD_1]"
  maskedPreview: string; // e.g. "****-****-****-4242" (never full raw value)
}

export interface RedactionReceipt {
  totalRedacted: number;
  items: RedactionItem[];
  sanitizedText: string;
}

export interface AgentStep {
  id: string;
  phase: "privacy" | "intake" | "tool" | "synthesis" | "defense";
  toolName?: string;
  label: string;
  status: "completed" | "warning" | "failed";
  summary: string;
  durationMs: number;
  details?: Record<string, unknown>;
}

export interface DefenseActionPacket {
  id: string;
  type: ActionType;
  title: string;
  recipientLabel: string;
  subject: string;
  body: string;
  urgency: "immediate" | "recommended" | "optional";
  status: "pending_approval" | "approved" | "dismissed";
}

export interface InvestigateResponse {
  investigationId: string;
  timestamp: string;
  riskScore: number; // 0-100
  riskLevel: RiskLevel;
  confidence: number; // 0-1
  language: SupportedLanguage;
  headline: string;
  summary: string;
  parentModeGuidance: {
    calmHeadline: string;
    doList: string[];    // 2-3 clear positive actions
    dontList: string[];  // 2-3 clear things to avoid
  };
  scamIndicators: string[];
  extractedEntities: {
    urls: string[];
    domains: string[];
    claimedBrand?: string;
  };
  privacyReceipt: RedactionReceipt;
  trace: AgentStep[];
  familyGuardianTriggered: boolean;
  actionPackets: DefenseActionPacket[];
}
```

---

## 3. API Specification

### 3.1 `POST /api/investigate`
Runs PII redaction, multimodal extraction, the Gemini tool-calling loop, and defense packet generation.

- **Request Body (`application/json`):**
  ```json
  {
    "inputKind": "text | image | audio",
    "text": "Optional message text or context (max 10,000 chars)",
    "mediaBase64": "Optional base64 payload for image/audio",
    "mimeType": "image/png | image/jpeg | image/webp | audio/mpeg | audio/wav | audio/mp4 | audio/ogg | audio/webm",
    "language": "en | ar | hi | ur",
    "familyModeEnabled": true,
    "familyContactName": "Optional (e.g., 'Mom / Guardian')",
    "alreadyInteracted": false
  }
  ```
- **Validation Limits:**
  - `text`: max `10,000` characters.
  - `image`: max `5 MB` decoded; allowed MIME types `image/png`, `image/jpeg`, `image/webp`.
  - `audio`: max `10 MB` decoded; allowed MIME types `audio/mpeg`, `audio/wav`, `audio/mp4`, `audio/ogg`, `audio/webm`.
  - Must provide at least `text` or `mediaBase64`.
- **Responses:**
  - `200 OK`: `InvestigateResponse` JSON.
  - `400 Bad Request`: Zod validation error with human-readable message.
  - `500 Internal Server Error`: Safe sanitized error (never leaks API keys or raw PII).

### 3.2 `POST /api/actions/approve`
Records explicit Human-in-the-Loop approval (or dismissal) for a generated defense packet and optionally fires `FAMILY_GUARDIAN_WEBHOOK_URL` for approved family alerts.

- **Request Body:**
  ```json
  {
    "investigationId": "inv_...",
    "actionId": "act_...",
    "decision": "approved | dismissed"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "ok": true,
    "actionId": "act_...",
    "status": "approved",
    "dispatchedViaWebhook": false,
    "auditEntryId": "aud_...",
    "timestamp": "2026-12-26T21:05:00.000Z"
  }
  ```

### 3.3 `GET /api/audit`
Returns the latest 50 timestamped audit log entries (`investigation`, `pii_redacted`, `action_approved`, `action_dismissed`) with zero raw PII stored.

---

## 4. PII Redaction Specification

Executed synchronously on the server in `src/lib/privacy/redact.ts` **before** any prompt or tool argument leaves the server:

| Entity Type | Detection Rule | Replacement Token |
| :--- | :--- | :--- |
| `EMIRATES_ID` | `\b784[- ]?\d{4}[- ]?\d{7}[- ]?\d\b` | `[REDACTED_EMIRATES_ID_N]` |
| `CARD_NUMBER` | 13–19 digits (with optional spaces/dashes) passing **Luhn checksum** | `[REDACTED_CARD_N]` |
| `IBAN` | `\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b` (covers UAE `AE` 23-char IBANs) | `[REDACTED_IBAN_N]` |
| `OTP` | 4–8 digit codes adjacent to keywords (`otp`, `code`, `pin`, `passcode`, `verification`, `رمز`) | `[REDACTED_OTP_N]` |
| `EMAIL` | Standard email pattern (excluding clearly public brand support domains when needed) | `[REDACTED_EMAIL_N]` |
| `PHONE` | International / UAE phone numbers (`+971...`, `05X...`, E.164 patterns) | `[REDACTED_PHONE_N]` |

**Invariant:** Raw PII values are never sent to Gemini, never sent to OSINT APIs, and never written to the audit log.

---

## 5. Agentic Orchestrator & Tool Contracts

- **Model:** `process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"`.
- **Loop Limits:** Max `6` tool-calling turns per investigation; `8s` timeout per individual tool call; `25s` overall soft budget.
- **Tool Contracts:**

| Tool Name | Input | Output |
| :--- | :--- | :--- |
| `extract_and_expand_urls` | `{ urls: string[] }` | `{ results: [{ originalUrl, finalUrl, redirectHops, blockedBySsrf, error? }] }` |
| `inspect_domain_intel` | `{ domain: string }` | `{ domain, registeredAt?, domainAgeDays?, registrar?, hasSpf, hasDmarc, hasMx, tlsIssuer?, tlsValidTo?, riskFlags: string[] }` |
| `check_threat_feeds` | `{ url: string, domain: string }` | `{ listed: boolean, sources: string[], threatType?, details }` |
| `detect_brand_impersonation` | `{ domain: string, claimedText?: string }` | `{ isImpersonation: boolean, targetBrand?, officialDomain?, reason?, similarityScore }` |
| `trigger_family_guardian` | `{ riskScore: number, headline: string, contactName?: string }` | `{ triggered: boolean, mode: "webhook" \| "preview", summary }` |
| `prepare_defense_actions` | `{ riskLevel, claimedBrand?, suspiciousUrl?, alreadyInteracted: boolean }` | `{ packets: DefenseActionPacket[] }` |

---

## 6. Risk Scoring & Verdict Rubric

| Score | `riskLevel` | Criteria | Default Behavior |
| :--- | :--- | :--- | :--- |
| **0–24** | `safe` | Official verified domain, valid DNS/TLS, no urgency/impersonation signals | Reassuring verdict; no defense packets needed |
| **25–49** | `caution` | Unverified sender, minor anomalies, or insufficient evidence | Advise independent verification; optional monitoring |
| **50–74** | `high` | Newly registered domain, suspicious redirect, or social-engineering cues | Strong warning + draft defense/reporting packets |
| **75–100** | `critical` | Confirmed threat-feed hit, brand typosquatting, or active credential/OTP theft | Urgent warning + **Family Guardian Alert** + full recovery packets |

---

## 7. Multilingual & Parent Mode Specification

- **Supported Languages:** `en` (English), `ar` (Arabic — `dir="rtl"`), `hi` (Hindi), `ur` (Urdu — `dir="rtl"`).
- **Forensic Mode (Default):** Shows full risk score gauge, Privacy Shield redaction log, interactive step-by-step Agent Trace with raw OSINT evidence, and HITL Action Center.
- **Parent Mode (`data-mode="parent"`):**
  - Switches to accessible warm-light theme (`#F8FAFC` canvas, `18px+` body, `30px` verdict headline).
  - Hides technical DNS/RDAP/JSON details behind an optional *"Show technical details"* toggle.
  - Highlights `calmHeadline`, **What To Do (`doList`)**, **What NOT To Do (`dontList`)**, and a single prominent **Notify Family Guardian** button.

---

## 8. Security & Resilience Rules

1. **SSRF Guard (`urlExpander.ts`):** Before every HTTP hop, resolve hostname via `dns/promises` and reject `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7`, and non-`http(s):` protocols.
2. **Graceful Degradation:** If RDAP, TLS, or URLhaus times out or is unreachable, the tool returns `{ status: "warning", error: "..." }` so the Gemini agent completes the investigation using remaining signals instead of crashing.
3. **No Auto-Send:** Every external action starts in `pending_approval` and transitions only via `/api/actions/approve`.

---

## 9. Acceptance Criteria (Definition of Done)

- [ ] **Privacy:** Unit tests verify Emirates ID, Luhn card, IBAN, OTP, email, and phone redaction; zero raw PII appears in Gemini prompt payloads or audit logs.
- [ ] **OSINT Accuracy:** Unit tests verify SSRF blocking on private IPs and brand-impersonation detection on UAE & global lookalike domains (e.g., `emiratespost-fee-pay.xyz`).
- [ ] **End-to-End Agent Loop:** All 4 built-in demo presets complete cleanly via `/api/investigate`, triggering at least 2 real tools on scam links and returning valid structured verdicts.
- [ ] **Multimodal:** Uploading a screenshot image and an audio clip both produce accurate investigations.
- [ ] **Parent Mode & RTL:** Switching to Parent Mode and selecting Arabic (`ar`) or Urdu (`ur`) renders clean RTL typography with legible contrast.
- [ ] **HITL & Audit:** Approving a defense packet updates its status and appends a verifiable entry to `/api/audit`.
- [ ] **Build:** `npm run test` and `npm run build` pass with zero TypeScript or lint errors.
