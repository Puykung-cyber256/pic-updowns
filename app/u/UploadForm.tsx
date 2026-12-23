"use client";

import { useEffect, useRef, useState } from "react";

type Cat = { id: string; name: string };
const MAX_FILES = 6;
// Vercel caps a serverless request body at ~4.5MB, so limit the combined size.
const MAX_TOTAL_BYTES = Math.floor(4.5 * 1024 * 1024);
const MAX_TOTAL_LABEL = "4.5MB";

function totalSize(files: File[]): number {
  return files.reduce((n, f) => n + f.size, 0);
}

export default function UploadForm({ token }: { token: string }) {
  const [phase, setPhase] = useState<"loading" | "invalid" | "ready" | "uploading" | "done">("loading");
  const [cats, setCats] = useState<Cat[]>([]);
  const [catId, setCatId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [doneCount, setDoneCount] = useState(0);
  const [doneCat, setDoneCat] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Works with a token in the URL, or with no token while an upload window
    // is open (the server decides). Only "invalid" when neither applies.
    (async () => {
      try {
        const res = await fetch(`/api/quick-categories${token ? `?t=${encodeURIComponent(token)}` : ""}`);
        if (!res.ok) {
          setPhase("invalid");
          return;
        }
        const j = await res.json();
        const list: Cat[] = j.categories || [];
        setCats(list);
        setCatId(list[0]?.id || "");
        setPhase("ready");
      } catch {
        setPhase("invalid");
      }
    })();
  }, [token]);

  function pickFiles(list: FileList | null) {
    setErr(null);
    let arr = list ? Array.from(list) : [];
    if (arr.length > MAX_FILES) {
      setErr(`เลือกได้สูงสุด ${MAX_FILES} ไฟล์ต่อครั้ง`);
      arr = arr.slice(0, MAX_FILES);
    }
    if (totalSize(arr) > MAX_TOTAL_BYTES) {
      setErr(`ไฟล์รวมเกิน ${MAX_TOTAL_LABEL} ต่อครั้ง — กรุณาลดจำนวนหรือแบ่งอัปหลายครั้ง`);
    }
    setFiles(arr);
  }

  async function submit() {
    setErr(null);
    if (!catId) {
      setErr("กรุณาเลือกหมวดปลายทาง");
      return;
    }
    if (files.length === 0) {
      setErr("กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์");
      return;
    }
    if (totalSize(files) > MAX_TOTAL_BYTES) {
      setErr(`ไฟล์รวมเกิน ${MAX_TOTAL_LABEL} ต่อครั้ง — กรุณาลดจำนวนหรือแบ่งอัปหลายครั้ง`);
      return;
    }
    setPhase("uploading");
    const fd = new FormData();
    fd.append("t", token);
    fd.append("categoryId", catId);
    files.forEach((f) => fd.append("files", f));
    try {
      const res = await fetch("/api/quick-upload", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setErr(j.error || "อัปโหลดไม่สำเร็จ");
        setPhase("ready");
        return;
      }
      setDoneCount(j.count || files.length);
      setDoneCat(j.categoryName || cats.find((c) => c.id === catId)?.name || "");
      setPhase("done");
    } catch {
      setErr("อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง");
      setPhase("ready");
    }
  }

  function reset() {
    setFiles([]);
    setDoneCount(0);
    if (fileRef.current) fileRef.current.value = "";
    setPhase("ready");
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", padding: "32px 16px" }}>
      <div className="brand" style={{ marginBottom: 22 }}>
        <span className="brand-mark">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="brand-name grotesk">DriveHub<span className="brand-24">24</span></span>
      </div>

      <div className="card" style={{ width: "100%", maxWidth: 460, padding: 24 }}>
        {phase === "loading" && <p className="muted" style={{ margin: 0, textAlign: "center" }}>กำลังโหลด…</p>}

        {phase === "invalid" && (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>🔒</div>
            <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>
              {token ? "ลิงก์หมดอายุหรือไม่ถูกต้อง" : "ต้องมีลิงก์อัปโหลดจาก Admin ก่อน"}
            </h2>
            <p className="muted" style={{ margin: "0 0 16px" }}>
              {token
                ? "ขอให้ Admin สร้างลิงก์/QR ใหม่ แล้วเปิดลิงก์นั้นอีกครั้ง"
                : "หน้านี้อัปโหลดได้เฉพาะเมื่อ Admin สร้างลิงก์/QR ให้ — กรุณาขอลิงก์จาก Admin"}
            </p>
            <a className="btn" href="/login" style={{ padding: "9px 16px", textDecoration: "none" }}>ไปหน้า Admin Login</a>
          </div>
        )}

        {phase === "done" && (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
            <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>อัปโหลดสำเร็จ {doneCount} ไฟล์</h2>
            <p className="muted" style={{ margin: "0 0 18px" }}>
              ส่งเข้าหมวด <b>{doneCat}</b> แล้ว — รอ Admin ตรวจและกดเผยแพร่จึงจะขึ้นหน้าสาธารณะ
            </p>
            <button className="btn" onClick={reset} style={{ padding: "10px 18px" }}>อัปโหลดเพิ่ม</button>
          </div>
        )}

        {(phase === "ready" || phase === "uploading") && (
          <>
            <h1 style={{ margin: "0 0 4px", fontSize: 20 }}>อัปโหลดไฟล์</h1>
            <p className="muted" style={{ margin: "0 0 18px", fontSize: 13.5 }}>
              เลือกหมวดปลายทางและไฟล์ที่ต้องการ (สูงสุด {MAX_FILES} ไฟล์ รวมไม่เกิน {MAX_TOTAL_LABEL}) ไฟล์จะเข้ากล่องรอตรวจก่อน
            </p>

            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>หมวดปลายทาง</label>
            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              disabled={phase === "uploading"}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", font: "inherit", marginBottom: 16, background: "#fff" }}
            >
              {cats.length === 0 && <option value="">— ยังไม่มีหมวด —</option>}
              {cats.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <label style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 6 }}>ไฟล์ (เอกสารหรือรูป)</label>
            <input
              ref={fileRef}
              type="file"
              multiple
              onChange={(e) => pickFiles(e.target.files)}
              disabled={phase === "uploading"}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 10, border: "1.5px dashed #d7cfb8", background: "var(--surface-warm)", font: "inherit", marginBottom: 10 }}
            />
            {files.length > 0 && (
              <ul style={{ margin: "0 0 14px", padding: "0 0 0 2px", listStyle: "none", fontSize: 12.5, color: "var(--text2)" }}>
                {files.map((f, i) => (
                  <li key={i} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>• {f.name}</li>
                ))}
                <li style={{ marginTop: 4, fontWeight: 700, color: totalSize(files) > MAX_TOTAL_BYTES ? "#c0392b" : "var(--text2)" }}>
                  รวม {(totalSize(files) / 1024 / 1024).toFixed(2)}MB / {MAX_TOTAL_LABEL}
                </li>
              </ul>
            )}

            {err && <p style={{ color: "#c0392b", fontSize: 13, margin: "0 0 12px" }}>{err}</p>}

            <button
              className="btn"
              onClick={submit}
              disabled={phase === "uploading" || totalSize(files) > MAX_TOTAL_BYTES}
              style={{ width: "100%", padding: "12px", fontSize: 15 }}
            >
              {phase === "uploading" ? "กำลังอัปโหลด…" : `อัปโหลด ${files.length ? `(${files.length})` : ""}`}
            </button>
          </>
        )}
      </div>

      <p className="muted2" style={{ marginTop: 18, fontSize: 12 }}>ไม่ต้องเข้าสู่ระบบ · ลิงก์นี้ใช้ได้ชั่วคราว</p>
    </div>
  );
}
