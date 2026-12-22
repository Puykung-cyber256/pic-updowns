import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { verifyLineSignature, lineReply, lineGetContent, extForMime } from "@/lib/line";
import { ensureFolder, createFolder, uploadFile } from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// LINE verifies the endpoint with a POST, so always answer 200 quickly.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const signature = req.headers.get("x-line-signature");

  if (!verifyLineSignature(raw, signature)) {
    return new NextResponse("invalid signature", { status: 401 });
  }

  let payload: { events?: LineEvent[] };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: true });
  }

  const ownerId = process.env.LINE_OWNER_USER_ID;

  for (const event of payload.events ?? []) {
    try {
      await handleEvent(event, ownerId);
    } catch (e) {
      console.error("LINE event error:", e);
      if (event.replyToken) {
        await lineReply(event.replyToken, [
          { type: "text", text: "เกิดข้อผิดพลาด ลองใหม่อีกครั้งนะครับ 🙏" },
        ]);
      }
    }
  }

  return NextResponse.json({ ok: true });
}

type LineEvent = {
  type: string;
  replyToken?: string;
  source?: { userId?: string };
  message?: { id: string; type: string; text?: string };
};

async function handleEvent(event: LineEvent, ownerId?: string) {
  if (event.type !== "message" || !event.message) return;

  // Private bot: only the owner's LINE account is served.
  const userId = event.source?.userId;
  if (ownerId && userId !== ownerId) {
    if (event.replyToken) {
      await lineReply(event.replyToken, [
        { type: "text", text: "ขออภัยครับ ระบบนี้ใช้งานส่วนตัว" },
      ]);
    }
    return;
  }

  const msg = event.message;

  if (msg.type === "image") {
    const { buffer, contentType } = await lineGetContent(msg.id);
    const folder = await ensureFolder(process.env.LINE_UPLOAD_FOLDER || "รูปจาก LINE");
    const name = `line_${Date.now()}.${extForMime(contentType)}`;
    await uploadFile({
      name,
      mimeType: contentType,
      body: Readable.from(buffer),
      parentId: folder.id,
    });
    if (event.replyToken) {
      await lineReply(event.replyToken, [
        { type: "text", text: `เก็บรูปเข้าโฟลเดอร์ “${folder.name}” แล้วครับ ✅` },
      ]);
    }
    return;
  }

  if (msg.type === "text") {
    const text = (msg.text || "").trim();
    const m = text.match(/^\/(?:โฟลเดอร์|folder)\s+(.+)$/);
    if (m) {
      const folder = await createFolder(m[1].trim());
      if (event.replyToken) {
        await lineReply(event.replyToken, [
          { type: "text", text: `สร้างโฟลเดอร์ “${folder.name}” แล้วครับ 🎉` },
        ]);
      }
      return;
    }
    if (event.replyToken) {
      await lineReply(event.replyToken, [
        {
          type: "text",
          text: "ส่งรูปเข้ามาได้เลย เดี๋ยวผมเก็บเข้า Drive ให้\nหรือพิมพ์  /โฟลเดอร์ ชื่อ  เพื่อสร้างโฟลเดอร์ใหม่",
        },
      ]);
    }
  }
}
