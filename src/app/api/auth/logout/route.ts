import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revokeSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    revokeSessionToken(rawToken);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete("sb-access-token");
  return response;
}
