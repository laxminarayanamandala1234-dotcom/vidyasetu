import { getSupabaseAdmin } from "@/lib/supabase";

type PhoneOtpProvider =
  | { kind: "supabase"; client: NonNullable<ReturnType<typeof getSupabaseAdmin>> }
  | { kind: "twilio"; accountSid: string; authToken: string; from: string }
  | { kind: "fast2sms"; apiKey: string };

export function getPhoneOtpProvider(allowSupabase = true): PhoneOtpProvider | null {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_PHONE_NUMBER?.trim();
  const hasTwilioConfiguration = Boolean(accountSid || authToken || from);

  if (hasTwilioConfiguration) {
    if (!accountSid || !authToken || !from) {
      throw new Error("Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER together.");
    }
    return { kind: "twilio", accountSid, authToken, from };
  }

  const fast2SmsApiKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2SmsApiKey) return { kind: "fast2sms", apiKey: fast2SmsApiKey };

  const hasSupabaseCredentials =
    Boolean(process.env.SUPABASE_URL?.trim()) &&
    Boolean((process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim());
  if (allowSupabase && hasSupabaseCredentials) {
    const client = getSupabaseAdmin();
    if (client) return { kind: "supabase", client };
  }

  return null;
}

export async function sendPhoneOtp(
  provider: PhoneOtpProvider,
  phone: string,
  otp?: string
): Promise<void> {
  if (provider.kind === "supabase") {
    const { error } = await provider.client.auth.signInWithOtp({ phone });
    if (error) throw new Error(`Supabase Auth failed to send SMS OTP: ${error.message}`);
    return;
  }

  if (!otp) throw new Error("A one-time code is required for SMS delivery.");

  const message = `Your VidyaSetu verification code is ${otp}. It expires in 5 minutes.`;
  if (provider.kind === "twilio") {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(provider.accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${provider.accountSid}:${provider.authToken}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: phone,
          From: provider.from,
          Body: message,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Twilio failed to send phone OTP (HTTP ${response.status}).`);
    }
    return;
  }

  const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: {
      authorization: provider.apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      route: "q",
      message,
      language: "english",
      flash: 0,
      numbers: phone.slice(-10),
    }),
  });
  const result = (await response.json()) as { return?: boolean };
  if (!response.ok || result.return === false) {
    throw new Error(`Fast2SMS failed to send phone OTP (HTTP ${response.status}).`);
  }
}

export async function verifySupabasePhoneOtp(
  provider: Extract<PhoneOtpProvider, { kind: "supabase" }>,
  phone: string,
  otp: string
): Promise<boolean> {
  const { data, error } = await provider.client.auth.verifyOtp({
    phone,
    token: otp,
    type: "sms",
  });

  return !error && data.user?.phone === phone;
}
