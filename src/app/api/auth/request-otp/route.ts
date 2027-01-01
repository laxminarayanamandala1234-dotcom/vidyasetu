import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { generateOtpCode, hashValue, isValidIdentifier, normalizeIdentifier } from "@/lib/auth";
import { getEmailOtpProvider, sendEmailOtp } from "@/lib/email-otp";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { isLocalDevelopmentRequest } from "@/lib/dev-auth";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      channel?: "email" | "mobile";
      identifier?: string;
      purpose?: "register" | "login";
    };

    const channel = body.channel === "mobile" ? "mobile" : "email";
    const identifier = normalizeIdentifier(String(body.identifier || ""), channel);

    if (channel === "mobile") {
      return NextResponse.json(
        { error: "Phone OTP is coming soon. Configure an SMS provider to enable it." },
        { status: 501 }
      );
    }

    if (!isValidIdentifier(identifier, channel)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const rate = await checkRateLimit(`otp:email:${identifier}`, 5, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many OTP requests. Retry in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const devMode = isLocalDevelopmentRequest(req);
    const provider = devMode ? null : getEmailOtpProvider();
    if (!devMode && !provider) {
      return NextResponse.json(
        { error: "Email login is not configured. Set up Supabase Auth or configure Resend email." },
        { status: 503 }
      );
    }

    let devOtp: string | undefined;
    if (devMode) {
      const db = getDb();
      devOtp = generateOtpCode();
      const codeHash = hashValue(`email:${identifier}:${devOtp}`);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE identifier = ? AND channel = 'email' AND consumed = 0").run(
        identifier
      );
      db.prepare(
        "INSERT INTO otp_codes (id, identifier, channel, code_hash, purpose, expires_at) VALUES (?, ?, 'email', ?, ?, ?)"
      ).run(crypto.randomUUID(), identifier, codeHash, body.purpose || "auth", expiresAt);
      console.info(`[DEV OTP] ${identifier}: ${devOtp}`);
    } else if (provider?.kind === "supabase") {
      await sendEmailOtp(provider, identifier);
    } else if (provider) {
      const db = getDb();
      const otp = generateOtpCode();
      const codeHash = hashValue(`email:${identifier}:${otp}`);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE identifier = ? AND channel = 'email' AND consumed = 0").run(
        identifier
      );

      const otpId = crypto.randomUUID();
      db.prepare(
        "INSERT INTO otp_codes (id, identifier, channel, code_hash, purpose, expires_at) VALUES (?, ?, 'email', ?, ?, ?)"
      ).run(otpId, identifier, codeHash, body.purpose || "auth", expiresAt);

      try {
        await sendEmailOtp(provider, identifier, otp);
      } catch (error) {
        db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpId);
        throw error;
      }
    }

    return NextResponse.json({
      ok: true,
      channel,
      identifier,
      expiresInSeconds: 300,
      resendCooldownSeconds: 30,
      message: `6-digit OTP sent to ${identifier}`,
      ...(devOtp ? { devOtp } : {}),
    });
  } catch (error) {
    console.error("request-otp error:", error);
    return NextResponse.json(
      { error: "We couldn't send your email code right now. Please try again shortly." },
      { status: 502 }
    );
  }
}
