# SecureGuard — Autonomous Scam & Identity Bodyguard Agent

> **Competition:** Create AI Agents Championship (Dubai Chamber of Digital Economy)
> **Category:** Best Personal AI Agent
> **Team:** Solo Builder
> **Stack:** Next.js (App Router, TypeScript, Tailwind CSS) + Google Gemini (`@google/genai`)

---

## 1. Executive Summary

**SecureGuard** is a privacy-first, autonomous personal AI agent that protects everyday users—especially aging parents and families—from modern AI-powered scams (phishing links, WhatsApp/SMS impersonation, fraudulent invoices, and scam voice calls).

Unlike passive spam filters or simple LLM chatbots that merely warn *"this looks suspicious,"* SecureGuard executes a **full autonomous investigation and defense lifecycle**:
1. **Protects Privacy First:** Locally redacts sensitive PII (Emirates IDs, credit cards, IBANs, OTPs, phone numbers) *before* any data touches an LLM.
2. **Investigates with Real Tools:** Autonomously expands shortened URLs, checks live domain registration age (RDAP/WHOIS), inspects DNS/TLS certificates, queries threat-intelligence feeds, and detects brand impersonation/typosquatting.
3. **Intervenes Before Loss:** Explains threats in calm, jargon-free language (**Parent Mode** in English, Arabic, Hindi, or Urdu) and triggers a **Family Guardian Alert** on high-risk incidents.
4. **Executes Post-Exposure Defense (Human-in-the-Loop):** If the user already clicked or shared data, autonomously prepares 1-click recovery packets—bank fraud freeze/dispute emails, cybercrime reports (e.g., Dubai Police eCrime format), and PDPL/GDPR data-broker deletion requests—logged in an immutable audit trail.

---

## 2. Alignment with Championship Judging Criteria

| Judging Pillar | How SecureGuard Delivers |
| :--- | :--- |
| **Real-World Problem & Impact** | Addresses the global surge in authorized push-payment (APP) fraud, WhatsApp/SMS impersonation, and senior-targeted scams—high relevance in Dubai/UAE and worldwide. |
| **True Agentic Capabilities** | Autonomous multi-step reasoning via Gemini function calling: dynamic tool selection, live OSINT forensics, iterative evidence synthesis, escalation, and action-packet generation. |
| **Data Security & Privacy** | Built-in server-side **Local PII Redaction Gateway** (zero raw PII sent to external LLMs), strict SSRF-safe URL inspection, human-in-the-loop approval gates, and full audit logging. |
| **Commercial Scalability** | Dual path: **B2C** freemium family protection plan + **B2B2C** white-label/API partnerships with banks, telecom operators (e.g., e&, du), and insurers to reduce fraud losses. |
| **Live Demo Impact** | Visually compelling real-time trace: drop a fake bank/courier screenshot → watch PII get redacted live → watch tools execute → see Family Alert + 1-click defense packets generated. |

---

## 3. System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                     Next.js Frontend (App Router)                    │
│  • Multimodal Intake (Text / Screenshot / Audio Voicemail)           │
│  • Live Agent Execution Trace & Privacy Shield Drawer                │
│  • Forensic View <-> Simple "Parent Mode" (EN / AR / HI / UR)        │
│  • Human-in-the-Loop Action Center & Immutable Audit Log             │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ POST /api/investigate
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│               1. Local PII Redaction Gateway (Pre-LLM)               │
│  • Strips Emirates IDs, Cards, IBANs, OTPs, Emails, Phone Numbers    │
│  • Replaces with reversible local tokens ([REDACTED_CARD_1])         │
│  • Emits Privacy Shield receipt to UI                                │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ Sanitized payload + media
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│         2. Gemini Agentic Orchestrator (@google/genai)               │
│  • Multimodal extraction (text, vision OCR, native audio analysis)   │
│  • Multi-turn tool-calling loop with max-step & timeout guardrails   │
│  • Structured final verdict + plain-language + multilingual output   │
└──────────┬──────────┬──────────┬──────────┬──────────┬───────────────┘
           │          │          │          │          │
           ▼          ▼          ▼          ▼          ▼
     [expand_urls] [domain]  [threats]  [imperson.] [actions]
      SSRF-safe    RDAP/DNS   URLhaus /  UAE+Global  Family Alert &
      redirect     /TLS cert  PhishTank  brand spoof Defense Packets
      tracer       inspector  feeds      detector    (HITL gated)
