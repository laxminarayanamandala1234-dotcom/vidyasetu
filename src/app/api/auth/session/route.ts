import { NextResponse } from "next/server";
import { getAuthenticatedUserId, getOrCreateProfileByUserId } from "@/lib/auth";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ authenticated: false, profile: null }, { status: 200 });
  }

  try {
    const profile = getOrCreateProfileByUserId(userId);
    return NextResponse.json(
      { authenticated: true, profile },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("[VidyaSetu] Failed to resolve authenticated profile:", error);
    return NextResponse.json({ error: "Your session is valid, but your profile is temporarily unavailable." }, { status: 500 });
  }
}
