import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { listCategories, uploadFile, getInboxFolderId, isUploadWindowOpen } from "@/lib/drive";
import { verifyUploadToken } from "@/lib/upload-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILES = 6;
// Vercel caps a serverless request body at ~4.5MB; guard the combined size.
const MAX_TOTAL_BYTES = Math.floor(4.5 * 1024 * 1024);

// Public, gated by a valid upload token. Files land in the inbox tagged with
// the chosen destination category; the Admin publishes them later.
export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const token = (form.get("t") as string) || req.nextUrl.searchParams.get("t");
  if (!verifyUploadToken(token) && !(await isUploadWindowOpen())) {
    return NextResponse.json({ error: "ลิงก์หมดอายุหรือไม่ถูกต้อง" }, { status: 401 });
  }

  const categoryId = (form.get("categoryId") as string | null)?.trim();
  if (!categoryId) {
    return NextResponse.json({ error: "ต้องเลือกหมวดปลายทาง" }, { status: 400 });
  }

  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) {
    return NextResponse.json({ error: "ยังไม่ได้เลือกไฟล์" }, { status: 400 });
  }
  if (files.length > MAX_FILES) {
    return NextResponse.json({ error: `อัปได้สูงสุด ${MAX_FILES} ไฟล์ต่อครั้ง` }, { status: 400 });
  }
  const totalBytes = files.reduce((n, f) => n + f.size, 0);
  if (totalBytes > MAX_TOTAL_BYTES) {
    return NextResponse.json({ error: "ไฟล์รวมเกิน 4.5MB ต่อครั้ง กรุณาแบ่งอัปหลายครั้ง" }, { status: 413 });
  }

  try {
    const categories = await listCategories();
    const category = categories.find((c) => c.id === categoryId);
    if (!category) {
      return NextResponse.json({ error: "ไม่พบหมวดปลายทางที่เลือก" }, { status: 400 });
    }
    const inbox = await getInboxFolderId();

    let count = 0;
    for (const file of files) {
      const buf = Buffer.from(await file.arrayBuffer());
      await uploadFile({
        name: file.name || "upload",
        mimeType: file.type || "application/octet-stream",
        body: Readable.from(buf),
        parentId: inbox,
        appProperties: { pendingFor: categoryId, pendingForName: category.name },
      });
      count++;
    }
    return NextResponse.json({ ok: true, count, categoryName: category.name });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
