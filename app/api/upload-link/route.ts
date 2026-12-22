import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import { createUploadToken, UPLOAD_TTL_OPTIONS } from "@/lib/upload-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Owner-only: mint a time-limited upload link (+ token) for the public /u page.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!isOwnerEmail(session?.user?.email)) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบ Admin" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  let minutes = Number(body?.minutes);
  if (!UPLOAD_TTL_OPTIONS.includes(minutes as (typeof UPLOAD_TTL_OPTIONS)[number])) {
    minutes = 30;
  }
  const { token, expiresAt } = createUploadToken(minutes);
  const url = `${req.nextUrl.origin}/u?t=${encodeURIComponent(token)}`;
  return NextResponse.json({ token, url, expiresAt, minutes });
}
