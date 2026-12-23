import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import { moveFile, setFilePublic } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireOwner() {
  const session = await getServerSession(authOptions);
  return isOwnerEmail(session?.user?.email);
}

// Owner-only: move a file to another folder, or flip its public/private flag.
export async function POST(req: NextRequest) {
  if (!(await requireOwner())) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบ Admin" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const fileId = (body?.fileId as string | undefined)?.trim();
  const action = body?.action as string | undefined;
  if (!fileId) {
    return NextResponse.json({ error: "คำสั่งไม่ถูกต้อง" }, { status: 400 });
  }
  try {
    if (action === "move") {
      const destId = (body?.destId as string | undefined)?.trim();
      if (!destId) return NextResponse.json({ error: "ยังไม่ได้เลือกโฟลเดอร์ปลายทาง" }, { status: 400 });
      await moveFile(fileId, destId);
    } else if (action === "setPublic") {
      await setFilePublic(fileId, body?.public === true);
    } else {
      return NextResponse.json({ error: "คำสั่งไม่ถูกต้อง" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
