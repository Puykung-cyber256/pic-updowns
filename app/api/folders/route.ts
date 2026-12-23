import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import { listAllFolders } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Owner-only: every app folder (with a path label) for the "move to" picker.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!isOwnerEmail(session?.user?.email)) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบ Admin" }, { status: 401 });
  }
  try {
    const folders = await listAllFolders();
    return NextResponse.json({ folders });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
