export interface ThreatFeedResult {
  url: string;
  domain: string;
  listed: boolean;
  sources: string[];
  threatType?: string;
  details: string;
}

async function queryUrlHaus(url: string): Promise<{ listed: boolean; threat?: string; note?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const body = new URLSearchParams({ url });
    const res = await fetch("https://urlhaus-api.abuse.ch/v1/url/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return { listed: false, note: `URLhaus HTTP ${res.status}` };
    const data = (await res.json()) as { query_status?: string; threat?: string };
    if (data.query_status === "ok") {
      return { listed: true, threat: data.threat ?? "malware_or_phishing" };
    }
    return { listed: false };
  } catch (err) {
    clearTimeout(timer);
    return { listed: false, note: err instanceof Error ? err.message : "URLhaus unreachable" };
  }
}

async function queryGoogleSafeBrowsing(
  url: string
): Promise<{ listed: boolean; threat?: string; note?: string }> {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!apiKey) return { listed: false };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          client: { clientId: "secureguard", clientVersion: "1.0.0" },
          threatInfo: {
            threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"],
            platformTypes: ["ANY_PLATFORM"],
            threatEntryTypes: ["URL"],
            threatEntries: [{ url }],
          },
        }),
      }
    );
    clearTimeout(timer);
    if (!res.ok) return { listed: false, note: `SafeBrowsing HTTP ${res.status}` };
    const data = (await res.json()) as { matches?: Array<{ threatType?: string }> };
    if (data.matches && data.matches.length > 0) {
      return { listed: true, threat: data.matches[0].threatType ?? "SOCIAL_ENGINEERING" };
    }
    return { listed: false };
  } catch (err) {
    clearTimeout(timer);
    return { listed: false, note: err instanceof Error ? err.message : "SafeBrowsing failed" };
  }
}

export async function checkThreatFeeds(url: string, domain: string): Promise<ThreatFeedResult> {
  const [urlhaus, safeBrowsing] = await Promise.all([
    queryUrlHaus(url),
    queryGoogleSafeBrowsing(url),
  ]);

  const sources: string[] = [];
  let threatType: string | undefined;

  if (urlhaus.listed) {
    sources.push("URLhaus (abuse.ch)");
    threatType = urlhaus.threat;
  }
  if (safeBrowsing.listed) {
    sources.push("Google Safe Browsing");
    threatType = safeBrowsing.threat ?? threatType;
  }

  const notes = [urlhaus.note, safeBrowsing.note].filter(Boolean);

  return {
    url,
    domain,
    listed: sources.length > 0,
    sources,
    threatType,
    details:
      sources.length > 0
        ? `Flagged as ${threatType ?? "malicious"} by: ${sources.join(", ")}.`
        : notes.length > 0
          ? `Not listed in checked threat feeds (note: ${notes.join("; ")}).`
          : "Not currently listed in public threat feeds (note: brand-new phishing links often evade feeds for hours).",
  };
}
