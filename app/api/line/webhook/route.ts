import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import { verifyLineSignature, lineReply, lineGetContent, extForMime } from "@/lib/line";
import {
  ensureFolder,
  createFolder,
  uploadFile,
  listCategories,
  getLineTarget,
  setLineTarget,
} from "@/lib/drive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Image download + Drive upload can take a while; give it room past the 10s default.
export const maxDuration = 60;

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

  // trim guards against a stray space/newline pasted into the env value.
  const ownerId = process.env.LINE_OWNER_USER_ID?.trim();

  for (const event of payload.events ?? []) {
    try {
      await handleEvent(event, ownerId);
    } catch (e) {
      console.error("LINE event error:", e);
      if (event.replyToken) {
        // TEMP debug: surface the real error text in chat while we troubleshoot.
        await lineReply(event.replyToken, [
          { type: "text", text: "⚠️ error: " + ((e as Error).message || String(e)) },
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
  message?: { id: string; type: string; text?: string; fileName?: string };
};

const HELP =
  "ส่งรูปหรือไฟล์เข้ามาได้เลย เดี๋ยวผมเก็บเข้า Drive ให้ 📥\n\n" +
  "คำสั่ง:\n" +
  "• /หมวด — ดูหมวดทั้งหมด + ปลายทางปัจจุบัน\n" +
  "• /หมวด ชื่อ — ตั้งปลายทาง (สร้างให้ถ้ายังไม่มี)\n" +
  "• /โฟลเดอร์ ชื่อ — สร้างโฟลเดอร์ใหม่ + ตั้งเป็นปลายทาง\n" +
  "• /id — ดู LINE userId ของคุณ";

/** Current LINE destination folder, or the default upload folder. */
async function resolveTarget(): Promise<{ id: string; name: string }> {
  const t = await getLineTarget();
  if (t) return t;
  const f = await ensureFolder(process.env.LINE_UPLOAD_FOLDER || "รูปจาก LINE");
  return { id: f.id, name: f.name };
}

async function handleEvent(event: LineEvent, ownerId?: string) {
  if (event.type !== "message" || !event.message) return;

  const reply = (text: string) =>
    event.replyToken ? lineReply(event.replyToken, [{ type: "text", text }]) : Promise.resolve();

  const userId = event.source?.userId;
  const msg = event.message;

  // Let the owner fetch their own userId during setup, before the gate below.
  if (msg.type === "text" && /^\/id$/i.test((msg.text || "").trim())) {
    await reply(`LINE userId ของคุณคือ:\n${userId || "(ไม่พบ)"}`);
    return;
  }

  // TEMP debug: report the owner-gate state the live server actually sees.
  if (msg.type === "text" && /^\/debug$/i.test((msg.text || "").trim())) {
    await reply(
      `you = ${userId || "(none)"}\n` +
        `env = ${ownerId || "(ว่าง/ไม่ได้ตั้ง)"}\n` +
        `match = ${!!ownerId && userId === ownerId}`
    );
    return;
  }

  // Private bot: once LINE_OWNER_USER_ID is set, only the owner is served.
  if (ownerId && userId !== ownerId) {
    await reply("ขออภัยครับ ระบบนี้ใช้งานส่วนตัว");
    return;
  }

  // Images → uploaded PRIVATE (owner-only per the download gate).
  if (msg.type === "image") {
    const target = await resolveTarget();
    const { buffer, contentType } = await lineGetContent(msg.id);
    const name = `line_${Date.now()}.${extForMime(contentType)}`;
    await uploadFile({
      name,
      mimeType: contentType,
      body: Readable.from(buffer),
      parentId: target.id,
    });
    await reply(`เก็บรูปเข้าโฟลเดอร์ “${target.name}” แล้วครับ ✅\n(รูปเป็นส่วนตัว เห็นเฉพาะ Admin)`);
    return;
  }

  // Document/file → uploaded PUBLIC (documents are downloadable on the web).
  if (msg.type === "file") {
    const target = await resolveTarget();
    const { buffer, contentType } = await lineGetContent(msg.id);
    const name = msg.fileName || `line_${Date.now()}`;
    await uploadFile({
      name,
      mimeType: contentType || "application/octet-stream",
      body: Readable.from(buffer),
      parentId: target.id,
    });
    await reply(`เก็บไฟล์ “${name}” เข้าโฟลเดอร์ “${target.name}” แล้วครับ ✅\n(เอกสารดาวน์โหลดได้จากหน้าสาธารณะ)`);
    return;
  }

  if (msg.type === "text") {
    const text = (msg.text || "").trim();

    // /โฟลเดอร์ ชื่อ — create a category folder and make it the target.
    const mkFolder = text.match(/^\/(?:โฟลเดอร์|folder)\s+(.+)$/);
    if (mkFolder) {
      const folder = await createFolder(mkFolder[1].trim());
      await setLineTarget(folder.id, folder.name);
      await reply(`สร้างโฟลเดอร์ “${folder.name}” และตั้งเป็นปลายทางแล้วครับ 🎉\nส่งรูป/ไฟล์เข้ามาได้เลย`);
      return;
    }

    // /หมวด [ชื่อ] — list categories, or set the destination (create if missing).
    const cat = text.match(/^\/(?:หมวด|cat|target)(?:\s+(.+))?$/);
    if (cat) {
      const arg = (cat[1] || "").trim();
      if (!arg) {
        const cats = await listCategories();
        const cur = await getLineTarget();
        const list = cats.length ? cats.map((c) => `• ${c.name}`).join("\n") : "(ยังไม่มีหมวด)";
        await reply(
          `ปลายทางปัจจุบัน: ${cur?.name || "ยังไม่ได้ตั้ง"}\n\nหมวดที่มี:\n${list}\n\nพิมพ์  /หมวด ชื่อ  เพื่อตั้งปลายทาง`
        );
        return;
      }
      const folder = await ensureFolder(arg);
      await setLineTarget(folder.id, folder.name);
      await reply(`ตั้งปลายทางเป็น “${folder.name}” แล้วครับ 📂\nส่งรูป/ไฟล์เข้ามาได้เลย`);
      return;
    }

    await reply(HELP);
  }
}
