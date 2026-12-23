"use client";

import { useState } from "react";
import QRCode from "qrcode";

const TTL_OPTIONS = [15, 30, 60];

export default function UploadLink() {
  const [minutes, setMinutes] = useState(30);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [closed, setClosed] = useState(false);

  async function create() {
    setBusy(true);
    setErr(null);
    setCopied(false);
    setClosed(false);
    try {
      const res = await fetch("/api/upload-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(j.error || "สร้างลิงก์ไม่สำเร็จ");
        return;
      }
      setUrl(j.url);
      setExpiresAt(j.expiresAt);
      setQr(await QRCode.toDataURL(j.url, { margin: 1, width: 240 }));
    } catch {
      setErr("สร้างลิงก์ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  async function closeWindow() {
    setClosing(true);
    setErr(null);
    try {
      const res = await fetch("/api/upload-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setErr(j.error || "ปิดรับอัปโหลดไม่สำเร็จ");
        return;
      }
      setUrl("");
      setQr("");
      setExpiresAt(0);
      setClosed(true);
    } catch {
      setErr("ปิดรับอัปโหลดไม่สำเร็จ");
    } finally {
      setClosing(false);
    }
  }

  const expiryText = expiresAt
    ? new Date(expiresAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <div className="card" style={{ padding: 18, marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14" stroke="#0e8c9e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h3 style={{ margin: 0, fontSize: 15.5 }}>ลิงก์อัปโหลดชั่วคราว</h3>
      </div>
      <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>
        สร้างลิงก์/QR ให้เปิดบนเครื่องสาธารณะเพื่ออัปไฟล์ โดยไม่ต้องเข้าสู่ระบบ Google
      </p>

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <label style={{ fontSize: 13, color: "var(--text2)" }}>อายุลิงก์</label>
        <select
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          disabled={busy}
          style={{ padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", font: "inherit", background: "#fff" }}
        >
          {TTL_OPTIONS.map((m) => (
            <option key={m} value={m}>{m} นาที</option>
          ))}
        </select>
        <button className="btn" onClick={create} disabled={busy} style={{ padding: "9px 16px" }}>
          {busy ? "กำลังสร้าง…" : url ? "สร้างลิงก์ใหม่" : "สร้างลิงก์อัปโหลด"}
        </button>
      </div>

      {err && <p style={{ color: "#c0392b", fontSize: 13, margin: "10px 0 0" }}>{err}</p>}

      {url && (
        <div style={{ marginTop: 16, display: "flex", gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {qr && <img src={qr} alt="QR code ลิงก์อัปโหลด" width={140} height={140} style={{ borderRadius: 12, border: "1px solid var(--border)" }} />}
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
                style={{ flex: 1, minWidth: 0, padding: "9px 11px", borderRadius: 10, border: "1px solid var(--border)", font: "inherit", fontSize: 12.5, color: "var(--text2)" }}
              />
              <button className="btn" onClick={copy} style={{ padding: "9px 14px" }}>
                {copied ? "คัดลอกแล้ว" : "คัดลอก"}
              </button>
            </div>
            <p className="muted2" style={{ margin: "8px 0 0", fontSize: 12 }}>
              หมดอายุเวลา {expiryText} · ระหว่างนี้หน้า <b>/u</b> เปิดรับอัปโหลดได้เลย (สแกน QR, เปิดลิงก์ หรือกดปุ่ม Upload หน้าสาธารณะ)
            </p>
            <button
              onClick={closeWindow}
              disabled={closing}
              style={{ marginTop: 10, padding: "7px 13px", fontSize: 12.5, borderRadius: 999, border: "1px solid #e4c3c3", background: "#fff", color: "#c0392b", cursor: "pointer" }}
            >
              {closing ? "กำลังปิด…" : "ปิดรับอัปโหลดตอนนี้"}
            </button>
          </div>
        </div>
      )}

      {closed && (
        <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--green-dark)" }}>
          ✅ ปิดรับอัปโหลดแล้ว — หน้า /u จะใช้ไม่ได้จนกว่าจะสร้างลิงก์ใหม่
        </p>
      )}
    </div>
  );
}
