import { google, type drive_v3 } from "googleapis";
import { Readable } from "node:stream";
import { FOLDER_MIME, isImage } from "@/lib/visibility";

/**
 * A single OAuth2 client authenticated as the Drive OWNER via a long-lived
 * refresh token. The whole app acts on the owner's behalf, so every file
 * lives in the owner's personal Google Drive (not a service account).
 */
export function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า Google Drive — ต้องมี GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET และ GOOGLE_REFRESH_TOKEN"
    );
  }
  const oauth2 = new google.auth.OAuth2(clientId, clientSecret);
  oauth2.setCredentials({ refresh_token: refreshToken });
  return oauth2;
}

export function getDrive(): drive_v3.Drive {
  return google.drive({ version: "v3", auth: getOAuth2Client() });
}

/** Root folder that holds every category folder. "root" = My Drive top level. */
export const ROOT_FOLDER_ID = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || "root";

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string | null;
  modifiedTime?: string | null;
  thumbnailLink?: string | null;
  appProperties?: Record<string, string> | null;
};

/**
 * Inbox folder (under the root) that holds uploads from the public /u page
 * until the Admin publishes them. It is deliberately excluded from the public
 * category list so pending files are never shown before review.
 */
export const INBOX_NAME = "📥 inbox-รอตรวจ (อย่าลบ)";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

/** Category folders = subfolders directly under the root folder (inbox hidden). */
export async function listCategories(): Promise<DriveFile[]> {
  const drive = getDrive();
  const res = await drive.files.list({
    q: `'${ROOT_FOLDER_ID}' in parents and mimeType='${FOLDER_MIME}' and trashed=false`,
    fields: "files(id,name,mimeType)",
    orderBy: "name",
    pageSize: 200,
  });
  return (res.data.files ?? []).filter((f) => f.name !== INBOX_NAME) as DriveFile[];
}

