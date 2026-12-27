import dns from "dns/promises";
import net from "net";

export interface UrlExpansionResult {
  originalUrl: string;
  finalUrl: string;
  redirectHops: string[];
  blockedBySsrf: boolean;
  error?: string;
}

const URL_REGEX = /https?:\/\/[^\s<>"')\]]+/gi;

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(URL_REGEX) ?? [];
  const cleaned = matches.map((u) => u.replace(/[.,;:!?]+$/, ""));
  return Array.from(new Set(cleaned)).slice(0, 8);
}

/**
 * Checks if an IPv4 or IPv6 address belongs to a private, loopback, or link-local range.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (version === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // Unique local
    if (normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) {
      return true; // Link-local fe80::/10
    }
    if (normalized.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(normalized.slice(7));
    }
    return false;
  }

  return true;
}

export async function isUrlSafeFromSsrf(rawUrl: string): Promise<{ safe: boolean; reason?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: "Invalid URL syntax" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { safe: false, reason: `Unsupported protocol: ${parsed.protocol}` };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    return { safe: false, reason: `Blocked internal hostname: ${hostname}` };
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return { safe: false, reason: `Blocked private/reserved IP: ${hostname}` };
    }
    return { safe: true };
  }

  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) {
      return { safe: true }; // Unresolvable domain is still safe from SSRF
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { safe: false, reason: `Hostname resolved to private IP: ${rec.address}` };
      }
    }
    return { safe: true };
  } catch {
    // NXDOMAIN or temporary DNS failure — not an internal SSRF target
    return { safe: true };
  }
}

export async function expandUrlSafely(rawUrl: string, maxHops = 5): Promise<UrlExpansionResult> {
  const hops: string[] = [rawUrl];
  let current = rawUrl;

  for (let i = 0; i < maxHops; i++) {
    const ssrf = await isUrlSafeFromSsrf(current);
    if (!ssrf.safe) {
      return {
        originalUrl: rawUrl,
        finalUrl: current,
        redirectHops: hops,
        blockedBySsrf: true,
        error: ssrf.reason,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(current, {
        method: "HEAD",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "SecureGuard-Security-Inspector/1.0",
        },
      });
      clearTimeout(timer);

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) break;
        const nextUrl = new URL(location, current).toString();
        if (hops.includes(nextUrl)) break;
        hops.push(nextUrl);
        current = nextUrl;
      } else {
        break;
      }
    } catch (err) {
      clearTimeout(timer);
      return {
        originalUrl: rawUrl,
        finalUrl: current,
        redirectHops: hops,
        blockedBySsrf: false,
        error: err instanceof Error ? err.message : "Could not reach URL",
      };
    }
  }

  return {
    originalUrl: rawUrl,
    finalUrl: current,
    redirectHops: hops,
    blockedBySsrf: false,
  };
}

export async function extractAndExpandUrls(urls: string[]): Promise<{ results: UrlExpansionResult[] }> {
  const unique = Array.from(new Set(urls)).slice(0, 6);
  const results = await Promise.all(unique.map((u) => expandUrlSafely(u)));
  return { results };
}
