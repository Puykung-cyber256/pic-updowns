import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import { getFile, downloadFile } from "@/lib/drive";
import { isImage } from "@/lib/visibility";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  let meta;
  try {
    meta = await getFile(params.id);
  } catch {
    return new NextResponse("ไม่พบไฟล์", { status: 404 });
  }

  // Privacy gate: images are owner-only, unless the Admin has published them
  // (public=1), in which case anyone may view/download them.
  if (isImage(meta.mimeType) && meta.appProperties?.public !== "1") {
    const session = await getServerSession(authOptions);
    if (!isOwnerEmail(session?.user?.email)) {
      return new NextResponse("ไฟล์นี้เป็นส่วนตัว", { status: 403 });
    }
  }

  const stream = await downloadFile(params.id);
  const disposition = isImage(meta.mimeType) ? "inline" : "attachment";
  const filename = encodeURIComponent(meta.name || "file");

  return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
    headers: {
      "Content-Type": meta.mimeType || "application/octet-stream",
      "Content-Disposition": `${disposition}; filename*=UTF-8''${filename}`,
      "Cache-Control": "private, max-age=0, no-store",
    },
  });
}
