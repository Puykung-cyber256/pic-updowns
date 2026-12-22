// Privacy rule for the whole app:
//   images  -> private  (owner only)
//   others  -> public   (anyone can download via the web)
export function isImage(mimeType?: string | null): boolean {
  return !!mimeType && mimeType.startsWith("image/");
}

export const FOLDER_MIME = "application/vnd.google-apps.folder";

export function isFolder(mimeType?: string | null): boolean {
  return mimeType === FOLDER_MIME;
}
