export type InputKind = "text" | "image" | "audio";
export type RiskLevel = "safe" | "caution" | "high" | "critical";
export type ActionType =
  | "family_guardian_alert"
  | "bank_fraud_dispute"
  | "cybercrime_report"
  | "privacy_deletion_request";

export type PiiType =
  | "EMIRATES_ID"
  | "CARD_NUMBER"
  | "IBAN"
  | "OTP"
  | "PHONE"
  | "EMAIL";

export interface RedactionItem {
  type: PiiType;
  token: string;
  maskedPreview: string;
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

export interface ParentModeGuidance {
  calmHeadline: string;
  doList: string[];
  dontList: string[];
}

export interface InvestigateRequestPayload {
  inputKind: InputKind;
  text?: string;
  mediaBase64?: string;
  mimeType?: string;
  familyModeEnabled: boolean;
  familyContactName?: string;
  alreadyInteracted: boolean;
}

export interface InvestigateResponse {
  investigationId: string;
  timestamp: string;
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: number;
  headline: string;
  summary: string;
  parentModeGuidance: ParentModeGuidance;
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
  engineMode: "gemini" | "heuristic_fallback";
  engineNotice?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  eventType:
    | "investigation"
    | "pii_redacted"
    | "action_approved"
    | "action_dismissed";
  investigationId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export interface DemoPreset {
  id: string;
  title: string;
  badge: string;
  category: "scam" | "legitimate";
  inputKind: InputKind;
  text: string;
  alreadyInteracted: boolean;
  familyModeEnabled: boolean;
  description: string;
}
