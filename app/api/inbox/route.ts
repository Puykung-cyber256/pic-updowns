import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import { listInbox, publishInboxFile, trashInboxFile } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireOwner() {
  const session = await getServerSession(authOptions);
  return isOwnerEmail(session?.user?.email);
}

// Owner-only: list files waiting in the inbox.
export async function GET() {
  if (!(await requireOwner())) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบ Admin" }, { status: 401 });
  }
  try {
    const files = await listInbox();
    return NextResponse.json({ files });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// Owner-only: publish (move to its category) or delete an inbox file.
export async function POST(req: NextRequest) {
  if (!(await requireOwner())) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบ Admin" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const fileId = (body?.fileId as string | undefined)?.trim();
  const action = body?.action as string | undefined;
  if (!fileId || (action !== "publish" && action !== "delete")) {
    return NextResponse.json({ error: "คำสั่งไม่ถูกต้อง" }, { status: 400 });
  }
  try {
    if (action === "publish") {
      // Images default to public; pass public:false to keep them private.
      const makePublic = body?.public !== false;
      await publishInboxFile(fileId, makePublic);
    } else {
      await trashInboxFile(fileId);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
