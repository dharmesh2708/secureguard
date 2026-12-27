import type { PiiType, RedactionItem, RedactionReceipt } from "@/types/agent";

/**
 * Luhn algorithm check to prevent false-positive redactions of random long numbers.
 */
export function isValidLuhn(digitsOnly: string): boolean {
  if (!/^\d{13,19}$/.test(digitsOnly)) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digitsOnly.length - 1; i >= 0; i--) {
    let digit = Number(digitsOnly[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function maskPreview(type: PiiType, raw: string): string {
  const trimmed = raw.trim();
  switch (type) {
    case "EMIRATES_ID":
      return `784-****-*******-${trimmed.slice(-1)}`;
    case "CARD_NUMBER": {
      const digits = trimmed.replace(/\D/g, "");
      return `****-****-****-${digits.slice(-4)}`;
    }
    case "IBAN":
      return `${trimmed.slice(0, 4)}****${trimmed.slice(-4)}`;
    case "OTP":
      return "******";
    case "EMAIL": {
      const [user, domain] = trimmed.split("@");
      const prefix = user.length > 1 ? `${user[0]}***` : "***";
      return `${prefix}@${domain ?? "***"}`;
    }
    case "PHONE": {
      const digits = trimmed.replace(/\D/g, "");
      return `***-***-${digits.slice(-4)}`;
    }
  }
}

/**
 * Local PII Redaction Gateway.
 * Runs strictly on the server BEFORE any prompt or tool input reaches Gemini or external OSINT APIs.
 */
export function redactPii(input: string): RedactionReceipt {
  if (!input) {
    return { totalRedacted: 0, items: [], sanitizedText: "" };
  }

  let text = input;
  const items: RedactionItem[] = [];
  const counters: Record<PiiType, number> = {
    EMIRATES_ID: 0,
    CARD_NUMBER: 0,
    IBAN: 0,
    OTP: 0,
    PHONE: 0,
    EMAIL: 0,
  };

  const register = (type: PiiType, raw: string): string => {
    counters[type] += 1;
    const token = `[REDACTED_${type}_${counters[type]}]`;
    items.push({
      type,
      token,
      maskedPreview: maskPreview(type, raw),
    });
    return token;
  };

  // 1. UAE Emirates ID (784-YYYY-NNNNNNN-C)
  text = text.replace(/\b784[- ]?\d{4}[- ]?\d{7}[- ]?\d\b/g, (match) =>
    register("EMIRATES_ID", match)
  );

  // 2. IBAN (UAE AE + 21 digits, or international IBAN)
  text = text.replace(
    /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,4})?\b/g,
    (match) => {
      const compact = match.replace(/\s+/g, "");
      if (compact.length < 15 || compact.length > 34) return match;
      return register("IBAN", compact);
    }
  );

  // 3. Credit / Debit Card Numbers (Luhn-verified 13-19 digits)
  text = text.replace(/\b(?:\d[ -]?){13,19}\b/g, (match) => {
    const digits = match.replace(/\D/g, "");
    if (!isValidLuhn(digits)) return match;
    return register("CARD_NUMBER", match);
  });

  // 4. Contextual OTP / PIN / Verification Codes (4-8 digits near keywords)
  text = text.replace(
    /\b((?:otp|one[- ]time(?: password| passcode)?|verification code|security code|passcode|pin|رمز التحقق|الرمز)\s*(?:is|:|#|-)?\s*)(\d{4,8})\b/gi,
    (_full, prefix: string, code: string) => `${prefix}${register("OTP", code)}`
  );

  // 5. Email addresses
  text = text.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    (match) => register("EMAIL", match)
  );

  // 6. Phone numbers (UAE +971 / 05x and international E.164-like numbers)
  text = text.replace(
    /(?:\+\d{1,3}[\s.-]?(?:\(?\d{1,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{3,4}(?:[\s.-]?\d{1,4})?|\b05\d[\s.-]?\d{3}[\s.-]?\d{4}\b)/g,
    (match) => {
      const digits = match.replace(/\D/g, "");
      if (digits.length < 9 || digits.length > 15) return match;
      return register("PHONE", match);
    }
  );

  return {
    totalRedacted: items.length,
    items,
    sanitizedText: text,
  };
}
