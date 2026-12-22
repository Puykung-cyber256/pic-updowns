import { NextRequest, NextResponse } from "next/server";
import { listCategories } from "@/lib/drive";
import { verifyUploadToken } from "@/lib/upload-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public, but gated by a valid upload token: list destination categories for /u.
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t");
  if (!verifyUploadToken(token)) {
    return NextResponse.json({ error: "ลิงก์หมดอายุหรือไม่ถูกต้อง" }, { status: 401 });
  }
  try {
    const categories = await listCategories();
    return NextResponse.json({ categories });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
