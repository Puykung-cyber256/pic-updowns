# DriveHub

คลังไฟล์บน Google Drive ส่วนตัว + บอท LINE อัปโหลดรูป — Next.js (App Router) พร้อม deploy ขึ้น Vercel

## กติกาความเป็นส่วนตัว
- **รูปภาพ = ส่วนตัว** เห็นได้เฉพาะเจ้าของที่ล็อกอิน (`/owner`)
- **ไฟล์อื่น (เอกสาร) = สาธารณะ** ทุกคนดาวน์โหลดได้ที่หน้าแรก (`/`) โดยไม่ต้องล็อกอิน
- **LINE = ส่วนตัว** บอทรับงานเฉพาะ LINE userId ของเจ้าของเท่านั้น

ความเป็นส่วนตัวบังคับที่ **ด่านตรวจชนิดไฟล์** ใน `app/api/download/[id]/route.ts` — ไฟล์บน Drive ไม่เคยถูกตั้งเป็น public ต้องผ่านเว็บนี้เสมอ

## หน้าเว็บ
| เส้นทาง | ใคร | ทำอะไร |
|---|---|---|
| `/` | ทุกคน | ดู/ดาวน์โหลดเฉพาะไฟล์เอกสาร (รูปถูกซ่อน) |
| `/login` | เจ้าของ | เข้าสู่ระบบด้วย Google |
| `/owner` | เจ้าของ | เห็นทุกไฟล์ (รูป+เอกสาร) · สร้างโฟลเดอร์ |
| `/api/line/webhook` | LINE | รับรูป/คำสั่งจากแชต |

---

## ตั้งค่า (ครั้งแรก)

### 0) ติดตั้ง
```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
```

### 1) Google Cloud — สร้าง OAuth client
1. ไปที่ https://console.cloud.google.com → สร้างโปรเจกต์
2. เปิดใช้ **Google Drive API** (APIs & Services → Library)
3. OAuth consent screen: เลือก External, ใส่ชื่อแอป, เพิ่มอีเมลคุณใน **Test users**
4. Credentials → Create credentials → **OAuth client ID** → Web application
   - **Authorized redirect URIs** ใส่ทั้งสองอัน:
     - `http://localhost:5555/oauth2callback`  (สำหรับขอ token)
     - `http://localhost:3000/api/auth/callback/google`  (NextAuth ตอน dev)
     - ตอนขึ้น Vercel เพิ่ม `https://<โดเมน>/api/auth/callback/google`
5. ก๊อป Client ID / Secret ไปใส่ `.env.local`

### 2) ขอ refresh token ของ Drive
```bash
npm run get-token
```
เปิดลิงก์ที่ขึ้นมา อนุญาตด้วยบัญชีเจ้าของ Drive → ก๊อป `GOOGLE_REFRESH_TOKEN` ที่ได้ไปใส่ `.env.local`

### 3) เลือกโฟลเดอร์ราก (ไม่บังคับ)
สร้างโฟลเดอร์หลักใน Drive เช่น `DriveHub` แล้วเอา ID จาก URL
(`drive.google.com/drive/folders/<ID>`) ใส่ใน `GOOGLE_DRIVE_ROOT_FOLDER_ID`
โฟลเดอร์ย่อยข้างในจะกลายเป็น "หมวดหมู่" บนเว็บ ถ้าปล่อยว่าง = ใช้ My Drive ทั้งก้อน

### 4) NextAuth
- `OWNER_EMAILS` = อีเมล Google ของคุณ (ล็อกอินได้เฉพาะอีเมลนี้)
- `NEXTAUTH_SECRET` = `openssl rand -base64 32`

### 5) LINE (ไม่บังคับ — ข้ามได้ถ้ายังไม่ทำบอท)
1. https://developers.line.biz → สร้าง Provider → Channel แบบ **Messaging API**
2. ก๊อป **Channel secret** → `LINE_CHANNEL_SECRET`
3. ออก **Channel access token (long-lived)** → `LINE_CHANNEL_ACCESS_TOKEN`
4. ตั้ง **Webhook URL** = `https://<โดเมน Vercel>/api/line/webhook` แล้วเปิด Use webhook
5. ปิด auto-reply/greeting ใน LINE Official Account Manager
6. หา **userId ของคุณ**: ทักบอทแล้วพิมพ์ `/id` บอทจะตอบ userId กลับมา → ใส่ `LINE_OWNER_USER_ID` แล้ว redeploy (ก่อนใส่ บอทจะรับงานจากทุกคนชั่วคราว เพื่อให้ดึง id ได้)

วิธีใช้ในแชต:
- ส่ง **รูป** → เก็บแบบ **ส่วนตัว** · ส่ง **ไฟล์เอกสาร** → เก็บแบบ **สาธารณะ** (ลงปลายทางปัจจุบัน)
- `/หมวด` ดูหมวด + ปลายทาง · `/หมวด ชื่อ` ตั้งปลายทาง · `/โฟลเดอร์ ชื่อ` สร้าง+ตั้งปลายทาง · `/id` ดู userId

---

## รันในเครื่อง
```bash
npm run dev
# เปิด http://localhost:3000
```

## Deploy ขึ้น Vercel
1. push โค้ดขึ้น GitHub
2. vercel.com → New Project → เลือก repo
3. ใส่ Environment Variables ทั้งหมดจาก `.env.local`
   - ตั้ง `NEXTAUTH_URL` = โดเมนจริง เช่น `https://drivehub.vercel.app`
4. Deploy → เอาโดเมนไปเพิ่มใน Google redirect URI และ LINE webhook URL

## ส่วนเสริม AI (Python — แยก, ยังไม่ใช้งาน)
โฟลเดอร์ [`ai-service/`](ai-service/README.md) คือ Python (FastAPI) service แยกต่างหาก
เตรียมไว้สำหรับงาน AI ในอนาคต (auto-tag รูป / OCR) — ตอนนี้เป็น stub และแอปหลักยังไม่เรียกใช้
ตัวเชื่อมฝั่งแอปหลักอยู่ที่ `lib/ai.ts` (เปิดใช้ด้วย env `AI_SERVICE_URL` + `AI_SHARED_SECRET`)
ดูวิธีรัน/ต่อโมเดลใน `ai-service/README.md`

## หมายเหตุ / ก้าวต่อไป
- LINE เลือกปลายทางได้ด้วยคำสั่ง `/หมวด` (เก็บ state บน appProperties ของโฟลเดอร์ inbox) ถ้าต้องการปุ่มเลือกแบบ Flex message ค่อยต่อยอดได้
- การดาวน์โหลดสาธารณะวิ่งผ่าน Drive API ซึ่งมีโควต้าแบนด์วิดท์ต่อวัน ถ้าทราฟฟิกสูงควรเพิ่ม cache/CDN

## โครงสร้าง
```
app/
  page.tsx                     หน้าสาธารณะ (เอกสาร)
  login/page.tsx               ล็อกอิน
  owner/page.tsx               มุมมองเจ้าของ (ทุกไฟล์)
  owner/NewFolder.tsx          สร้างโฟลเดอร์ (client)
  api/auth/[...nextauth]/      NextAuth (Google)
  api/download/[id]/           สตรีมไฟล์ + ด่านตรวจชนิดไฟล์
  api/folders/                 list/สร้างโฟลเดอร์
  api/line/webhook/            LINE webhook
lib/  drive.ts auth.ts line.ts visibility.ts format.ts
scripts/get-refresh-token.mjs  ขอ refresh token
```
