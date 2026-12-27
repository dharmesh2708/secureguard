import { describe, it, expect } from "vitest";
import { detectBrandImpersonation } from "@/lib/tools/impersonation";
import { isPrivateOrReservedIp, isUrlSafeFromSsrf } from "@/lib/tools/urlExpander";

describe("Brand Impersonation Detector", () => {
  it("flags UAE brand spoofing on lookalike domains", () => {
    const res = detectBrandImpersonation(
      "emiratespost-customs-pay.xyz",
      "Emirates Post parcel held at customs"
    );
    expect(res.isImpersonation).toBe(true);
    expect(res.targetBrand).toBe("Emirates Post");
    expect(res.officialDomain).toBe("emiratespost.ae");
    expect(res.suspiciousTld).toBe(true);
  });

  it("flags typosquatted bank domains", () => {
    const res = detectBrandImpersonation("emiratesnbd-kyc-verify.top");
    expect(res.isImpersonation).toBe(true);
    expect(res.targetBrand).toBe("Emirates NBD");
  });

  it("verifies genuine official domains without false positives", () => {
    const res = detectBrandImpersonation("www.dewa.gov.ae", "DEWA electricity bill");
    expect(res.isImpersonation).toBe(false);
    expect(res.targetBrand).toBe("DEWA");
    expect(res.officialDomain).toBe("dewa.gov.ae");
  });
});

describe("SSRF Protection Guard", () => {
  it("blocks private, loopback, and cloud metadata IP addresses", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.12.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.10")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
  });

  it("blocks localhost and internal URLs", async () => {
    const localRes = await isUrlSafeFromSsrf("http://localhost:3000/admin");
    expect(localRes.safe).toBe(false);

    const metaRes = await isUrlSafeFromSsrf("http://169.254.169.254/latest/meta-data/");
    expect(metaRes.safe).toBe(false);

    const fileRes = await isUrlSafeFromSsrf("file:///etc/passwd");
    expect(fileRes.safe).toBe(false);
  });
});
