// Helper: ขอ GOOGLE_REFRESH_TOKEN ของบัญชี Drive เจ้าของ (รันในเครื่องครั้งเดียว)
//   1) เติม GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET ใน .env.local
//   2) npm run get-token
//   3) ทำตามลิงก์ที่ขึ้นใน terminal แล้วก๊อป refresh token ไปใส่ .env.local
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { google } from "googleapis";

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnv(".env.local");
loadEnv(".env");

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("❌ ต้องใส่ GOOGLE_CLIENT_ID และ GOOGLE_CLIENT_SECRET ใน .env.local ก่อน");
  process.exit(1);
}

const PORT = 5555;
const redirectUri = `http://localhost:${PORT}/oauth2callback`;
const oauth2 = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
const scopes = ["https://www.googleapis.com/auth/drive"];
const url = oauth2.generateAuthUrl({ access_type: "offline", prompt: "consent", scope: scopes });

console.log(`\n1) ไปที่ Google Cloud Console → OAuth client → Authorized redirect URIs เพิ่มบรรทัดนี้:\n   ${redirectUri}\n`);
console.log(`2) เปิดลิงก์นี้ในเบราว์เซอร์แล้วกดอนุญาต (ใช้บัญชีเจ้าของ Drive):\n\n${url}\n`);

const server = http.createServer(async (req, res) => {
  if (!req.url || !req.url.startsWith("/oauth2callback")) {
    res.writeHead(404);
    res.end();
    return;
  }
  const u = new URL(req.url, redirectUri);
  const code = u.searchParams.get("code");
  if (!code) {
    res.writeHead(400);
    res.end("no code");
    return;
  }
  try {
    const { tokens } = await oauth2.getToken(code);
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<h2>สำเร็จ! กลับไปดู refresh token ใน Terminal ได้เลย — ปิดหน้านี้ได้</h2>");
    console.log("\n✅ ก๊อปบรรทัดนี้ไปใส่ .env.local:\n");
    console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token || ""}\n`);
    if (!tokens.refresh_token) {
      console.log("⚠️ ไม่ได้ refresh_token — ไปถอนสิทธิ์แอปที่ https://myaccount.google.com/permissions แล้วรันใหม่");
    }
    setTimeout(() => process.exit(0), 500);
  } catch (e) {
    res.writeHead(500);
    res.end(String(e));
    console.error(e);
  }
});
server.listen(PORT, () => console.log(`รอรับ callback ที่ http://localhost:${PORT} …\n`));
