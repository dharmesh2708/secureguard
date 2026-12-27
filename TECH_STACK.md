# SecureGuard — Tech Stack Specification

> Aligned with [PLAN.md](./PLAN.md) for a rapid, competition-grade solo MVP built for the **Create AI Agents Championship (Best Personal AI Agent)**.

---

## 1. Core Stack Overview

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router)** | Full-stack TypeScript web app + server-side API routes in a single repo |
| **UI Library** | **React 19** | Interactive client workspace, live agent trace, Parent Mode, HITL action center |
| **Language** | **TypeScript (Strict Mode)** | End-to-end type safety across tool schemas, API routes, and UI state |
| **Runtime** | **Node.js 20+ LTS** | Server-side OSINT networking (`dns/promises`, `tls`, `fetch`) and PII redaction |
| **AI SDK & Model** | **Google GenAI SDK (`@google/genai`)** + **Gemini 3.5 Flash Lite** | Native multimodal intake (text, screenshots, audio voicemails), function calling, structured JSON output |
| **Styling** | **Tailwind CSS** | Rapid responsive UI, dark security theme, built-in RTL support (`dir="rtl"`) for Arabic |
| **Icons** | **Lucide React (`lucide-react`)** | Crisp security, timeline, and status iconography |
| **Validation** | **Zod (`zod`)** | Runtime validation of API payloads, tool arguments, and structured LLM verdicts |
| **Testing** | **Vitest (`vitest`)** | Fast unit tests for PII redaction, impersonation detection, SSRF guards, and evaluation benchmarks |
| **Deployment** | **Vercel** | Zero-config deployment for Next.js App Router + environment secret management |

---

## 2. AI & Agentic Layer

- **SDK:** `@google/genai` (official current Google GenAI TypeScript SDK).
- **Primary Model:** `gemini-3.5-flash-lite`
  - **Why:** Fast latency for multi-turn tool calling (critical for a snappy live stage demo), native multimodal understanding (reads WhatsApp/SMS screenshots and analyzes scam voicemail audio without needing separate OCR or Whisper pipelines), strong multilingual fluency (English, Arabic, Hindi, Urdu), and cost-efficient for solo development.
- **Optional Deep-Analysis Model:** `gemini-2.5-pro` (configurable via env var for complex forensic synthesis or Accelerator phase).
- **Agentic Pattern:** Custom lightweight **ReAct / Function-Calling Orchestrator** in `src/lib/gemini/orchestrator.ts` (no heavy framework lock-in).
  - Enforces a max tool-call budget (e.g., 6 iterations) and per-tool timeouts.
  - Emits structured step-by-step trace events (`stepId`, `tool`, `status`, `summary`, `durationMs`) directly to the UI.

---

## 3. Privacy, Security & Guardrails Stack

| Component | Implementation | Details |
| :--- | :--- | :--- |
| **Local PII Redaction Gateway** | Pure TypeScript (`src/lib/privacy/redact.ts`) | Runs server-side *before* any Gemini call. Masks Emirates IDs (`784-...`), Luhn-validated credit/debit cards, IBANs, OTP codes, phone numbers, and emails into reversible tokens. |
| **SSRF Protection** | Pure TypeScript + Node `dns/promises` | Blocks loopback (`127.0.0.0/8`, `::1`), RFC1918 private networks (`10.x`, `172.16.x`, `192.168.x`), and cloud metadata IPs (`169.254.169.254`) before following any user-supplied URL. |
| **Human-in-the-Loop (HITL)** | Explicit API Approval Gate (`/api/actions/approve`) | External defense actions (Family Guardian alert, bank dispute, eCrime report, PDPL/GDPR deletion request) are drafted only and require 1-click user confirmation. |
| **Input Limits** | Next.js API Route Guards + Zod | Caps file upload sizes (images/audio) and sanitizes MIME types before processing. |

---

## 4. OSINT & Forensic Tools (Zero-Bloat Node.js)

