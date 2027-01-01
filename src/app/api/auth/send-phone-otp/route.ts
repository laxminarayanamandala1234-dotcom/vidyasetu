import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { generateOtpCode, hashValue } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isLocalDevelopmentRequest } from "@/lib/dev-auth";
import { getPhoneOtpProvider, sendPhoneOtp } from "@/lib/phone-otp";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { phone?: string };
    const mobile = String(body.phone || "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      return NextResponse.json({ error: "Enter a valid 10-digit Indian mobile number." }, { status: 400 });
    }

    const rate = await checkRateLimit(`otp:mobile:${mobile}`, 5, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many OTP requests. Retry in ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const phone = `+91${mobile}`;
    const devMode = isLocalDevelopmentRequest(req);
    const provider = getPhoneOtpProvider(!devMode);
    if (!provider && !devMode) {
      return NextResponse.json(
        { error: "Phone login is not configured. Set up Twilio, Fast2SMS, or Supabase Auth." },
        { status: 503 }
      );
    }

    let devOtp: string | undefined;
    if (!provider) {
      const db = getDb();
      devOtp = generateOtpCode();
      const codeHash = hashValue(`mobile:${mobile}:${devOtp}`);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE identifier = ? AND channel = 'mobile' AND consumed = 0").run(
        mobile
      );
      db.prepare(
        "INSERT INTO otp_codes (id, identifier, channel, code_hash, purpose, expires_at) VALUES (?, ?, 'mobile', ?, 'auth', ?)"
      ).run(crypto.randomUUID(), mobile, codeHash, expiresAt);
      console.info(`[DEV PHONE OTP] ${phone}: ${devOtp}`);
    } else if (provider.kind === "supabase") {
      await sendPhoneOtp(provider, phone);
    } else {
      const db = getDb();
      const otp = generateOtpCode();
      const codeHash = hashValue(`mobile:${mobile}:${otp}`);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      db.prepare("UPDATE otp_codes SET consumed = 1 WHERE identifier = ? AND channel = 'mobile' AND consumed = 0").run(
        mobile
      );
      const otpId = crypto.randomUUID();
      db.prepare(
        "INSERT INTO otp_codes (id, identifier, channel, code_hash, purpose, expires_at) VALUES (?, ?, 'mobile', ?, 'auth', ?)"
      ).run(otpId, mobile, codeHash, expiresAt);

      try {
        await sendPhoneOtp(provider, phone, otp);
      } catch (error) {
        db.prepare("UPDATE otp_codes SET consumed = 1 WHERE id = ?").run(otpId);
        throw error;
      }
    }

    return NextResponse.json({
      ok: true,
      phone,
      expiresInSeconds: 300,
      resendCooldownSeconds: 30,
      ...(devOtp ? { devOtp } : {}),
    });
  } catch (error) {
    console.error("send-phone-otp error:", error);
    return NextResponse.json(
      { error: "We couldn't send your SMS code. Check the SMS provider configuration and try again." },
      { status: 502 }
    );
  }
}