export async function listChildren(folderId: string): Promise<DriveFile[]> {
  const drive = getDrive();
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed=false`,
    fields: "files(id,name,mimeType,size,modifiedTime,thumbnailLink,appProperties)",
    orderBy: "folder,modifiedTime desc",
    pageSize: 500,
  });
  return (res.data.files ?? []) as DriveFile[];
}

export async function getFile(id: string): Promise<DriveFile> {
  const drive = getDrive();
  const res = await drive.files.get({
    fileId: id,
    fields: "id,name,mimeType,size,modifiedTime,appProperties",
  });
  return res.data as DriveFile;
}

/**
 * Breadcrumb trail of folders from the top category down to `folderId`
 * (inclusive), stopping at the configured root. Returns [] for the root
 * itself. Walks up via each folder's parent, capped to avoid loops.
 */
export async function folderTrail(folderId: string): Promise<DriveFile[]> {
  if (!folderId || folderId === ROOT_FOLDER_ID) return [];
  const drive = getDrive();
  const trail: DriveFile[] = [];
  let currentId: string | undefined = folderId;
  for (let i = 0; i < 12; i++) {
    if (!currentId || currentId === ROOT_FOLDER_ID) break;
    const fileId: string = currentId;
    let f: drive_v3.Schema$File;
    try {
      const res = await drive.files.get({
        fileId,
        fields: "id,name,mimeType,parents",
      });
      f = res.data;
    } catch {
      break;
    }
    trail.unshift({ id: f.id!, name: f.name!, mimeType: f.mimeType! });
    const parent: string | undefined = f.parents?.[0] ?? undefined;
    if (!parent || parent === ROOT_FOLDER_ID) break;
    currentId = parent;
  }
  return trail;
}

export async function downloadFile(id: string): Promise<Readable> {
  const drive = getDrive();
  const res = await drive.files.get(
    { fileId: id, alt: "media" },
    { responseType: "stream" }
  );
  return res.data as unknown as Readable;
}

export async function createFolder(name: string, parentId: string = ROOT_FOLDER_ID): Promise<DriveFile> {
  const drive = getDrive();
  const res = await drive.files.create({
    requestBody: { name, mimeType: FOLDER_MIME, parents: [parentId] },
    fields: "id,name,mimeType",
  });
  return res.data as DriveFile;
}

/** Find a folder by name under a parent, or create it. */
export async function ensureFolder(name: string, parentId: string = ROOT_FOLDER_ID): Promise<DriveFile> {
  const drive = getDrive();
  const res = await drive.files.list({
    q: `'${parentId}' in parents and mimeType='${FOLDER_MIME}' and name='${esc(name)}' and trashed=false`,
    fields: "files(id,name,mimeType)",
    pageSize: 1,
  });
  if (res.data.files && res.data.files.length > 0) return res.data.files[0] as DriveFile;
  return createFolder(name, parentId);
}

export async function uploadFile(opts: {
  name: string;
  mimeType: string;
  body: Readable;
  parentId: string;
  appProperties?: Record<string, string>;
}): Promise<DriveFile & { webViewLink?: string | null }> {
  const drive = getDrive();
  const res = await drive.files.create({
    requestBody: {
      name: opts.name,
      parents: [opts.parentId],
      ...(opts.appProperties ? { appProperties: opts.appProperties } : {}),
    },
    media: { mimeType: opts.mimeType, body: opts.body },
    fields: "id,name,mimeType,webViewLink",
  });
  return res.data as DriveFile & { webViewLink?: string | null };
}

/** The inbox folder id (created on first use), under the root folder. */
export async function getInboxFolderId(): Promise<string> {
  const f = await ensureFolder(INBOX_NAME, ROOT_FOLDER_ID);
  return f.id;
}

export type InboxFile = DriveFile & {
  pendingFor?: string | null;
  pendingForName?: string | null;
};

/** Files currently waiting in the inbox, newest first. */
export async function listInbox(): Promise<InboxFile[]> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  const res = await drive.files.list({
    q: `'${inbox}' in parents and trashed=false`,
    fields: "files(id,name,mimeType,size,modifiedTime,appProperties)",
    orderBy: "modifiedTime desc",
    pageSize: 200,
  });
  return (res.data.files ?? []).map((f) => ({
    id: f.id!,
    name: f.name!,
    mimeType: f.mimeType!,
    size: f.size,
    modifiedTime: f.modifiedTime,
    appProperties: f.appProperties,
    pendingFor: f.appProperties?.pendingFor ?? null,
    pendingForName: f.appProperties?.pendingForName ?? null,
  }));
}

/**
 * Publish an inbox file: move it from the inbox into the category it was
 * tagged for. Images get a public=1 marker so the download gate serves them.
 */
export async function publishInboxFile(fileId: string, makePublic = true): Promise<void> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  const meta = await drive.files.get({
    fileId,
    fields: "id,mimeType,appProperties,parents",
  });
  const dest = meta.data.appProperties?.pendingFor;
  if (!dest) throw new Error("ไฟล์นี้ไม่มีหมวดปลายทาง");
  const inInbox = (meta.data.parents ?? []).includes(inbox);
  if (!inInbox) throw new Error("ไฟล์นี้ไม่ได้อยู่ในกล่องรอตรวจ");

  // Images carry an explicit public flag; keeping it private ("0") moves the
  // image into its category but keeps the download gate owner-only.
  const appProperties: Record<string, string> = {};
  if (isImage(meta.data.mimeType)) appProperties.public = makePublic ? "1" : "0";

  await drive.files.update({
    fileId,
    addParents: dest,
    removeParents: inbox,
    requestBody: Object.keys(appProperties).length ? { appProperties } : {},
    fields: "id",
  });
}

/** Trash an inbox file (owner can restore from Drive trash). Inbox-only. */
export async function trashInboxFile(fileId: string): Promise<void> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  const meta = await drive.files.get({ fileId, fields: "id,parents" });
  if (!(meta.data.parents ?? []).includes(inbox)) {
    throw new Error("ไฟล์นี้ไม่ได้อยู่ในกล่องรอตรวจ");
  }
  await drive.files.update({ fileId, requestBody: { trashed: true }, fields: "id" });
}

/** True for an image that the Admin has published to the public page. */
export function isPublicImage(file: Pick<DriveFile, "mimeType" | "appProperties">): boolean {
  return isImage(file.mimeType) && file.appProperties?.public === "1";
}

/**
 * Flip a file between public (served by the download gate / shown on the public
 * page) and private (owner-only). Only images are gated, but the flag is safe
 * to set on anything.
 */
export async function setFilePublic(fileId: string, makePublic: boolean): Promise<void> {
  const drive = getDrive();
  await drive.files.update({
    fileId,
    requestBody: { appProperties: { public: makePublic ? "1" : "0" } },
    fields: "id",
  });
}

/** Move a file into another folder, removing it from its current folder(s). */
export async function moveFile(fileId: string, destId: string): Promise<void> {
  const drive = getDrive();
  const dest = await drive.files.get({ fileId: destId, fields: "id,mimeType" });
  if (dest.data.mimeType !== FOLDER_MIME) throw new Error("ปลายทางไม่ใช่โฟลเดอร์");
  const meta = await drive.files.get({ fileId, fields: "parents" });
  const parents = (meta.data.parents ?? []).join(",");
  await drive.files.update({
    fileId,
    addParents: destId,
    ...(parents ? { removeParents: parents } : {}),
    fields: "id",
  });
}

/**
 * Every app folder (root's descendants, inbox excluded) with a readable path
 * label like "ใบเบิก › 2024", for the "move to folder" picker.
 */
export async function listAllFolders(): Promise<{ id: string; name: string; path: string }[]> {
  const drive = getDrive();
  type Node = { id: string; name: string; parent: string };
  const nodes: Node[] = [];
  const seen = new Set<string>([ROOT_FOLDER_ID]);
  let frontier: string[] = [ROOT_FOLDER_ID];
  for (let depth = 0; depth < 8 && frontier.length && nodes.length < 500; depth++) {
    const next: string[] = [];
    for (const pid of frontier) {
      const res = await drive.files.list({
        q: `'${pid}' in parents and mimeType='${FOLDER_MIME}' and trashed=false`,
        fields: "files(id,name)",
        orderBy: "name",
        pageSize: 200,
      });
      for (const f of res.data.files ?? []) {
        if (!f.id || seen.has(f.id) || f.name === INBOX_NAME) continue;
        seen.add(f.id);
        nodes.push({ id: f.id, name: f.name!, parent: pid });
        next.push(f.id);
      }
    }
    frontier = next;
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const pathOf = (n: Node): string => {
    const parts = [n.name];
    let p: string | undefined = n.parent;
    for (let i = 0; i < 12 && p && p !== ROOT_FOLDER_ID; i++) {
      const pn = byId.get(p);
      if (!pn) break;
      parts.unshift(pn.name);
      p = pn.parent;
    }
    return parts.join(" › ");
  };
  return nodes
    .map((n) => ({ id: n.id, name: n.name, path: pathOf(n) }))
    .sort((a, b) => a.path.localeCompare(b.path, "th"));
}

/**
 * Upload "window": while open, the public /u page accepts uploads without a
 * token in the URL. The expiry is stored on the inbox folder so it persists
 * and is shared across serverless instances. Opening a link sets it; it
 * closes automatically at expiry, or when the Admin clears it.
 */
export async function setUploadWindow(expiresAt: number): Promise<void> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  await drive.files.update({
    fileId: inbox,
    requestBody: { appProperties: { windowExp: String(Math.max(0, Math.floor(expiresAt))) } },
    fields: "id",
  });
}

export async function getUploadWindowExp(): Promise<number> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  const res = await drive.files.get({ fileId: inbox, fields: "appProperties" });
  const v = Number(res.data.appProperties?.windowExp || 0);
  return Number.isFinite(v) ? v : 0;
}

export async function isUploadWindowOpen(): Promise<boolean> {
  return (await getUploadWindowExp()) > Date.now();
}

/**
 * The current destination folder for LINE uploads (set via a LINE command),
 * stored on the inbox folder so it persists. null when none is set yet.
 */
export async function setLineTarget(folderId: string, name: string): Promise<void> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  await drive.files.update({
    fileId: inbox,
    requestBody: { appProperties: { lineTarget: folderId, lineTargetName: name } },
    fields: "id",
  });
}

export async function getLineTarget(): Promise<{ id: string; name: string } | null> {
  const drive = getDrive();
  const inbox = await getInboxFolderId();
  const res = await drive.files.get({ fileId: inbox, fields: "appProperties" });
  const id = res.data.appProperties?.lineTarget;
  if (!id) return null;
  return { id, name: res.data.appProperties?.lineTargetName || "" };
}

/**
 * All folder ids that belong to the app: the root and its descendants,
 * EXCLUDING the inbox subtree (so pending uploads never surface in search).
 * Capped in depth and count to stay cheap.
 */
async function appFolderIds(): Promise<Set<string>> {
  const drive = getDrive();
  const ids = new Set<string>([ROOT_FOLDER_ID]);
  let frontier: string[] = [ROOT_FOLDER_ID];
  for (let depth = 0; depth < 8 && frontier.length && ids.size < 500; depth++) {
    const next: string[] = [];
    for (const pid of frontier) {
      const res = await drive.files.list({
        q: `'${pid}' in parents and mimeType='${FOLDER_MIME}' and trashed=false`,
        fields: "files(id,name)",
        pageSize: 200,
      });
      for (const f of res.data.files ?? []) {
        if (!f.id || ids.has(f.id) || f.name === INBOX_NAME) continue;
        ids.add(f.id);
        next.push(f.id);
      }
    }
    frontier = next;
  }
  return ids;
}

/**
 * Search files and folders by name across the whole app (every category and
 * nested folder), scoped to the app's folders so nothing outside the root —
 * or in the inbox — can leak. Callers apply the public/private filter.
 */
export async function searchFiles(term: string): Promise<DriveFile[]> {
  const t = term.trim();
  if (!t) return [];
  const drive = getDrive();
  const allowed = await appFolderIds();
  const res = await drive.files.list({
    q: `name contains '${esc(t)}' and trashed=false`,
    fields: "files(id,name,mimeType,size,modifiedTime,appProperties,parents)",
    orderBy: "folder,name",
    pageSize: 100,
  });
  return (res.data.files ?? [])
    .filter((f) => (f.parents ?? []).some((p) => allowed.has(p)))
    .map((f) => ({
      id: f.id!,
      name: f.name!,
      mimeType: f.mimeType!,
      size: f.size,
      modifiedTime: f.modifiedTime,
      appProperties: f.appProperties,
    }));
}
