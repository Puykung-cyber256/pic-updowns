# DriveHub AI Service (Python / FastAPI)

ส่วนเสริม **แยกต่างหาก** จากแอปหลัก สำหรับงาน AI ในอนาคต เช่น
auto-tag รูป และ OCR ใบเสร็จ/เอกสาร

> สถานะ: **ยังไม่ใช้งานจริง** — endpoint เป็น stub คืนค่าว่าง ไว้ให้เสียบโมเดลทีหลัง
> แอปหลัก (Next.js) ยังไม่เรียกใช้ service นี้

## ทำไมแยกเป็น service
- แอปหลัก (เว็บ + LINE + Drive) ใช้ Next.js บน Vercel — เบา เร็ว deploy ง่าย
- งาน AI มักหนัก (โมเดล/หน่วยความจำ) และ Python มีไลบรารีเยอะกว่า → แยกออกมา scale แยก ไม่กวนแอปหลัก
- แอปหลักเรียกผ่าน HTTP เมื่อต้องใช้ (ดู `lib/ai.ts` ในโปรเจกต์หลัก)

## รันในเครื่อง
```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate            # Windows (mac/linux: source .venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env              # แล้วใส่ AI_SHARED_SECRET
uvicorn main:app --reload --port 8000
```
เปิด http://localhost:8000/docs เพื่อลองยิง API (Swagger UI)

## Endpoints
| Method | Path | ใช้ทำอะไร |
|---|---|---|
| GET | `/health` | เช็กสถานะ |
| POST | `/ai/tag` | (อนาคต) วิเคราะห์รูป → คืน tags |
| POST | `/ai/ocr` | (อนาคต) อ่านข้อความในรูป |

ทุก POST ต้องส่ง header `X-AI-KEY: <AI_SHARED_SECRET>` (กันคนนอกเรียก)

Body ตัวอย่าง:
```json
{ "file_id": "abc123", "image_url": "https://…", "image_base64": null }
```

## เชื่อมกับแอปหลักภายหลัง
ในโปรเจกต์หลักมี `lib/ai.ts` เตรียมไว้แล้ว — เปิดใช้งานโดยตั้ง env สองตัวในแอปหลัก:
```
AI_SERVICE_URL=http://localhost:8000      # หรือโดเมนที่ deploy ไว้
AI_SHARED_SECRET=<ค่าเดียวกับฝั่ง Python>
```
แล้วค่อยเรียก `tagImage()` / `ocrImage()` จาก API route ที่ต้องการ (ตอนนี้ยังไม่ถูกเรียกที่ไหน)

## Deploy (เลือกอย่างใดอย่างหนึ่ง เมื่อพร้อมใช้จริง)
- **Render / Railway / Fly.io / Google Cloud Run** — ใช้ `Dockerfile` ที่ให้มา
- ตั้ง env `AI_SHARED_SECRET` ให้ตรงกับแอปหลัก
- เอา URL ที่ได้ไปใส่ `AI_SERVICE_URL` ในแอปหลัก

## เสียบโมเดลจริงยังไง
แก้ใน `main.py` ที่ comment `# TODO` — ตัวอย่างแนวทางอยู่ใน docstring ของแต่ละฟังก์ชัน
และปลดคอมเมนต์ไลบรารีที่ต้องใช้ใน `requirements.txt`
