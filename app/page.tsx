import Link from "next/link";
import {
  listCategories,
  listChildren,
  folderTrail,
  searchFiles,
  ROOT_FOLDER_ID,
  type DriveFile,
} from "@/lib/drive";
import { isImage, isFolder } from "@/lib/visibility";
import { fmtSize, fmtDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: { cat?: string; q?: string };
}) {
  const q = (searchParams.q || "").trim();
  let categories: DriveFile[] = [];
  let subFolders: DriveFile[] = [];
  let files: DriveFile[] = [];
  let trail: DriveFile[] = [];
  let activeId = "";
  let activeName = "เอกสารทั้งหมด";
  let error: string | null = null;

  // Documents are public; images only when the Admin has published them (public=1).
  const onlyPublic = (f: DriveFile) =>
    !isFolder(f.mimeType) && (!isImage(f.mimeType) || f.appProperties?.public === "1");

  try {
    categories = await listCategories();
    if (q) {
      // Search the whole library; show matching folders + public files only.
      const results = await searchFiles(q);
      subFolders = results.filter((f) => isFolder(f.mimeType));
      files = results.filter(onlyPublic);
    } else {
      activeId = searchParams.cat || categories[0]?.id || ROOT_FOLDER_ID;
      const children = await listChildren(activeId);
      subFolders = children.filter((f) => isFolder(f.mimeType));
      files = children.filter(onlyPublic);
      trail = await folderTrail(activeId);
      activeName =
        trail[trail.length - 1]?.name ||
        categories.find((c) => c.id === activeId)?.name ||
        "เอกสารทั้งหมด";
    }
  } catch (e) {
    error = (e as Error).message;
  }

  // Highlight the top-level category in the sidebar even when drilled into a subfolder.
  const topId = trail[0]?.id || activeId;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-name grotesk">DriveHub<span className="brand-24">24</span></span>
          <span className="chip chip-green" style={{ marginLeft: 4 }}>File Download</span>
        </div>
        <form className="search" action="/" role="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="#6e7b7c" strokeWidth="1.8" />
            <path d="m20 20-3.2-3.2" stroke="#6e7b7c" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input type="text" name="q" defaultValue={q} placeholder="ค้นหาไฟล์ทั้งคลัง…" aria-label="ค้นหาไฟล์" />
        </form>
        <Link href="/u" className="btn-ghost" title="สำหรับ Admin — ต้องมีลิงก์/QR ที่สร้างไว้">Upload</Link>
        <Link href="/login" className="btn-ghost">Admin Login</Link>
      </header>

      {error ? (
        <div className="content">
          <SetupNotice error={error} />
        </div>
      ) : (
        <div className="layout">
          <aside className="sidebar">
            <p className="muted2" style={{ margin: "0 0 10px 6px", fontSize: 12, fontWeight: 700, letterSpacing: ".6px", textTransform: "uppercase" }}>
              หมวดหมู่ที่เปิดให้โหลด
            </p>
            <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {categories.length === 0 && (
                <span className="muted" style={{ padding: "8px 12px", fontSize: 14 }}>ยังไม่มีหมวดหมู่</span>
              )}
              {categories.map((c) => (
                <Link key={c.id} href={`/?cat=${c.id}`} className={`cat${c.id === topId ? " active" : ""}`}>
                  <span className="cat-ic">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M4 7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" stroke={c.id === topId ? "#0e8c9e" : "#6e7b7c"} strokeWidth="1.7" />
                    </svg>
                  </span>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                </Link>
              ))}
            </nav>

            <div style={{ marginTop: 24, padding: 15, borderRadius: 14, background: "var(--gold-soft)", border: "1px solid var(--gold-border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 13, color: "var(--gold-dark)", marginBottom: 6 }}>
                <LockIcon color="#c2951f" /> รูปเป็นส่วนตัวโดยปริยาย
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "#9a7d2e", lineHeight: 1.55 }}>
                เอกสารทุกไฟล์โหลดได้ — ส่วนรูปจะแสดงที่นี่เฉพาะที่ Admin กดเผยแพร่แล้วเท่านั้น
              </p>
            </div>
          </aside>

          <main className="content">
            {q ? (
              <div style={{ margin: "0 0 20px" }}>
                <h1 style={{ margin: "0 0 4px", fontSize: 22, letterSpacing: "-.2px" }}>ผลการค้นหา “{q}”</h1>
                <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                  พบ {subFolders.length + files.length} รายการในทั้งคลัง ·{" "}
                  <Link href="/" style={{ color: "#0e8c9e", textDecoration: "none" }}>ล้างการค้นหา</Link>
                </p>
              </div>
            ) : (
              <>
                {trail.length > 1 && (
                  <nav
                    aria-label="breadcrumb"
                    style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, margin: "0 0 10px", fontSize: 13 }}
                  >
                    {trail.map((f, i) => (
                      <span key={f.id} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        {i > 0 && <span style={{ color: "#9aa7a8" }}>/</span>}
                        {i === trail.length - 1 ? (
                          <span style={{ color: "#1a2b2c", fontWeight: 600 }}>{f.name}</span>
                        ) : (
                          <Link href={`/?cat=${f.id}`} style={{ color: "#0e8c9e", textDecoration: "none" }}>{f.name}</Link>
                        )}
                      </span>
                    ))}
                  </nav>
                )}
                <h1 style={{ margin: "0 0 4px", fontSize: 22, letterSpacing: "-.2px" }}>{activeName}</h1>
                <p className="muted" style={{ margin: "0 0 20px", fontSize: 14 }}>
                  ไฟล์สาธารณะที่ทุกคนดาวน์โหลดได้ — ไม่ต้องเข้าสู่ระบบ
                </p>
              </>
            )}

            {subFolders.length > 0 && (
              <div className="card" style={{ marginBottom: 16 }}>
                {subFolders.map((d) => (
                  <Link key={d.id} href={`/?cat=${d.id}`} className="row" style={{ textDecoration: "none", color: "inherit" }}>
                    <span style={{ flex: 1, display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                      <FolderIcon />
                      <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</span>
                    </span>
                    <span className="muted" style={{ flex: "0 0 90px", fontSize: 12 }}>โฟลเดอร์</span>
                    <span className="muted" style={{ flex: "0 0 90px", fontSize: 12 }}></span>
                    <span style={{ flex: "0 0 132px", display: "flex", justifyContent: "flex-end", paddingRight: 8 }}>
                      <ChevronIcon />
                    </span>
                  </Link>
                ))}
              </div>
            )}

            {files.length > 0 && (
              <div className="card">
                {files.map((f) => (
                  <div key={f.id} className="row">
                    <span style={{ flex: 1, display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
                      <FileIcon />
                      <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                    </span>
                    <span className="muted" style={{ flex: "0 0 90px", fontSize: 12 }}>{fmtSize(f.size)}</span>
                    <span className="muted" style={{ flex: "0 0 90px", fontSize: 12 }}>{fmtDate(f.modifiedTime)}</span>
                    <span style={{ flex: "0 0 132px" }}>
                      <a className="btn" href={`/api/download/${f.id}`} style={{ padding: "8px 14px", fontSize: 13 }}>
                        <DownloadIcon /> ดาวน์โหลด
                      </a>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {subFolders.length === 0 && files.length === 0 && (
              <div className="card" style={{ padding: 28, textAlign: "center" }}>
                <p className="muted" style={{ margin: 0 }}>
                  {q ? `ไม่พบรายการที่ตรงกับ “${q}”` : "ยังไม่มีไฟล์หรือโฟลเดอร์ในหมวดนี้"}
                </p>
              </div>
            )}
          </main>
        </div>
      )}
    </>
  );
}

function SetupNotice({ error }: { error: string }) {
  return (
    <div className="notice">
      <h2>ยังตั้งค่าไม่เสร็จ</h2>
      <p className="muted" style={{ marginTop: 0 }}>{error}</p>
      <p>ทำตามขั้นตอนใน <code>README.md</code> เพื่อเชื่อม Google Drive:</p>
      <ol>
        <li>คัดลอก <code>.env.example</code> เป็น <code>.env.local</code></li>
        <li>สร้าง OAuth client ที่ Google Cloud Console แล้วเติม <code>GOOGLE_CLIENT_ID / SECRET</code></li>
        <li>รัน <code>npm run get-token</code> เพื่อรับ <code>GOOGLE_REFRESH_TOKEN</code></li>
        <li>ใส่ <code>OWNER_EMAILS</code> และ (ถ้าใช้ LINE) ค่า LINE ต่าง ๆ</li>
      </ol>
    </div>
  );
}

function LockIcon({ color = "#c2951f" }: { color?: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke={color} strokeWidth="1.8" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke={color} strokeWidth="1.8" />
    </svg>
  );
}
function FileIcon() {
  return (
    <span style={{ width: 34, height: 34, borderRadius: 8, background: "#e1f1f2", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" stroke="#0e8c9e" strokeWidth="1.6" />
        <path d="M14 3v5h5" stroke="#0e8c9e" strokeWidth="1.6" />
      </svg>
    </span>
  );
}
function FolderIcon() {
  return (
    <span style={{ width: 34, height: 34, borderRadius: 8, background: "#fdf3d9", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" stroke="#c2951f" strokeWidth="1.6" />
      </svg>
    </span>
  );
}
function ChevronIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m9 6 6 6-6 6" stroke="#9aa7a8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function DownloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
