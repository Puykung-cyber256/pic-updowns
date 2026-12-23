"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type InboxItem = {
  id: string;
  name: string;
  mimeType: string;
  pendingForName?: string | null;
};

export default function Inbox() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await fetch("/api/inbox");
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(j.error || "โหลดรายการไม่สำเร็จ");
        setItems([]);
      } else {
        setItems(j.files || []);
      }
    } catch {
      setErr("โหลดรายการไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function act(fileId: string, action: "publish" | "delete", pub = true) {
    if (action === "delete" && !confirm("ลบไฟล์นี้ออกจากกล่องรอตรวจ? (ย้ายไปถังขยะ Drive)")) return;
    setBusyId(fileId);
    setErr(null);
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId, action, ...(action === "publish" ? { public: pub } : {}) }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(j.error || "ทำรายการไม่สำเร็จ");
      } else {
        setItems((prev) => prev.filter((x) => x.id !== fileId));
        if (action === "publish") router.refresh();
      }
    } catch {
      setErr("ทำรายการไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="card" style={{ padding: 18, marginBottom: 22 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <span style={{ fontSize: 17 }}>📥</span>
        <h3 style={{ margin: 0, fontSize: 15.5 }}>กล่องรอตรวจ {items.length > 0 && <span className="badge badge-gold" style={{ marginLeft: 4 }}>{items.length}</span>}</h3>
        <button className="btn-ghost" onClick={load} disabled={loading} style={{ marginLeft: "auto", fontSize: 12.5, padding: "4px 10px", border: "1px solid var(--border)", borderRadius: 999, background: "transparent", cursor: "pointer" }}>
          รีเฟรช
        </button>
      </div>
      <p className="muted" style={{ margin: "0 0 12px", fontSize: 13 }}>
        ไฟล์ที่อัปผ่านลิงก์ชั่วคราว กด “เผยแพร่” เพื่อย้ายเข้าหมวดและขึ้นหน้าสาธารณะ
      </p>

      {err && <p style={{ color: "#c0392b", fontSize: 13, margin: "0 0 10px" }}>{err}</p>}

      {loading ? (
        <p className="muted" style={{ margin: 0 }}>กำลังโหลด…</p>
      ) : items.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>ยังไม่มีไฟล์รอตรวจ</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {items.map((it) => {
            const img = it.mimeType.startsWith("image/");
            return (
              <div key={it.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--surface-warm)" }}>
                <span style={{ fontSize: 18 }}>{img ? "🖼️" : "📄"}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.name}</div>
                  <div className="muted2" style={{ fontSize: 12 }}>
                    → {it.pendingForName || "ไม่ระบุหมวด"} · {img ? "รูป (เลือกสาธารณะ/ส่วนตัวตอนเผยแพร่)" : "เอกสาร"}
                  </div>
                </div>
                {img ? (
                  <>
                    <button className="btn" onClick={() => act(it.id, "publish", true)} disabled={busyId === it.id} style={{ padding: "7px 11px", fontSize: 12.5 }}>
                      {busyId === it.id ? "…" : "เผยแพร่ 🌐"}
                    </button>
                    <button onClick={() => act(it.id, "publish", false)} disabled={busyId === it.id} style={{ padding: "7px 11px", fontSize: 12.5, borderRadius: 10, border: "1px solid var(--border)", background: "#fff", color: "var(--ink)", cursor: "pointer" }}>
                      เก็บส่วนตัว 🔒
                    </button>
                  </>
                ) : (
                  <button className="btn" onClick={() => act(it.id, "publish")} disabled={busyId === it.id} style={{ padding: "7px 13px", fontSize: 13 }}>
                    {busyId === it.id ? "…" : "เผยแพร่"}
                  </button>
                )}
                <button onClick={() => act(it.id, "delete")} disabled={busyId === it.id} aria-label="ลบ" style={{ padding: "7px 10px", fontSize: 13, borderRadius: 10, border: "1px solid #e4c3c3", background: "#fff", color: "#c0392b", cursor: "pointer" }}>
                  ลบ
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
