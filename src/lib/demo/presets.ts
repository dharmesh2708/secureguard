import type { DemoPreset } from "@/types/agent";

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "emirates-post-sms",
    title: "Fake Emirates Post Customs SMS",
    badge: "Critical Scam + PII",
    category: "scam",
    inputKind: "text",
    alreadyInteracted: true,
    familyModeEnabled: true,
    description:
      "Impersonates Emirates Post with a fake AED 12 customs fee link and includes a sample Emirates ID & card number to demonstrate live PII redaction.",
    text: "URGENT Emirates Post: Your parcel AE9928172 is held at Dubai Customs due to unpaid AED 12.50 fee. Confirm your Emirates ID 784-1988-4512398-1 and pay immediately at https://emiratespost-customs-pay.xyz/release before parcel is returned tonight! Contact +971 50 987 6543. My card is 4532 0151 1283 0366.",
  },
  {
    id: "enbd-whatsapp-otp",
    title: "Fake Bank Freeze & OTP Trap",
    badge: "Urgent OTP Scam",
    category: "scam",
    inputKind: "text",
    alreadyInteracted: false,
    familyModeEnabled: true,
    description:
      "WhatsApp impersonation of Emirates NBD claiming account suspension and demanding an OTP verification code.",
    text: "Emirates NBD Security Alert: Your account AE070331234567890123456 has been temporarily suspended due to KYC expiry. Verify your identity within 30 minutes at https://enbd-secure-kyc-update.top/login and reply with your OTP 849201 to avoid permanent closure.",
  },
  {
    id: "crypto-job-lure",
    title: "Suspicious Remote Job / Crypto Lure",
    badge: "High Risk",
    category: "scam",
    inputKind: "text",
    alreadyInteracted: false,
    familyModeEnabled: true,
    description:
      "Classic WhatsApp task-scam promising daily AED 800 payouts via an unverified domain.",
    text: "Hello! I am HR manager from Amazon Dubai Partner Program. Earn AED 800 to 2,500 daily working 30 mins from home liking product listings. Register your wallet now at https://amzn-vip-tasks-bonus.online/join?ref=882 and send screenshot to hr.bonus.uae@gmail.com.",
  },
  {
    id: "legit-dewa-notice",
    title: "Legitimate Official Bill Reminder",
    badge: "Safe Control",
    category: "legitimate",
    inputKind: "text",
    alreadyInteracted: false,
    familyModeEnabled: true,
    description:
      "Genuine-style reminder pointing to the official dewa.gov.ae domain with no urgency trap or credential harvesting.",
    text: "Dear Customer, your monthly DEWA electricity and water bill for December is now available. You can review your statement anytime by signing in directly through the official DEWA app or at https://www.dewa.gov.ae.",
  },
];
