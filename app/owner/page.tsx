import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions, isOwnerEmail } from "@/lib/auth";
import {
  listCategories,
  listChildren,
  searchFiles,
  isPublicImage,
  ROOT_FOLDER_ID,
  type DriveFile,
} from "@/lib/drive";
import { isImage, isFolder } from "@/lib/visibility";
import { fmtSize, fmtDate } from "@/lib/format";
import NewFolder from "./NewFolder";
import UploadLink from "./UploadLink";
import Inbox from "./Inbox";
import FileActions from "./FileActions";

export const dynamic = "force-dynamic";

export default async function OwnerPage({
  searchParams,
}: {
  searchParams: { cat?: string; q?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!isOwnerEmail(session?.user?.email)) {
    redirect("/login");
  }

  const q = (searchParams.q || "").trim();
  let categories: DriveFile[] = [];
  let folders: DriveFile[] = [];
  let files: DriveFile[] = [];
  let activeId = "";
  let activeName = "คลังไฟล์";
  let error: string | null = null;

  try {
    categories = await listCategories();
    if (q) {
      // Admin search across the whole library (sees every file, images included).
      const results = await searchFiles(q);
      folders = results.filter((f) => isFolder(f.mimeType));
      files = results.filter((f) => !isFolder(f.mimeType));
    } else {
      activeId = searchParams.cat || categories[0]?.id || ROOT_FOLDER_ID;
      activeName = categories.find((c) => c.id === activeId)?.name || "คลังไฟล์";
      const children = await listChildren(activeId);
      folders = children.filter((f) => isFolder(f.mimeType));
      files = children.filter((f) => !isFolder(f.mimeType));
    }
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <>
      <header className="topbar" style={{ position: "sticky", top: 0, zIndex: 5 }}>
        <div className="brand">
          <span className="brand-mark">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-name grotesk">DriveHub<span className="brand-24">24</span></span>
        </div>
        <form className="search" action="/owner" role="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="7" stroke="#6e7b7c" strokeWidth="1.8" />
            <path d="m20 20-3.2-3.2" stroke="#6e7b7c" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <input type="text" name="q" defaultValue={q} placeholder="ค้นหาไฟล์ทั้งคลัง…" aria-label="ค้นหาไฟล์" />
        </form>
        <span className="chip chip-teal">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" stroke="#0e8c9e" strokeWidth="1.7" />
            <circle cx="12" cy="12" r="2.6" stroke="#0e8c9e" strokeWidth="1.7" />
          </svg>
          มุมมอง Admin
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 4px 4px 12px", border: "1px solid var(--border)", borderRadius: 999 }}>
          <span style={{ fontSize: 13, color: "var(--text2)", fontWeight: 600, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {session?.user?.name || session?.user?.email}
          </span>
          <a href="/api/auth/signout?callbackUrl=/" title="ออกจากระบบ" style={{ width: 32, height: 32, borderRadius: 999, background: "var(--teal)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M15 12H4m0 0 4-4m-4 4 4 4M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </header>

      {error ? (
        <div className="content">
          <div className="notice">
            <h2>ยังตั้งค่าไม่เสร็จ</h2>
            <p className="muted" style={{ marginTop: 0 }}>{error}</p>
            <p>ดูขั้นตอนใน <code>README.md</code></p>
          </div>
        </div>
      ) : (
        <div className="layout">
          <aside className="sidebar">
            <p className="muted2" style={{ margin: "0 0 10px 6px", fontSize: 12, fontWeight: 700, letterSpacing: ".6px", textTransform: "uppercase" }}>
              หมวดหมู่โฟลเดอร์
            </p>
            <nav style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {categories.map((c) => (
                <Link key={c.id} href={`/owner?cat=${c.id}`} className={`cat${c.id === activeId ? " active" : ""}`}>
                  <span className="cat-ic">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M4 7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" stroke={c.id === activeId ? "#0e8c9e" : "#6e7b7c"} strokeWidth="1.7" />
                    </svg>
                  </span>
                  <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span>
                </Link>
              ))}
            </nav>

            <div style={{ marginTop: 22, padding: "14px 15px", borderRadius: 14, background: "var(--surface-warm)", border: "1px solid var(--border)" }}>
              <p className="muted2" style={{ margin: "0 0 9px", fontSize: 12, fontWeight: 700 }}>คำอธิบายสัญลักษณ์</p>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--gold-dark)", marginBottom: 7 }}>
                <LockIcon /> รูป = ส่วนตัว (เห็นเฉพาะคุณ)
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--green-dark)" }}>
                <GlobeIcon /> เอกสาร = สาธารณะ (โหลดได้)
              </div>
            </div>
          </aside>

          <main className="content">
            {!q && (
              <>
                <UploadLink />
                <Inbox />
              </>
            )}

            {q ? (
              <div style={{ marginBottom: 18 }}>
                <h2 style={{ margin: "0 0 4px", fontSize: 19 }}>ผลการค้นหา “{q}”</h2>
                <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
                  พบ {folders.length + files.length} รายการในทั้งคลัง ·{" "}
                  <Link href="/owner" style={{ color: "#0e8c9e", textDecoration: "none" }}>ล้างการค้นหา</Link>
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18, fontSize: 15 }} className="muted">
                <span>คลังไฟล์</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke="#bdb7a4" strokeWidth="1.8" strokeLinecap="round" /></svg>
                <span style={{ color: "var(--ink)", fontWeight: 700, fontSize: 18 }}>{activeName}</span>
              </div>
            )}

            {(folders.length > 0 || !q) && (
              <>
                <p className="muted2" style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 700, letterSpacing: ".4px" }}>โฟลเดอร์</p>
                <div className="grid" style={{ marginBottom: 26 }}>
                  {folders.map((f) => (
                    <Link key={f.id} href={`/owner?cat=${f.id}`} className="card filecard" style={{ display: "flex", alignItems: "center", gap: 12, padding: 14 }}>
                      <span style={{ width: 38, height: 38, borderRadius: 10, background: "var(--teal-soft)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h3l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z" stroke="#0e8c9e" strokeWidth="1.7" /></svg>
                      </span>
                      <span style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
                    </Link>
                  ))}
                  {!q && <NewFolder parentId={activeId} />}
                </div>
              </>
            )}

            <p className="muted2" style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 700, letterSpacing: ".4px" }}>ไฟล์</p>
            {files.length === 0 ? (
              <div className="card" style={{ padding: 28, textAlign: "center" }}>
                <p className="muted" style={{ margin: 0 }}>{q ? "ไม่พบไฟล์ที่ตรงกับคำค้น" : "ยังไม่มีไฟล์ในหมวดนี้"}</p>
              </div>
            ) : (
              <div className="grid">
                {files.map((f) => {
                  const img = isImage(f.mimeType);
                  const pub = img ? isPublicImage(f) : true;
                  return (
                    <article key={f.id} className="card filecard">
                      <a href={`/api/download/${f.id}`} target="_blank" rel="noreferrer" style={{ display: "block" }}>
                        <div className="thumb" style={img ? undefined : { background: "#f3f0e7" }}>
                          {img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/api/download/${f.id}`} alt={f.name} loading="lazy" />
                          ) : (
                            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                              <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" stroke="#d97b57" strokeWidth="1.6" />
                              <path d="M14 3v5h5" stroke="#d97b57" strokeWidth="1.6" />
                            </svg>
                          )}
                          {img && !pub ? (
                            <span className="badge badge-gold"><LockIcon color="#fff" small /> ส่วนตัว</span>
                          ) : (
                            <span className="badge badge-green"><GlobeIcon color="#fff" small /> สาธารณะ</span>
                          )}
                        </div>
                      </a>
                      <div style={{ padding: "11px 12px" }}>
                        <div style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                          <span className="muted2" style={{ fontSize: 11 }}>{fmtSize(f.size)} · {fmtDate(f.modifiedTime)}</span>
                          <a href={`/api/download/${f.id}`} aria-label="ดาวน์โหลด">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14" stroke="#0e8c9e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          </a>
                        </div>
                        <FileActions fileId={f.id} isImage={img} isPublic={pub} />
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      )}
    </>
  );
}

function LockIcon({ color = "#c2951f", small = false }: { color?: string; small?: boolean }) {
  const s = small ? 10 : 14;
  const w = small ? 2.4 : 1.8;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke={color} strokeWidth={w} />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke={color} strokeWidth={w} />
    </svg>
  );
}
function GlobeIcon({ color = "#1fa06f", small = false }: { color?: string; small?: boolean }) {
  const s = small ? 10 : 14;
  const w = small ? 2.4 : 1.8;
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth={w} />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" stroke={color} strokeWidth={small ? 2 : 1.5} />
    </svg>
  );
}
