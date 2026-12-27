# SecureGuard — Development, Runtime & Submission Process

> Operational playbook for building, verifying, running, and submitting **SecureGuard** to the **Create AI Agents Championship** (aligned with [PLAN.md](./PLAN.md), [TECH_STACK.md](./TECH_STACK.md), [BRANDS.md](./BRANDS.md), and [SPEC.md](./SPEC.md)).

---

## 1. Runtime Execution Process (End-to-End Agent Flow)

Every investigation follows a strict, deterministic safety-first pipeline:

```mermaid
flowchart TD
    A["1. User Intake (Text / Screenshot / Audio)"] --> B["2. Schema & Media Validation (Zod + Size/MIME)"]
    B --> C["3. Local PII Redaction Gateway (Pre-LLM)"]
    C --> D["4. Gemini Multimodal & Tool-Calling Loop (Max 6 turns)"]
    D --> E["5a. extract_and_expand_urls (SSRF-Safe)"]
    D --> F["5b. inspect_domain_intel (RDAP / DNS / TLS)"]
    D --> G["5c. check_threat_feeds (URLhaus / Safe Browsing)"]
    D --> H["5d. detect_brand_impersonation (UAE + Global)"]
    E & F & G & H --> I["6. Verdict Synthesis + Risk Score (0-100) + Multilingual Parent Mode"]
    I --> J{"Risk >= 75 or Exposed?"}
    J -- Yes --> K["7. Prepare Defense Packets & Family Guardian Alert (Pending Approval)"]
    J -- No --> L["7. Display Reassuring Verdict"]
    K --> M["8. Human-in-the-Loop 1-Click Approval (/api/actions/approve)"]
    M --> N["9. Immutable Audit Log (/api/audit)"]
    L --> N
```

### Step-by-Step Guarantees
1. **Validation First:** Reject oversized files (>5 MB image / >10 MB audio) or unsupported MIME types before touching memory or APIs.
2. **Zero Raw PII to External APIs:** `redact.ts` strips Emirates IDs, Luhn cards, IBANs, OTPs, phones, and emails *before* Gemini or OSINT tools see any text.
3. **Graceful Tool Resilience:** Every OSINT tool runs with an `8s` timeout. If an external service is slow or offline, it logs a `warning` step and the agent continues with remaining signals.
4. **Explicit Human Approval:** No family alert webhook, bank dispute email, cybercrime report, or PDPL/GDPR deletion request is dispatched without explicit user confirmation.

---

## 2. Solo Development Process (Build & Verify Loop)

Work sequentially through the 4 phases in [PLAN.md](./PLAN.md), verifying each gate before moving on:

### Phase 1 — Scaffold, Privacy & OSINT Tools
1. Initialize Next.js (App Router, TypeScript, Tailwind) and install `@google/genai`, `zod`, `lucide-react`, `vitest`.
2. Implement `src/lib/privacy/redact.ts` + unit tests (`tests/redact.test.ts`).
3. Implement OSINT tools (`urlExpander.ts`, `domainIntel.ts`, `threatFeeds.ts`, `impersonation.ts`, `defensePackets.ts`) + unit tests (`tests/impersonation.test.ts`, SSRF checks).
4. **Gate:** `npm run test` passes 100%.

### Phase 2 — Gemini Agent Orchestrator & API Routes
1. Implement `src/lib/gemini/client.ts` and `src/lib/gemini/orchestrator.ts` (function-calling loop + trace recording + structured JSON verdict).
2. Implement `POST /api/investigate`, `POST /api/actions/approve`, and `GET /api/audit`.
3. Add 4 realistic demo presets (`src/lib/demo/presets.ts`).
4. **Gate:** All 4 demo presets return accurate risk scores, real tool traces, and zero PII leakage.