```

---

## 4. Core Features & Agent Tools

### 4.1 Local PII Redaction Gateway (`src/lib/privacy/redact.ts`)
- Runs strictly on the server *before* calling Gemini.
- Detects and masks:
  - UAE Emirates ID (`784-YYYY-NNNNNNN-C`)
  - Credit/Debit card numbers (Luhn-validated 13–19 digits)
  - IBANs (UAE `AE...` and international)
  - 4–8 digit OTP / verification codes in context
  - Phone numbers & personal email addresses
- Logs exact redaction counts & types (never raw values) to the **Privacy Shield Log**.

### 4.2 Agentic Tools (`src/lib/tools/`)
1. **`extract_and_expand_urls`**: Extracts URLs from text, safely follows HTTP redirect chains (`HEAD`/`GET` with SSRF protection blocking private IP ranges, no JS execution, strict timeout) to reveal the true final destination.
2. **`inspect_domain_intel`**: Performs live RDAP/WHOIS domain-age lookup (flags newly registered domains < 30 days), DNS record checks (A, MX, SPF/DMARC), and TLS/SSL certificate issuer/validity inspection.
3. **`check_threat_feeds`**: Queries live threat intelligence (URLhaus API + optional Google Safe Browsing / VirusTotal via env keys, with graceful fallback).
4. **`detect_brand_impersonation`**: Compares extracted domains and sender claims against a curated registry of UAE & global high-target brands (Emirates NBD, ADCB, FAB, Mashreq, Emirates Post, Aramex, DHL, Dubai Police, RTA, DEWA, e&, du, Amazon, PayPal, Apple, Microsoft) using Levenshtein distance, homoglyph detection, and suspicious TLD/subdomain scoring.
5. **`trigger_family_guardian`**: When risk score >= threshold (e.g., 75/100) and Family Mode is active, dispatches (or simulates via webhook/email preview) an urgent plain-language alert to the designated family contact.
6. **`prepare_defense_actions`**: Generates tailored, ready-to-approve action packets based on exposure level:
   - **Bank Fraud Freeze & Dispute Email**
   - **Official Cybercrime Report Packet** (formatted for Dubai Police eCrime / general cybercrime portals)
   - **PDPL / GDPR Data-Broker Deletion Request**

### 4.3 Safety & Guardrails
- **Human-in-the-Loop (HITL):** No external email, report, or deletion request is ever dispatched automatically without explicit 1-click user approval.
- **SSRF & Sandbox Hardening:** URL inspection strictly blocks `localhost`, RFC1918 private IPs, and link-local metadata endpoints.
- **Step & Token Budgets:** Agent loop capped at max 6 tool-calling iterations with graceful degradation if an external OSINT API times out.
- **Immutable Audit Log:** Every investigation, PII redaction event, tool call, and approved action is timestamped and inspectable.

---

## 5. UI / UX Design

- **Clean Trust-First Aesthetic:** Deep navy/slate security theme with high-contrast risk badges (`Safe`, `Caution`, `High Risk`, `Critical Scam`).
- **Multimodal Input Panel:**
  - Tabs for **Paste Message / Link**, **Upload Screenshot**, and **Upload Voicemail Audio**.
  - **One-Click Demo Presets** for instant testing & video demos:
    1. *Fake Emirates Post Customs Fee SMS* (shortened link + typosquatted domain + PII)
    2. *Urgent Bank Account Freeze WhatsApp* (brand impersonation + OTP trap)
    3. *Suspicious Job/Crypto Offer Message* (newly registered domain + social engineering)
    4. *Legitimate Official Notification* (negative control proving low false positives)
- **Live Agent Trace Panel:** Real-time step timeline showing each phase (`PII Redacted` → `URL Expanded` → `Domain Age Checked` → `Impersonation Detected` → `Defense Packets Ready`).
- **Parent Mode & Language Switcher:** Toggle between **Forensic Detail** and **Simple Parent Mode** (large typography, calm 3-bullet "Do / Don't" checklist) in **English, Arabic (RTL supported), Hindi, or Urdu**.
- **Action & Recovery Center:** Interactive cards for Family Guardian Alert, Bank Freeze Draft, eCrime Report, and PDPL/GDPR Opt-Out with **Approve & Copy / Download / Send** buttons.

---

## 6. Proposed Directory Structure

```text
ai_solution/
├── PLAN.md
├── .env.local.example
├── package.json
├── next.config.ts
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                    # Main SecureGuard Workspace
│   │   └── api/
│   │       ├── investigate/route.ts    # Main agent endpoint (multimodal + tool loop)
│   │       └── actions/approve/route.ts # HITL action approval & audit logger
│   ├── components/
│   │   ├── IntakePanel.tsx             # Text, Screenshot, Audio + Demo Presets
│   │   ├── AgentTrace.tsx              # Live step-by-step tool execution timeline
│   │   ├── VerdictCard.tsx             # Forensic View + Parent Mode + Language switcher
│   │   ├── PrivacyShieldBadge.tsx      # Live PII redaction log
│   │   ├── ActionCenter.tsx            # 1-Click HITL defense & recovery packets
│   │   └── AuditLogDrawer.tsx          # Timestamped audit trail
│   ├── lib/
│   │   ├── gemini/
│   │   │   ├── client.ts               # @google/genai client setup
│   │   │   └── orchestrator.ts         # Multi-step function-calling agent loop
│   │   ├── privacy/
│   │   │   └── redact.ts               # Local PII redaction & restoration engine
│   │   ├── tools/
│   │   │   ├── index.ts                # Tool schemas & dispatcher
│   │   │   ├── urlExpander.ts          # SSRF-safe redirect tracer
│   │   │   ├── domainIntel.ts          # RDAP/WHOIS, DNS, TLS inspection
│   │   │   ├── threatFeeds.ts          # URLhaus / threat-intel lookup
│   │   │   ├── impersonation.ts        # UAE & global brand lookalike detector
│   │   │   └── defensePackets.ts       # Family alert + recovery packet generator
│   │   ├── audit/
│   │   │   └── store.ts                # Audit log persistence (local JSON/SQLite)
│   │   └── demo/
│   │       └── presets.ts              # Realistic UAE & global demo scenarios
│   └── types/
│       └── agent.ts                    # Shared TypeScript interfaces
└── tests/
    ├── redact.test.ts                  # Unit tests for PII redaction
    └── impersonation.test.ts           # Unit tests for brand spoofing detection
