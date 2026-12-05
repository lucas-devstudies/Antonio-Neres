import {
  randomInt,
  randomBytes,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";

export const OTP_CONFIG = {
  expiresIn: 5 * 60 * 1000,
  maxAttempts: 5,
  maxSends: 3,
  resendInterval: 60 * 1000,
  flowExpiresIn: 30 * 60 * 1000,
} as const;

export function generateOTP(): string {
  return randomInt(0, 1000000)
    .toString()
    .padStart(6, "0");
}

export function generateFlowToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashFlowToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function hashOTP(
  code: string,
  flowTokenHash: string
): string {
  const secret = process.env.OTP_SECRET;

  if (!secret) {
    throw new Error("OTP_SECRET não configurado.");
  }

  return createHmac("sha256", secret)
    .update(`${flowTokenHash}:${code}`)
    .digest("hex");
}

export function compareOTP(
  code: string,
  flowTokenHash: string,
  storedHash: string
): boolean {
  const expected = Buffer.from(
    hashOTP(code, flowTokenHash),
    "hex"
  );

  const stored = Buffer.from(storedHash, "hex");

  return (
    expected.length === stored.length &&
    timingSafeEqual(expected, stored)
  );
}

export const OTP_FLOW_COOKIE = "an_otp_flow";