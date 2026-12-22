import UploadForm from "./UploadForm";

export const dynamic = "force-dynamic";

export const metadata = { title: "อัปโหลดไฟล์ · DriveHub 24" };

export default function QuickUploadPage({
  searchParams,
}: {
  searchParams: { t?: string };
}) {
  return <UploadForm token={searchParams.t || ""} />;
}
