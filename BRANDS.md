# SecureGuard — Brand, Color & Theme Guidelines

> Visual identity, color system, typography, and theme tokens for **SecureGuard** (*Autonomous Scam & Identity Bodyguard*).

---

## 1. Brand Identity

- **Name:** **SecureGuard**
  - Clear, globally recognizable personal security & digital-bodyguard identity.
- **Tagline:** *Your Autonomous Scam & Identity Bodyguard.*
- **Brand Personality:** Calm, authoritative, protective, and human.
  - **Do:** Feel like a modern private-banking security vault paired with a caring family guardian.
  - **Don't:** Use cliché "Matrix hacker green," alarmist flashing red popups, or cluttered SOC dashboards that overwhelm non-technical users.

### Dual-Theme Philosophy
SecureGuard adapts to who is looking at the screen:
1. **Forensic Mode (Default Dark Theme):** Deep midnight-slate workspace for sharp tool traces, URL forensics, PII redaction logs, and live stage demos.
2. **Parent Mode (Accessible Light Theme):** High-contrast warm alabaster surface, oversized typography (`18px+` base), calm 3-bullet "Do / Don't" guidance, and zero security jargon.

---

## 2. Color Palette

### 2.1 Core Brand & Accent Colors

| Token | Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| `--brand-primary` | **Aegis Teal** | `#0EA5A4` | Primary CTAs, brand shield, active focus rings |
| `--brand-primary-hover` | **Bright Teal** | `#14B8A6` | Hover/active states on primary buttons |
| `--brand-secondary` | **Dubai Sand Gold** | `#D97706` | Family Guardian badges, subtle warm heritage accent |
| `--privacy-accent` | **Vault Cyan** | `#38BDF8` | Privacy Shield badges & `[REDACTED_*]` PII chips |

### 2.2 Forensic Mode Surfaces (Dark Theme)

| Token | Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | **Midnight Slate** | `#0B1120` | Page background |
| `--bg-surface` | **Obsidian Card** | `#111827` | Primary cards, panels, intake box |
| `--bg-elevated` | **Steel Slate** | `#1E293B` | Hover rows, active tabs, dropdowns |
| `--border-subtle` | **Slate Hairline** | `#1F2937` | Card & divider borders |
| `--text-primary` | **Crisp Ice** | `#F8FAFC` | Headings & primary copy |
| `--text-secondary` | **Cool Silver** | `#94A3B8` | Supporting labels & metadata |
| `--text-muted` | **Muted Slate** | `#64748B` | Timestamps & subtle hints |

### 2.3 Parent Mode Surfaces (Accessible Light Theme)

| Token | Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | **Warm Alabaster** | `#F8FAFC` | Calm, glare-free page background |
| `--bg-surface` | **Pure White** | `#FFFFFF` | Verdict & guidance cards |
| `--bg-elevated` | **Soft Mist** | `#F1F5F9` | Highlighted "Do / Don't" boxes |
| `--border-subtle` | **Clean Border** | `#CBD5E1` | Clear high-visibility card outlines |
| `--text-primary` | **Deep Ink** | `#0F172A` | High-contrast readable text (WCAG AAA) |
| `--text-secondary` | **Slate Gray** | `#334155` | Supporting instructions |

### 2.4 Semantic Risk & Verdict Colors

| Risk Level | Foreground Hex | Soft Tint Background | Border Hex | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Safe** | `#10B981` (Emerald) | `rgba(16, 185, 129, 0.12)` | `rgba(16, 185, 129, 0.35)` | Verified / no scam indicators found |
| **Caution** | `#F59E0B` (Amber) | `rgba(245, 158, 11, 0.12)` | `rgba(245, 158, 11, 0.35)` | Unverified sender or minor anomalies |
| **High Risk** | `#F97316` (Orange) | `rgba(249, 115, 22, 0.12)` | `rgba(249, 115, 22, 0.35)` | Strong phishing/impersonation signals |
| **Critical Scam** | `#EF4444` (Crimson) | `rgba(239, 68, 68, 0.14)` | `rgba(239, 68, 68, 0.40)` | Confirmed scam + Family Guardian alert |

---

## 3. Typography & Multilingual Fonts

All fonts load via `next/font/google` for zero layout shift and fast performance.

| Role | Font Family | Weights | Usage |
| :--- | :--- | :--- | :--- |
| **Display / Headings** | **Plus Jakarta Sans** | `600`, `700`, `800` | App title, section headers, risk verdicts |
| **UI / Body (Latin)** | **Inter** | `400`, `500`, `600` | Body copy, forms, action cards, Parent Mode |
| **Forensic / Code** | **JetBrains Mono** | `400`, `500` | URLs, domains, DNS/SSL data, `[REDACTED_ID_1]` chips, audit IDs |
| **Arabic & Urdu (RTL)** | **IBM Plex Sans Arabic** | `400`, `500`, `600`, `700` | Native Arabic & Urdu verdicts (`dir="rtl"`) |
| **Hindi (Devanagari)** | **Noto Sans Devanagari** | `400`, `500`, `600`, `700` | Native Hindi verdicts and Parent Mode tips |

### Type Scale

| Element | Forensic Mode | Parent Mode (Accessible) |
| :--- | :--- | :--- |
| **Verdict Headline** | `24px` (`1.5rem`, bold) | `30px` (`1.875rem`, extrabold) |
| **Section Title** | `18px` (`1.125rem`, semibold) | `22px` (`1.375rem`, bold) |
| **Body Copy** | `14px–15px` (`line-height: 1.5`) | `18px` (`1.125rem`, `line-height: 1.65`) |
| **Forensic / Mono** | `12px–13px` (`JetBrains Mono`) | Hidden by default (expandable) |

---

## 4. Logo, Icons & Shape System

- **Logo Mark:** Geometric shield enclosing a subtle checkmark/pulse node rendered in **Aegis Teal (`#0EA5A4`)** with a soft radial glow on dark surfaces.
- **Iconography:** `lucide-react` with a consistent `1.75px` stroke weight (`ShieldCheck`, `ShieldAlert`, `Lock`, `EyeOff`, `Globe`, `Users`, `FileWarning`, `CheckCircle2`).
- **Border Radius:**
  - Cards & Panels: `12px` (`rounded-xl`)
  - Buttons & Inputs: `8px` (`rounded-lg`)
  - Risk Badges & PII Redaction Chips: `9999px` (`rounded-full`)
- **Motion:** Subtle and purposeful—a gentle pulsing teal dot during active OSINT tool calls, smooth fade-in for each completed agent step, and crisp state transitions (`150ms ease-out`).

---

## 5. Ready-to-Use CSS Theme Tokens (`globals.css`)

```css
:root {
  /* Brand */
  --brand-primary: #0ea5a4;
  --brand-primary-hover: #14b8a6;
  --brand-secondary: #d97706;
  --privacy-accent: #38bdf8;

  /* Forensic Mode (Default Dark) */
  --bg-canvas: #0b1120;
  --bg-surface: #111827;
  --bg-elevated: #1e293b;
  --border-subtle: #1f2937;
  --text-primary: #f8fafc;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;

  /* Semantic Risk */
  --risk-safe: #10b981;
  --risk-caution: #f59e0b;
  --risk-high: #f97316;
  --risk-critical: #ef4444;
}

[data-mode="parent"] {
  --bg-canvas: #f8fafc;
  --bg-surface: #ffffff;
  --bg-elevated: #f1f5f9;
  --border-subtle: #cbd5e1;
  --text-primary: #0f172a;
  --text-secondary: #334155;
  --text-muted: #475569;
}
```