```

---

## 7. Phased Implementation Roadmap (Target: January 2027 Submission)

### Phase 1: Project Scaffold, Privacy Gateway & Core OSINT Tools
- Initialize Next.js (App Router, TypeScript, Tailwind CSS) and install `@google/genai`, `lucide-react`, `zod`.
- Build and unit-test `redact.ts` (Emirates ID, cards, IBANs, OTPs, phones, emails).
- Implement real server-side tools: `urlExpander.ts` (SSRF-safe), `domainIntel.ts` (RDAP/DNS/TLS), `threatFeeds.ts`, `impersonation.ts`, and `defensePackets.ts`.
- **Verification:** Unit tests pass; tools return real live intelligence on test URLs/domains.

### Phase 2: Gemini Multimodal Agent Orchestrator
- Implement `orchestrator.ts` using `@google/genai` with function calling, multimodal input (text + image base64 + audio base64), structured JSON output, and full execution trace logging.
- Build `/api/investigate` and `/api/actions/approve` API routes.
- **Verification:** End-to-end API test with all 4 demo presets confirms accurate risk scoring, multi-tool invocation, and zero PII leakage to Gemini.

### Phase 3: Frontend Dashboard, Parent Mode & HITL Action Center
- Build the complete UI: `IntakePanel`, `PrivacyShieldBadge`, `AgentTrace`, `VerdictCard` (with Parent Mode + EN/AR/HI/UR support including RTL for Arabic), `ActionCenter`, and `AuditLogDrawer`.
- Polish responsive layout and smooth loading/step-progression states for live demos.
- **Verification:** `npm run build` succeeds cleanly; full browser walkthrough of text, screenshot, and audio flows works end-to-end.

### Phase 4: Evaluation Benchmark & Competition Submission Kit
- Create an evaluation test suite of 15–20 labeled scam vs. legitimate messages to report real precision/recall metrics in the pitch deck.
- Deploy live MVP (Vercel).
- Produce Round 1 deliverables:
  - **Pitch Deck** (Problem, Why Now, Live Agent Architecture, Privacy & Guardrails, Evaluation Metrics, Business Model, Roadmap to May 2027 Dubai Final).
  - **2–3 Minute Demo Video Script** showcasing the end-to-end live flow.

---

## 8. Post-Round-1 Vision (Accelerator → May 2027 Grand Final)

If shortlisted for the 24-team Tech Accelerator (Jan–Mar 2027) and 12-team Grand Final (May 2027):
- **WhatsApp & Telegram Bot Bridge:** Forward any suspicious message directly inside WhatsApp/Telegram to SecureGuard for instant family-protected analysis.
- **Real-Time Call / Voice-Clone Screening:** Audio deepfake & scam-script detection companion.
- **Automated Takedown & Regulator APIs:** Direct submission hooks for abuse registrars, telecom spam reporting, and bank fraud desks.
- **Dubai Incorporation & Partnerships:** Establish Dubai entity and pilot B2B2C integration with UAE fintechs, banks, and telecom providers.
