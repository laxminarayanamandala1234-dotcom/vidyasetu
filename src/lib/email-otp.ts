import { getSupabaseAdmin } from "@/lib/supabase";

type EmailOtpProvider =
  | { kind: "supabase"; client: NonNullable<ReturnType<typeof getSupabaseAdmin>> }
  | { kind: "resend"; apiKey: string; from: string };

export function getEmailOtpProvider(): EmailOtpProvider | null {
  const hasSupabaseCredentials =
    Boolean(process.env.SUPABASE_URL?.trim()) &&
    Boolean((process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)?.trim());
  if (hasSupabaseCredentials) {
    const supabase = getSupabaseAdmin();
    if (supabase) return { kind: "supabase", client: supabase };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return apiKey && from ? { kind: "resend", apiKey, from } : null;
}

export async function sendEmailOtp(
  provider: EmailOtpProvider,
  email: string,
  otp?: string
): Promise<void> {
  if (provider.kind === "supabase") {
    const { error } = await provider.client.auth.signInWithOtp({ email });
    if (error) throw new Error(`Supabase Auth failed to send email OTP: ${error.message}`);
    return;
  }

  if (!otp) {
    throw new Error("A one-time code is required for Resend email delivery.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: provider.from,
      to: [email],
      subject: "Your VidyaSetu sign-in code",
      html: `<p>Your VidyaSetu sign-in code is <strong>${otp}</strong>.</p><p>This code expires in 5 minutes. If you didn't request it, you can ignore this email.</p>`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Resend failed to deliver email OTP (HTTP ${response.status}).`);
  }
}

export async function verifySupabaseEmailOtp(
  provider: Extract<EmailOtpProvider, { kind: "supabase" }>,
  email: string,
  otp: string
): Promise<{ email: string; accessToken: string | null; expiresInSeconds: number } | null> {
  const { data, error } = await provider.client.auth.verifyOtp({
    email,
    token: otp,
    type: "email",
  });

  if (error) return null;
  const verifiedEmail = data.user?.email?.trim().toLowerCase();
  if (!verifiedEmail) return null;
  return {
    email: verifiedEmail,
    accessToken: data.session?.access_token || null,
    expiresInSeconds: data.session?.expires_in || 3600,
  };
}
