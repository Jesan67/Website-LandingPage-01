import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { friendlyError } from "../../lib/supabase";
import { ImageGrid, UploadBox, useImages } from "../../components/ImageLibrary";
import { Alert, Empty, PageHeader, PageLoader } from "../../components/ui";

export default function Images() {
  const { images, loading, upload, remove } = useImages();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const used = images.reduce((a, b) => a + b.size, 0);
  const onFiles = async (fl: FileList) => {
    setErr(""); setBusy(true);
    try { await upload(fl); } catch (e) { setErr(friendlyError(e)); } finally { setBusy(false); }
  };
  if (loading) return <PageLoader />;
  return (
    <>
      <PageHeader title="Images" text="Upload product photos once and use them on any page." />
      <div className="card mb-5 space-y-3 p-4">
        <UploadBox onFiles={onFiles} busy={busy} />
        <div className="flex justify-between text-xs text-ink/55"><span>{images.length} image{images.length === 1 ? "" : "s"}</span><span>{(used / 1024 / 1024).toFixed(1)} MB used</span></div>
        {err && <Alert>{err}</Alert>}
      </div>
      {images.length ? <ImageGrid images={images} onDelete={remove} /> : <Empty icon={<ImageIcon />} title="No images yet" text="Your uploaded photos will appear here." />}
    </>
  );
}