Rather than relying on fragile third-party scraping packages, core forensic tools use **built-in Node.js modules** + open standards:

1. **URL Redirect Expander (`urlExpander.ts`)**
   - Uses native `fetch` with `redirect: "manual"`, max 5 hops, 4s timeout, and SSRF IP validation on every hop.
2. **Domain & Certificate Inspector (`domainIntel.ts`)**
   - **RDAP (Registration Data Access Protocol):** Standard HTTPS JSON lookup (`rdap.org` / IANA bootstrap) for live domain creation date and registrar (no flaky raw port-43 WHOIS sockets).
   - **DNS:** Node built-in `dns/promises` (`resolve4`, `resolveMx`, `resolveTxt` for SPF/DMARC).
   - **TLS/SSL:** Node built-in `tls.connect` to inspect certificate issuer, subject CN/SANs, and validity dates.
3. **Threat Intelligence (`threatFeeds.ts`)**
   - **URLhaus API** (abuse.ch — free, no key required for basic URL/host lookup).
   - **Optional Enrichments:** Google Safe Browsing API & VirusTotal API (automatically enabled if API keys are present in `.env.local`, with graceful fallback when absent).
4. **Brand Impersonation Detector (`impersonation.ts`)**
   - Pure TypeScript Levenshtein distance, homoglyph/punycode normalization, and subdomain-spoofing checks against a curated list of UAE & global high-target brands (Emirates NBD, ADCB, FAB, Mashreq, Emirates Post, Aramex, DHL, Dubai Police, RTA, DEWA, e&, du, Amazon, PayPal, Apple, Microsoft).

---

## 5. Persistence & Audit Logging

- **Solo MVP (Round 1):** Lightweight JSON file / in-memory store (`src/lib/audit/store.ts`) behind a clean repository interface—zero database setup friction, works seamlessly locally and in demo deployments.
- **Accelerator / Production Upgrade (Jan–May 2027):** Drop-in adapter for **PostgreSQL (Supabase or Neon)** with row-level security for multi-user Family Guardian accounts and persistent audit history.

---

## 6. Environment Variables (`.env.local`)

Only **`GEMINI_API_KEY`** is strictly required to run the full MVP.

```env
# Required
GEMINI_API_KEY=your_gemini_api_key_here

# Optional — Model Override (defaults to gemini-3.5-flash-lite)
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional — Additional Live Threat Intel Feeds
GOOGLE_SAFE_BROWSING_API_KEY=
VIRUSTOTAL_API_KEY=

# Optional — Family Guardian Webhook (e.g., Slack/Discord/Zapier/Email webhook for live demo)
FAMILY_GUARDIAN_WEBHOOK_URL=
```

---

## 7. Package Dependencies (Minimal & Clean)

### Production Dependencies
- `next`, `react`, `react-dom` — App framework & UI
- `@google/genai` — Official Google Gemini SDK
- `zod` — Schema & payload validation
- `lucide-react` — UI icons

### Development Dependencies
- `typescript`, `@types/node`, `@types/react`, `@types/react-dom`
- `tailwindcss`, `@tailwindcss/postcss`
- `vitest` — Unit & evaluation testing
- `eslint`, `eslint-config-next`

---

## 8. Why This Stack Fits a Solo Championship Build

1. **Single-Language Velocity:** 100% TypeScript frontend + backend eliminates Python/Node glue code and deployment headaches.
2. **True Native Multimodal:** Gemini handles text, screenshot OCR, and scam voicemail audio in one SDK—cutting 3 separate services down to 1.
3. **Real Live Forensics Without Paid APIs:** Node's `dns/promises`, `tls`, RDAP, and URLhaus deliver genuine real-time intelligence at \$0 infra cost.
4. **Stage-Ready Polish:** Next.js + Tailwind + Vercel gives you a fast, public URL for judges to test directly alongside your pitch deck and demo video.