### Phase 3 — Frontend Workspace, Theme & Parent Mode
1. Apply color tokens and fonts from [BRANDS.md](./BRANDS.md) (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`, `IBM Plex Sans Arabic`, `Noto Sans Devanagari`).
2. Build `IntakePanel`, `PrivacyShieldBadge`, `AgentTrace`, `VerdictCard` (Forensic + Parent Mode + `en`/`ar`/`hi`/`ur` RTL), `ActionCenter`, and `AuditLogDrawer`.
3. **Gate:** `npm run lint && npm run build` pass with zero errors; manual walkthrough of text, image, audio, Parent Mode, RTL Arabic, and HITL approval succeeds.

### Phase 4 — Benchmark, Deploy & Submission Kit
1. Run the evaluation benchmark (see Section 3).
2. Deploy to Vercel with `GEMINI_API_KEY` configured in project secrets.
3. Finalize Pitch Deck + 2–3 minute Demo Video.

---

## 3. Evaluation & QA Process

Before recording your demo or submitting, run a repeatable quality check:

1. **Privacy Leakage Audit:** Inspect server logs and mocked Gemini request payloads with synthetic Emirates IDs, Luhn test cards, IBANs, and OTPs—confirm **0 raw matches** leave the server.
2. **SSRF Security Check:** Pass `http://127.0.0.1`, `http://169.254.169.254`, and `http://192.168.1.1` into `urlExpander`—confirm all are blocked immediately.
3. **Accuracy Benchmark (15–20 Test Cases):**
   - ~10 realistic scam samples (UAE courier SMS, bank OTP WhatsApp, crypto/job lure, voice-note script, lookalike domain).
   - ~5–10 legitimate messages (official bank alert, real delivery notification, normal family message).
   - Record **True Positive Rate**, **False Positive Rate**, and **Average Latency**—include these real metrics in your Pitch Deck.

---

## 4. Championship Submission Process (Dec 2026 – May 2027)

### Immediate (Late Dec 2026 – Early Jan 2027)
- [ ] **Register on the Official Portal:** Sign up at [dubaichamberdigital.com/en/create-ai-agents](https://www.dubaichamberdigital.com/en/create-ai-agents) under **Best Personal AI Agent** (Solo) and verify the exact January 2027 submission cutoff date.
- [ ] **Review Official Guidelines & Digital Academy:** Check any updated submission templates or video length limits in the participant portal.

### Round 1 Submission Package (January 2027)
- [ ] **Live Deployed MVP URL:** Public Vercel URL with 1-click Demo Presets ready for judges.
- [ ] **Pitch Deck (10–12 Slides):**
  1. Title & Hook (*SecureGuard — Your Autonomous Scam & Identity Bodyguard*)
  2. The Problem (AI-era scam surge targeting families & seniors in UAE + globally)
  3. Why Existing Tools Fail (passive filters vs. autonomous investigation + defense)
  4. Solution & Architecture (Local PII Redaction → Gemini Agent Tools → HITL Defense)
  5. Live Demo Highlights (Forensic Trace + Parent Mode EN/AR/HI/UR + Family Guardian)
  6. Privacy & Security Guardrails (zero raw PII to LLM, SSRF protection, audit log)
  7. Evaluation Results (benchmark precision/recall & latency)
  8. Business Model & Scalability (B2C Family Plan + B2B2C Banks/Telecoms/Insurers)
  9. Solo Builder Execution & Roadmap to May 2027 Dubai Grand Final
- [ ] **2–3 Minute Demo Video:**
  - *0:00–0:30:* The hook (a parent receives a fake Emirates Post / bank WhatsApp message).
  - *0:30–1:45:* Live app run—drop screenshot/message, show **Privacy Shield redacting PII**, watch **live OSINT tools** catch the lookalike domain & fresh registration, switch to **Parent Mode (Arabic/English)**.
  - *1:45–2:30:* Show **Family Guardian Alert** + 1-click **HITL approval** for Bank Freeze / eCrime Report + **Audit Log**.

### Post-Selection Milestones (Jan – May 2027)
- **Jan–Mar 2027 (Tech Accelerator — 24 Semi-Finalists):** Add live WhatsApp/Telegram forwarding bridge, persistent Postgres/Supabase backend, and real user pilot metrics.
- **May 2027 (Grand Final in Dubai — 12 Finalists):** Live on-stage end-to-end demonstration of SecureGuard neutralizing a real-time scam attempt.
