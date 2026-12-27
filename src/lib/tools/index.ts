import { Type, type FunctionDeclaration } from "@google/genai";
import { extractAndExpandUrls } from "./urlExpander";
import { inspectDomainIntel } from "./domainIntel";
import { checkThreatFeeds } from "./threatFeeds";
import { detectBrandImpersonation } from "./impersonation";

export const AGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "extract_and_expand_urls",
    description:
      "Safely traces HTTP redirect chains for suspicious URLs without executing JavaScript, blocking private/SSRF targets.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        urls: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "List of full http/https URLs to expand.",
        },
      },
      required: ["urls"],
    },
  },
  {
    name: "inspect_domain_intel",
    description:
      "Runs live RDAP/WHOIS registration age check, DNS records (A, MX, SPF, DMARC), and TLS certificate inspection for a domain.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        domain: {
          type: Type.STRING,
          description: "Domain name to inspect (e.g. emiratespost-customs-pay.xyz).",
        },
      },
      required: ["domain"],
    },
  },
  {
    name: "check_threat_feeds",
    description:
      "Queries live threat intelligence feeds (URLhaus and Google Safe Browsing if configured) for a URL and domain.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: { type: Type.STRING, description: "Full URL to check." },
        domain: { type: Type.STRING, description: "Domain of the URL." },
      },
      required: ["url", "domain"],
    },
  },
  {
    name: "detect_brand_impersonation",
    description:
      "Detects typosquatting, homoglyphs, subdomain spoofing, and brand impersonation against major UAE and global brands.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        domain: { type: Type.STRING, description: "Domain to evaluate." },
        claimedText: {
          type: Type.STRING,
          description: "Sanitized message text or claimed brand name.",
        },
      },
      required: ["domain"],
    },
  },
];

export async function dispatchAgentTool(
  name: string,
  args: Record<string, unknown>
): Promise<{ result: unknown; summary: string; status: "completed" | "warning" | "failed" }> {
  try {
    switch (name) {
      case "extract_and_expand_urls": {
        const urls = Array.isArray(args.urls)
          ? args.urls.filter((u): u is string => typeof u === "string")
          : [];
        const res = await extractAndExpandUrls(urls);
        const blocked = res.results.filter((r) => r.blockedBySsrf).length;
        const hops = res.results.reduce((acc, r) => acc + Math.max(0, r.redirectHops.length - 1), 0);
        return {
          result: res,
          summary:
            blocked > 0
              ? `Checked ${res.results.length} URL(s); blocked ${blocked} internal/SSRF target(s).`
              : `Inspected ${res.results.length} URL(s) (${hops} redirect hop(s) traced).`,
          status: blocked > 0 ? "warning" : "completed",
        };
      }

      case "inspect_domain_intel": {
        const domain = typeof args.domain === "string" ? args.domain : "";
        const res = await inspectDomainIntel(domain);
        const ageText =
          res.domainAgeDays !== undefined ? `${res.domainAgeDays}d old` : "age unavailable";
        return {
          result: res,
          summary: `${res.domain}: ${ageText}, ${res.riskFlags.length} risk flag(s), TLS ${res.tlsIssuer ? "present" : "missing"}.`,
          status: res.warnings.length > 0 && !res.hasA ? "warning" : "completed",
        };
      }

      case "check_threat_feeds": {
        const url = typeof args.url === "string" ? args.url : "";
        const domain = typeof args.domain === "string" ? args.domain : "";
        const res = await checkThreatFeeds(url, domain);
        return {
          result: res,
          summary: res.listed
            ? `ALERT: Listed on ${res.sources.join(", ")} (${res.threatType ?? "malicious"}).`
            : `Checked live threat feeds for ${domain}: not yet listed.`,
          status: "completed",
        };
      }

      case "detect_brand_impersonation": {
        const domain = typeof args.domain === "string" ? args.domain : "";
        const claimedText = typeof args.claimedText === "string" ? args.claimedText : "";
        const res = detectBrandImpersonation(domain, claimedText);
        return {
          result: res,
          summary: res.isImpersonation
            ? `Impersonation detected: "${res.domain}" spoofs ${res.targetBrand} (official: ${res.officialDomain}).`
            : res.reason ?? `No brand spoofing found for ${res.domain}.`,
          status: res.isImpersonation ? "warning" : "completed",
        };
      }

      default:
        return {
          result: { error: `Unknown tool: ${name}` },
          summary: `Unknown tool requested: ${name}`,
          status: "failed",
        };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool execution failed";
    return {
      result: { error: message },
      summary: `${name} encountered an error: ${message}`,
      status: "failed",
    };
  }
}
