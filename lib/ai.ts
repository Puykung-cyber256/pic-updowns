// ตัวเชื่อมไปยัง Python AI service (โฟลเดอร์ ai-service/)
// ⚠️ เตรียมไว้สำหรับอนาคต — ยังไม่ถูกเรียกใช้ที่ใดในแอปตอนนี้
// เปิดใช้งานโดยตั้ง env: AI_SERVICE_URL และ AI_SHARED_SECRET (ให้ตรงกับฝั่ง Python)

const BASE = process.env.AI_SERVICE_URL;
const KEY = process.env.AI_SHARED_SECRET;

export function aiEnabled(): boolean {
  return !!BASE && !!KEY;
}

async function callAi<T>(path: string, body: unknown): Promise<T> {
  if (!BASE || !KEY) {
    throw new Error("AI service ยังไม่ได้ตั้งค่า (AI_SERVICE_URL / AI_SHARED_SECRET)");
  }
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-AI-KEY": KEY },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`AI service error ${res.status}`);
  return (await res.json()) as T;
}

export type TagResult = { tags: string[]; note: string };
export type OcrResult = { text: string; note: string };

export function tagImage(input: { fileId?: string; imageUrl?: string }): Promise<TagResult> {
  return callAi<TagResult>("/ai/tag", { file_id: input.fileId, image_url: input.imageUrl });
}

export function ocrImage(input: { fileId?: string; imageUrl?: string }): Promise<OcrResult> {
  return callAi<OcrResult>("/ai/ocr", { file_id: input.fileId, image_url: input.imageUrl });
}
