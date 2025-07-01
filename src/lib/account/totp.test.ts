import { describe, it, expect } from "vitest";
import { base32Decode, base32Encode, generateTotpSecret, totpAt, verifyTotp } from "@/lib/totp";

// RFC 6238 appendix B test vectors use the ASCII secret "12345678901234567890" (SHA-1); we compare the last 6 digits.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("TOTP", () => {
  it("matches the RFC 6238 test vectors", () => {
    expect(totpAt(RFC_SECRET, 59_000)).toBe("287082");
    expect(totpAt(RFC_SECRET, 1_111_111_109_000)).toBe("081804");
    expect(totpAt(RFC_SECRET, 20_000_000_000_000)).toBe("353130");
  });

  it("round-trips base32", () => {
    const secret = generateTotpSecret();
    expect(base32Encode(base32Decode(secret))).toBe(secret);
  });

  it("accepts the current step and one either side, and rejects others", () => {
    const now = 1_700_000_000_000;
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, now), now)).toBe(Math.floor(now / 30_000));
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, now - 30_000), now)).not.toBeNull();
    expect(verifyTotp(RFC_SECRET, totpAt(RFC_SECRET, now - 120_000), now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, "12ab56", now)).toBeNull();
  });
});
