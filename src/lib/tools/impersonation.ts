export interface BrandProfile {
  name: string;
  officialDomains: string[];
  keywords: string[];
}

export const PROTECTED_BRANDS: BrandProfile[] = [
  // UAE & MENA High-Target Brands
  { name: "Emirates NBD", officialDomains: ["emiratesnbd.com"], keywords: ["emiratesnbd", "enbd", "emirates-nbd"] },
  { name: "ADCB", officialDomains: ["adcb.com"], keywords: ["adcb", "abudhabicommercial"] },
  { name: "First Abu Dhabi Bank (FAB)", officialDomains: ["bankfab.com"], keywords: ["bankfab", "fabbank", "firstabudhabi"] },
  { name: "Mashreq Bank", officialDomains: ["mashreq.com", "mashreqbank.com"], keywords: ["mashreq"] },
  { name: "Dubai Islamic Bank", officialDomains: ["dib.ae"], keywords: ["dib", "dubaiislamic"] },
  { name: "Emirates Post", officialDomains: ["emiratespost.ae", "7x.ae"], keywords: ["emiratespost", "emirates-post", "empost"] },
  { name: "Dubai Police", officialDomains: ["dubaipolice.gov.ae"], keywords: ["dubaipolice", "dubai-police", "ecrime"] },
  { name: "RTA Dubai", officialDomains: ["rta.ae", "salik.ae"], keywords: ["rta-dubai", "salik", "rtadubai"] },
  { name: "DEWA", officialDomains: ["dewa.gov.ae"], keywords: ["dewa"] },
  { name: "e& (Etisalat)", officialDomains: ["etisalat.ae", "eand.com"], keywords: ["etisalat", "eand"] },
  { name: "du Telecom", officialDomains: ["du.ae"], keywords: ["du-ae", "dutelecom"] },
  { name: "Aramex", officialDomains: ["aramex.com"], keywords: ["aramex"] },
  // Global High-Target Brands
  { name: "DHL", officialDomains: ["dhl.com"], keywords: ["dhl"] },
  { name: "Amazon", officialDomains: ["amazon.com", "amazon.ae"], keywords: ["amazon", "amzn"] },
  { name: "PayPal", officialDomains: ["paypal.com"], keywords: ["paypal"] },
  { name: "Apple", officialDomains: ["apple.com", "icloud.com"], keywords: ["apple", "icloud"] },
  { name: "Microsoft", officialDomains: ["microsoft.com", "live.com", "office.com"], keywords: ["microsoft", "office365"] },
  { name: "WhatsApp", officialDomains: ["whatsapp.com"], keywords: ["whatsapp"] },
];

const SUSPICIOUS_TLDS = new Set([
  "xyz", "top", "click", "link", "club", "online", "site", "info", "vip",
  "icu", "buzz", "work", "support", "live", "shop", "tk", "ml", "ga", "cf",
]);

const SCAM_DOMAIN_TOKENS = [
  "verify", "secure", "login", "signin", "update", "confirm", "account",
  "fee", "customs", "parcel", "delivery", "pay", "wallet", "kyc", "otp",
  "alert", "suspend", "unlock", "support", "helpdesk", "claim", "refund",
];

function normalizeHomoglyphs(input: string): string {
  return input
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "l")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/rn/g, "m");
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function isOfficialDomain(domain: string, officialDomains: string[]): boolean {
  const clean = domain.toLowerCase().replace(/^www\./, "");
  return officialDomains.some((off) => clean === off || clean.endsWith(`.${off}`));
}

export interface ImpersonationResult {
  domain: string;
  isImpersonation: boolean;
  targetBrand?: string;
  officialDomain?: string;
  reason?: string;
  similarityScore: number;
  suspiciousTld: boolean;
  matchedScamTokens: string[];
}

export function detectBrandImpersonation(
  domainInput: string,
  claimedText = ""
): ImpersonationResult {
  const domain = domainInput.toLowerCase().trim().replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "");
  const parts = domain.split(".");
  const tld = parts[parts.length - 1] ?? "";
  const baseLabel = parts.slice(0, -1).join(".");
  const normalizedBase = normalizeHomoglyphs(baseLabel);
  const suspiciousTld = SUSPICIOUS_TLDS.has(tld);

  const matchedScamTokens = SCAM_DOMAIN_TOKENS.filter((tok) => domain.includes(tok));

  // First check if it's genuinely an official domain
  for (const brand of PROTECTED_BRANDS) {
    if (isOfficialDomain(domain, brand.officialDomains)) {
      return {
        domain,
        isImpersonation: false,
        targetBrand: brand.name,
        officialDomain: brand.officialDomains[0],
        reason: `Verified official domain for ${brand.name}.`,
        similarityScore: 1,
        suspiciousTld: false,
        matchedScamTokens: [],
      };
    }
  }

  // Check keyword spoofing, subdomain spoofing, and typosquatting
  const lowerClaim = claimedText.toLowerCase();
  for (const brand of PROTECTED_BRANDS) {
    for (const kw of brand.keywords) {
      if (domain.includes(kw) || normalizedBase.includes(kw)) {
        return {
          domain,
          isImpersonation: true,
          targetBrand: brand.name,
          officialDomain: brand.officialDomains[0],
          reason: `Domain "${domain}" embeds "${brand.name}" branding ("${kw}") but is not an official ${brand.officialDomains.join(" / ")} domain.`,
          similarityScore: 0.92,
          suspiciousTld,
          matchedScamTokens,
        };
      }

      // Typosquatting check on primary SLD label
      const sld = parts.length >= 2 ? parts[parts.length - 2] : baseLabel;
      const dist = levenshtein(normalizeHomoglyphs(sld), kw);
      if (kw.length >= 5 && dist > 0 && dist <= 2) {
        return {
          domain,
          isImpersonation: true,
          targetBrand: brand.name,
          officialDomain: brand.officialDomains[0],
          reason: `Domain "${domain}" closely resembles "${brand.name}" (typosquatting edit distance ${dist}) instead of official ${brand.officialDomains[0]}.`,
          similarityScore: Number((1 - dist / Math.max(sld.length, kw.length)).toFixed(2)),
          suspiciousTld,
          matchedScamTokens,
        };
      }
    }

    // Message explicitly claims to be a brand, but links to an unrelated domain
    const brandMentioned =
      lowerClaim.includes(brand.name.toLowerCase()) ||
      brand.keywords.some((kw) => kw.length >= 4 && lowerClaim.includes(kw));
    if (brandMentioned && (suspiciousTld || matchedScamTokens.length > 0)) {
      return {
        domain,
        isImpersonation: true,
        targetBrand: brand.name,
        officialDomain: brand.officialDomains[0],
        reason: `Message claims to represent ${brand.name}, yet directs the user to unrelated domain "${domain}" instead of ${brand.officialDomains[0]}.`,
        similarityScore: 0.85,
        suspiciousTld,
        matchedScamTokens,
      };
    }
  }

  return {
    domain,
    isImpersonation: false,
    reason:
      suspiciousTld || matchedScamTokens.length > 0
        ? `No specific protected brand matched, but domain uses suspicious indicators (${[
            suspiciousTld ? `TLD .${tld}` : "",
            matchedScamTokens.length ? `tokens: ${matchedScamTokens.join(", ")}` : "",
          ]
            .filter(Boolean)
            .join("; ")}).`
        : "No brand impersonation detected.",
    similarityScore: 0,
    suspiciousTld,
    matchedScamTokens,
  };
}
