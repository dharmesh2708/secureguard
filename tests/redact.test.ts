import { describe, it, expect } from "vitest";
import { isValidLuhn, redactPii } from "@/lib/privacy/redact";

describe("Local PII Redaction Gateway", () => {
  it("redacts UAE Emirates ID, Luhn card, IBAN, OTP, email, and phone", () => {
    const raw =
      "Confirm Emirates ID 784-1988-4512398-1, IBAN AE070331234567890123456, card 4532 0151 1283 0366, OTP 849201, email user.test@example.com, phone +971 50 987 6543.";

    const receipt = redactPii(raw);

    expect(receipt.totalRedacted).toBe(6);
    expect(receipt.sanitizedText).not.toContain("784-1988-4512398-1");
    expect(receipt.sanitizedText).not.toContain("AE070331234567890123456");
    expect(receipt.sanitizedText).not.toContain("4532 0151 1283 0366");
    expect(receipt.sanitizedText).not.toContain("849201");
    expect(receipt.sanitizedText).not.toContain("user.test@example.com");
    expect(receipt.sanitizedText).not.toContain("+971 50 987 6543");

    expect(receipt.sanitizedText).toContain("[REDACTED_EMIRATES_ID_1]");
    expect(receipt.sanitizedText).toContain("[REDACTED_IBAN_1]");
    expect(receipt.sanitizedText).toContain("[REDACTED_CARD_NUMBER_1]");
    expect(receipt.sanitizedText).toContain("[REDACTED_OTP_1]");
    expect(receipt.sanitizedText).toContain("[REDACTED_EMAIL_1]");
    expect(receipt.sanitizedText).toContain("[REDACTED_PHONE_1]");

    // Ensure masked previews never expose full raw values
    for (const item of receipt.items) {
      expect(item.maskedPreview).not.toContain("4532 0151");
      expect(item.maskedPreview).not.toContain("849201");
    }
  });

  it("validates Luhn checksums accurately so non-card numbers are not falsely redacted", () => {
    expect(isValidLuhn("4532015112830366")).toBe(true);
    expect(isValidLuhn("4532015112830367")).toBe(false);
    const res = redactPii("Order tracking number 12345678901234 is on the way.");
    expect(res.totalRedacted).toBe(0);
  });

  it("handles empty or clean input gracefully", () => {
    const res = redactPii("Hello, your DEWA bill is ready at https://www.dewa.gov.ae");
    expect(res.totalRedacted).toBe(0);
    expect(res.items).toHaveLength(0);
  });
});
