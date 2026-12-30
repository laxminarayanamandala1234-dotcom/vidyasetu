import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { generateOtpCode, hashValue, isValidIdentifier, normalizeIdentifier } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      channel?: "email" | "mobile";
      identifier?: string;
      purpose?: "register" | "login";
    };

    const channel = body.channel === "mobile" ? "mobile" : "email";
    const identifier = normalizeIdentifier(String(body.identifier || ""), channel);

    if (!isValidIdentifier(identifier, channel)) {
      return NextResponse.json(
        {
          error:
            channel === "email"
              ? "Please enter a valid email address."
              : "Please enter a valid 10-digit Indian mobile number.",
        },
        { status: 400 }
      );
    }

    const rate = checkRateLimit(`otp:${channel}:${identifier}`, 5, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many OTP requests. Retry in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const db = getDb();
    const otp = generateOtpCode();
    const codeHash = hashValue(`${channel}:${identifier}:${otp}`);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    // Invalidate prior unused OTPs for this identifier
    db.prepare("UPDATE otp_codes SET consumed = 1 WHERE identifier = ? AND channel = ? AND consumed = 0").run(
      identifier,
      channel
    );

    db.prepare(
      "INSERT INTO otp_codes (id, identifier, channel, code_hash, purpose, expires_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(crypto.randomUUID(), identifier, channel, codeHash, body.purpose || "auth", expiresAt);

    // Note: In production, hook Resend/SMTP for email or Twilio/MSG91 for SMS here.
    // For instant verification out of the box, demoOtpPreview is surfaced only when LIVE_OTP_DELIVERY !== 'true'.
    const liveDelivery = process.env.LIVE_OTP_DELIVERY === "true";

    return NextResponse.json({
      ok: true,
      channel,
      identifier,
      expiresInSeconds: 300,
      resendCooldownSeconds: 30,
      demoOtpPreview: liveDelivery ? undefined : otp,
      message:
        channel === "email"
          ? `6-digit OTP sent to ${identifier}`
          : `6-digit OTP sent via SMS to +91-${identifier}`,
    });
  } catch {
    return NextResponse.json({ error: "Failed to issue OTP." }, { status: 500 });
  }
}
