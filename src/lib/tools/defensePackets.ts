import crypto from "crypto";
import type { DefenseActionPacket, RiskLevel } from "@/types/agent";

export interface PrepareDefenseInput {
  riskLevel: RiskLevel;
  riskScore: number;
  claimedBrand?: string;
  suspiciousUrl?: string;
  alreadyInteracted: boolean;
  familyModeEnabled: boolean;
  familyContactName?: string;
  headline: string;
}

export function prepareDefenseActions(input: PrepareDefenseInput): DefenseActionPacket[] {
  if (input.riskLevel === "safe") {
    return [];
  }

  const packets: DefenseActionPacket[] = [];
  const brand = input.claimedBrand || "an impersonated organization";
  const urlText = input.suspiciousUrl || "[No URL extracted]";
  const dateStr = new Date().toISOString().split("T")[0];

  // 1. Family Guardian Alert (when Family Mode enabled & High/Critical risk)
  if (input.familyModeEnabled && (input.riskLevel === "high" || input.riskLevel === "critical")) {
    const guardian = input.familyContactName?.trim() || "Designated Family Guardian";
    packets.push({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      type: "family_guardian_alert",
      title: `Notify ${guardian}`,
      recipientLabel: guardian,
      subject: `[SecureGuard Urgent Alert] Potential ${input.riskLevel.toUpperCase()} Scam Detected (${input.riskScore}/100)`,
      body: [
        `Hi ${guardian},`,
        "",
        `SecureGuard flagged a ${input.riskLevel.toUpperCase()} risk message (Score: ${input.riskScore}/100).`,
        `Summary: ${input.headline}`,
        `Impersonated Brand: ${brand}`,
        `Suspicious Link: ${urlText}`,
        "",
        "Recommended Immediate Check-In:",
        "1. Call your family member directly to confirm they have NOT shared any OTP, card details, or Emirates ID.",
        "2. If any details were shared, approve the Bank Fraud Freeze packet immediately.",
      ].join("\n"),
      urgency: "immediate",
      status: "pending_approval",
    });
  }

  // 2. Bank Fraud Freeze & Dispute Email (critical or user already interacted)
  if (input.alreadyInteracted || input.riskLevel === "critical") {
    packets.push({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      type: "bank_fraud_dispute",
      title: "Bank Fraud Freeze & Dispute Draft",
      recipientLabel: `${brand} Fraud Desk / Card Issuer`,
      subject: `URGENT: Suspected Phishing / Unauthorized Exposure Alert — ${dateStr}`,
      body: [
        `To the Fraud Prevention & Dispute Team,`,
        "",
        `I am writing to report a suspected phishing/impersonation attempt involving ${brand} on ${dateStr}.`,
        `Suspicious URL / Sender Indicator: ${urlText}`,
        input.alreadyInteracted
          ? "I may have interacted with this message or link. Please place an immediate temporary block on my card/online banking session, flag any pending unauthorized transactions, and advise on replacement."
          : "I did not authorize any transaction through this link, and I am proactively alerting you to block any suspicious activity linked to this campaign.",
        "",
        "Please confirm receipt with a case reference number.",
        "",
        "Note: Sensitive card/account identifiers were intentionally redacted by SecureGuard — please verify via your official callback number.",
      ].join("\n"),
      urgency: input.alreadyInteracted ? "immediate" : "recommended",
      status: "pending_approval",
    });
  }

  // 3. Official Cybercrime Report Packet (Dubai Police eCrime / Cybercrime)
  if (input.riskLevel === "high" || input.riskLevel === "critical") {
    packets.push({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      type: "cybercrime_report",
      title: "Cybercrime & Dubai Police eCrime Report Packet",
      recipientLabel: "Dubai Police eCrime / Local Cybercrime Portal",
      subject: `Phishing & Impersonation Incident Report — ${brand} (${dateStr})`,
      body: [
        "INCIDENT SUMMARY (Prepared by SecureGuard)",
        `Date: ${dateStr}`,
        `Risk Assessment: ${input.riskLevel.toUpperCase()} (${input.riskScore}/100)`,
        `Impersonated Entity: ${brand}`,
        `Malicious / Suspicious URL: ${urlText}`,
        `Incident Headline: ${input.headline}`,
        "",
        "User Exposure Status: " +
          (input.alreadyInteracted
            ? "User interacted with the message/link; containment requested."
            : "Blocked proactively before financial loss."),
        "",
        "Request: Please log this indicator for domain/sender takedown and public warning.",
      ].join("\n"),
      urgency: "recommended",
      status: "pending_approval",
    });
  }

  // 4. PDPL / GDPR Data-Broker & Privacy Deletion Request
  if (input.alreadyInteracted || input.riskLevel === "critical") {
    packets.push({
      id: `act_${crypto.randomBytes(4).toString("hex")}`,
      type: "privacy_deletion_request",
      title: "UAE PDPL / GDPR Data Deletion Request",
      recipientLabel: "Data Protection Officer / Registrar Abuse Desk",
      subject: "Formal Personal Data Erasure & Abuse Takedown Notice (UAE PDPL / GDPR)",
      body: [
        "To Whom It May Concern,",
        "",
        "Under the UAE Federal Decree-Law No. 45 of 2021 on the Protection of Personal Data (PDPL) and GDPR Article 17, I formally request immediate erasure of any personal contact data collected or processed in connection with the unauthorized phishing campaign below:",
        `Indicator: ${urlText}`,
        `Date Detected: ${dateStr}`,
        "",
        "Please confirm deletion and cease all further processing or transfer of my personal data within 30 days.",
      ].join("\n"),
      urgency: "optional",
      status: "pending_approval",
    });
  }

  return packets;
}
