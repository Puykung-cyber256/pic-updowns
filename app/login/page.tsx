"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";

export default function LoginPage() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 24px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 980,
          background: "#fff",
          border: "1px solid var(--border)",
          borderRadius: 24,
          overflow: "hidden",
          boxShadow: "0 20px 60px rgba(37,54,56,.10)",
          display: "flex",
          flexWrap: "wrap",
        }}
      >
        {/* Brand panel */}
        <div
          style={{
            flex: "1 1 420px",
            minWidth: 0,
            background: "linear-gradient(155deg,#0e8c9e,#1fa06f)",
            color: "#fff",
            padding: "48px 44px",
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <span style={{ width: 40, height: 40, borderRadius: 11, background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="grotesk" style={{ fontWeight: 700, fontSize: 22 }}>DriveHub<span className="brand-24">24</span></span>
          </div>
          <div>
            <h1 style={{ margin: "0 0 10px", fontSize: 30, lineHeight: 1.25, letterSpacing: "-.3px" }}>มุมมองเจ้าของ</h1>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: "rgba(255,255,255,.9)" }}>
              เข้าสู่ระบบเพื่อดู <b>รูปภาพส่วนตัว</b> และจัดการไฟล์ทั้งหมด — รูปจะเห็นได้เฉพาะตรงนี้เท่านั้น
            </p>
          </div>
          <div style={{ marginTop: "auto", fontSize: 12, color: "rgba(255,255,255,.75)" }}>
            🔒 ปลอดภัยด้วย Google OAuth · โฮสต์บน Vercel
          </div>
        </div>

        {/* Sign in panel */}
        <div style={{ flex: "1 1 380px", minWidth: 0, padding: "48px 44px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <span className="chip chip-gold" style={{ alignSelf: "flex-start", marginBottom: 18 }}>เฉพาะเจ้าของ</span>
          <h2 style={{ margin: "0 0 6px", fontSize: 24, letterSpacing: "-.2px" }}>เข้าสู่ระบบ</h2>
          <p className="muted" style={{ margin: "0 0 26px", fontSize: 14, lineHeight: 1.6 }}>
            ใช้บัญชี Google เจ้าของ Drive เพื่อดูรูปและไฟล์ทั้งหมด
          </p>

          <button
            onClick={() => signIn("google", { callbackUrl: "/owner" })}
            style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 12,
              background: "#fff", border: "1.5px solid var(--border)", borderRadius: 13,
              padding: 15, color: "var(--ink)", fontWeight: 600, fontSize: 15, cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M21.6 12.23c0-.68-.06-1.33-.17-1.96H12v3.71h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.89-1.74 2.99-4.3 2.99-7.27Z" fill="#4285F4" />
              <path d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.23-2.5c-.9.6-2.04.95-3.39.95-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A9.99 9.99 0 0 0 12 22Z" fill="#34A853" />
              <path d="M6.41 13.91a5.99 5.99 0 0 1 0-3.82V7.5H3.07a10 10 0 0 0 0 9l3.34-2.59Z" fill="#FBBC05" />
              <path d="M12 5.98c1.47 0 2.78.5 3.82 1.49l2.85-2.85C16.96 2.99 14.7 2 12 2A9.99 9.99 0 0 0 3.07 7.5l3.34 2.59C7.2 7.74 9.4 5.98 12 5.98Z" fill="#EA4335" />
            </svg>
            เข้าสู่ระบบด้วย Google
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0 18px" }}>
            <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
            <span style={{ fontSize: 12, color: "#b9b199" }}>หรือ</span>
            <span style={{ flex: 1, height: 1, background: "var(--border)" }} />
          </div>

          <Link href="/" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "var(--teal)", fontWeight: 600, fontSize: 14 }}>
            ดูไฟล์เอกสารสาธารณะ โดยไม่ต้องเข้าสู่ระบบ →
          </Link>
        </div>
      </div>
    </div>
  );
}
