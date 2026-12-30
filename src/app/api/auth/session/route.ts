import { NextResponse } from "next/server";
import { getAuthenticatedUserId, getProfileByUserId } from "@/lib/auth";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ authenticated: false, profile: null }, { status: 200 });
  }

  const profile = getProfileByUserId(userId);
  return NextResponse.json(
    { authenticated: Boolean(profile), profile },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
