import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import { listCategories, createFolder, ROOT_FOLDER_ID } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = await listCategories();
    return NextResponse.json({ categories });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// Owner-only: create a new category folder.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!isOwnerEmail(session?.user?.email)) {
    return NextResponse.json({ error: "ต้องเข้าสู่ระบบเจ้าของ" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const name = (body?.name as string | undefined)?.trim();
  const parentId = (body?.parentId as string | undefined) || ROOT_FOLDER_ID;
  if (!name) {
    return NextResponse.json({ error: "ต้องระบุชื่อโฟลเดอร์" }, { status: 400 });
  }
  try {
    const folder = await createFolder(name, parentId);
    return NextResponse.json({ folder });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
