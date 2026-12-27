import dns from "dns/promises";
import tls from "tls";

export interface DomainIntelResult {
  domain: string;
  registeredAt?: string;
  domainAgeDays?: number;
  registrar?: string;
  hasA: boolean;
  hasMx: boolean;
  hasSpf: boolean;
  hasDmarc: boolean;
  tlsIssuer?: string;
  tlsValidTo?: string;
  riskFlags: string[];
  warnings: string[];
}

async function fetchRdap(domain: string): Promise<{
  registeredAt?: string;
  domainAgeDays?: number;
  registrar?: string;
  warning?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: controller.signal,
      headers: { Accept: "application/rdap+json" },
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { warning: `RDAP returned status ${res.status}` };
    }
    const data = (await res.json()) as {
      events?: Array<{ eventAction?: string; eventDate?: string }>;
      entities?: Array<{ roles?: string[]; vcardArray?: unknown[] }>;
    };

    const regEvent = data.events?.find(
      (e) => e.eventAction === "registration" || e.eventAction === "last changed"
    );
    const registeredAt = regEvent?.eventDate;
    let domainAgeDays: number | undefined;
    if (registeredAt) {
      const diffMs = Date.now() - new Date(registeredAt).getTime();
      if (!Number.isNaN(diffMs) && diffMs >= 0) {
        domainAgeDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      }
    }

    let registrar: string | undefined;
    const regEntity = data.entities?.find((e) => e.roles?.includes("registrar"));
    if (regEntity?.vcardArray && Array.isArray(regEntity.vcardArray[1])) {
      const fnEntry = (regEntity.vcardArray[1] as Array<unknown[]>).find(
        (entry) => entry[0] === "fn"
      );
      if (fnEntry && typeof fnEntry[3] === "string") {
        registrar = fnEntry[3];
      }
    }

    return { registeredAt, domainAgeDays, registrar };
  } catch (err) {
    clearTimeout(timer);
    return { warning: err instanceof Error ? err.message : "RDAP lookup failed" };
  }
}

async function inspectTls(domain: string): Promise<{
  tlsIssuer?: string;
  tlsValidTo?: string;
  warning?: string;
}> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: domain,
        port: 443,
        servername: domain,
        rejectUnauthorized: false,
        timeout: 3500,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert || Object.keys(cert).length === 0) {
            resolve({ warning: "No TLS certificate presented" });
            return;
          }
          const issuer =
            typeof cert.issuer?.O === "string"
              ? cert.issuer.O
              : typeof cert.issuer?.CN === "string"
                ? cert.issuer.CN
                : undefined;
          resolve({
            tlsIssuer: issuer,
            tlsValidTo: cert.valid_to,
          });
        } catch {
          socket.end();
          resolve({ warning: "Failed to parse TLS certificate" });
        }
      }
    );

    socket.on("timeout", () => {
      socket.destroy();
      resolve({ warning: "TLS handshake timed out" });
    });

    socket.on("error", (err) => {
      socket.destroy();
      resolve({ warning: err.message });
    });
  });
}

export async function inspectDomainIntel(domainInput: string): Promise<DomainIntelResult> {
  const domain = domainInput
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .replace(/^www\./, "");

  const riskFlags: string[] = [];
  const warnings: string[] = [];

  const [rdap, tlsInfo, aRecs, mxRecs, txtRecs, dmarcRecs] = await Promise.all([
    fetchRdap(domain),
    inspectTls(domain),
    dns.resolve4(domain).catch(() => [] as string[]),
    dns.resolveMx(domain).catch(() => []),
    dns.resolveTxt(domain).catch(() => [] as string[][]),
    dns.resolveTxt(`_dmarc.${domain}`).catch(() => [] as string[][]),
  ]);

  if (rdap.warning) warnings.push(`RDAP: ${rdap.warning}`);
  if (tlsInfo.warning) warnings.push(`TLS: ${tlsInfo.warning}`);

  const flatTxt = txtRecs.map((chunks) => chunks.join(""));
  const flatDmarc = dmarcRecs.map((chunks) => chunks.join(""));

  const hasA = aRecs.length > 0;
  const hasMx = mxRecs.length > 0;
  const hasSpf = flatTxt.some((t) => t.toLowerCase().includes("v=spf1"));
  const hasDmarc = flatDmarc.some((t) => t.toLowerCase().includes("v=dmarc1"));

  if (rdap.domainAgeDays !== undefined && rdap.domainAgeDays < 30) {
    riskFlags.push(`Newly registered domain (${rdap.domainAgeDays} days old)`);
  } else if (rdap.domainAgeDays !== undefined && rdap.domainAgeDays < 90) {
    riskFlags.push(`Young domain (${rdap.domainAgeDays} days old)`);
  }

  if (!hasA) {
    riskFlags.push("Domain has no active DNS A records (unreachable or freshly parked)");
  }
  if (!hasSpf && !hasDmarc) {
    riskFlags.push("Missing SPF and DMARC email authentication records");
  }
  if (!tlsInfo.tlsIssuer) {
    riskFlags.push("No valid HTTPS/TLS certificate detected");
  }

  return {
    domain,
    registeredAt: rdap.registeredAt,
    domainAgeDays: rdap.domainAgeDays,
    registrar: rdap.registrar,
    hasA,
    hasMx,
    hasSpf,
    hasDmarc,
    tlsIssuer: tlsInfo.tlsIssuer,
    tlsValidTo: tlsInfo.tlsValidTo,
    riskFlags,
    warnings,
  };
}
