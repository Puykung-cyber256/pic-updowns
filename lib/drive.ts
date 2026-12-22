import { google, type drive_v3 } from "googleapis";
import { Readable } from "node:stream";
import { FOLDER_MIME } from "@/lib/visibility";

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
};

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

/** Category folders = subfolders directly under the root folder. */
export async function listCategories(): Promise<DriveFile[]> {
  const drive = getDrive();
  const res = await drive.files.list({
    q: `'${ROOT_FOLDER_ID}' in parents and mimeType='${FOLDER_MIME}' and trashed=false`,
    fields: "files(id,name,mimeType)",
    orderBy: "name",
    pageSize: 200,
  });
  return (res.data.files ?? []) as DriveFile[];
}

export async function listChildren(folderId: string): Promise<DriveFile[]> {
  const drive = getDrive();
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed=false`,
    fields: "files(id,name,mimeType,size,modifiedTime,thumbnailLink)",
    orderBy: "folder,modifiedTime desc",
    pageSize: 500,
  });
  return (res.data.files ?? []) as DriveFile[];
}

export async function getFile(id: string): Promise<DriveFile> {
  const drive = getDrive();
  const res = await drive.files.get({
    fileId: id,
    fields: "id,name,mimeType,size,modifiedTime",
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
}): Promise<DriveFile & { webViewLink?: string | null }> {
  const drive = getDrive();
  const res = await drive.files.create({
    requestBody: { name: opts.name, parents: [opts.parentId] },
    media: { mimeType: opts.mimeType, body: opts.body },
    fields: "id,name,mimeType,webViewLink",
  });
  return res.data as DriveFile & { webViewLink?: string | null };
}
