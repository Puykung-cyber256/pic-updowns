"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewFolder({ parentId }: { parentId?: string }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function create() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, parentId }),
      });
      if (res.ok) {
        setName("");
        router.refresh();
      } else {
        const j = await res.json().catch(() => ({}));
        alert(j.error || "สร้างโฟลเดอร์ไม่สำเร็จ");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "var(--surface-warm)",
        border: "1.5px dashed #d7cfb8",
        borderRadius: 14,
        padding: 10,
      }}
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && create()}
        placeholder="ชื่อโฟลเดอร์ใหม่"
        aria-label="ชื่อโฟลเดอร์ใหม่"
        style={{ flex: 1, minWidth: 0, border: 0, background: "transparent", outline: "none", font: "inherit", color: "var(--ink)", padding: "4px 6px" }}
      />
      <button className="btn" onClick={create} disabled={busy} style={{ padding: "8px 12px", fontSize: 13 }}>
        {busy ? "กำลังสร้าง…" : "สร้าง"}
      </button>
    </div>
  );
}
