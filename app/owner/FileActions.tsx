"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Folder = { id: string; name: string; path: string };

const btn: React.CSSProperties = {
  padding: "5px 10px",
  fontSize: 12.5,
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "#fff",
  color: "var(--ink)",
  cursor: "pointer",
};

export default function FileActions({
  fileId,
  isImage,
  isPublic,
}: {
  fileId: string;
  isImage: boolean;
  isPublic: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [dest, setDest] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function openMove() {
    setMoveOpen(true);
    setErr(null);
    if (folders) return;
    try {
      const res = await fetch("/api/folders");
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(j.error || "โหลดโฟลเดอร์ไม่สำเร็จ");
        return;
      }
      setFolders(j.folders || []);
    } catch {
      setErr("โหลดโฟลเดอร์ไม่สำเร็จ");
    }
  }

  async function doMove() {
    if (!dest) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId, action: "move", destId: dest }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) setErr(j.error || "ย้ายไม่สำเร็จ");
      else {
        setMoveOpen(false);
        router.refresh();
      }
    } catch {
      setErr("ย้ายไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublic() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId, action: "setPublic", public: !isPublic }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) setErr(j.error || "เปลี่ยนไม่สำเร็จ");
      else router.refresh();
    } catch {
      setErr("เปลี่ยนไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 8, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {isImage && (
          <button onClick={togglePublic} disabled={busy} style={btn}>
            {isPublic ? "🔒 ทำเป็นส่วนตัว" : "🌐 เผยแพร่สาธารณะ"}
          </button>
        )}
        <button onClick={openMove} disabled={busy} style={btn}>
          📁 ย้าย
        </button>
      </div>
      {moveOpen && (
        <div style={{ marginTop: 8, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={dest}
            onChange={(e) => setDest(e.target.value)}
            disabled={!folders || busy}
            style={{ flex: 1, minWidth: 140, padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", fontSize: 12.5 }}
          >
            <option value="">{folders ? "เลือกโฟลเดอร์…" : "กำลังโหลด…"}</option>
            {folders?.map((f) => (
              <option key={f.id} value={f.id}>
                {f.path}
              </option>
            ))}
          </select>
          <button
            onClick={doMove}
            disabled={!dest || busy}
            style={{ ...btn, background: "var(--teal)", color: "#fff", borderColor: "var(--teal)" }}
          >
            {busy ? "…" : "ย้าย"}
          </button>
          <button onClick={() => setMoveOpen(false)} disabled={busy} style={btn}>
            ยกเลิก
          </button>
        </div>
      )}
      {err && <p style={{ color: "#c0392b", fontSize: 12, margin: "6px 0 0" }}>{err}</p>}
    </div>
  );
}
