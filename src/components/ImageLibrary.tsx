import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Trash2, UploadCloud } from "lucide-react";
import { friendlyError, supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Alert, Modal, Spinner } from "./ui";

export interface StoredImage { name: string; url: string; size: number }
const MAX_FILES = 300;

/** Shrink photos before upload: max 1600px wide, WebP ~0.82 — usually 60–250 KB */
async function compress(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), "image/webp", 0.82));
}

export function useImages() {
  const { session } = useAuth();
  const [images, setImages] = useState<StoredImage[]>([]);
  const [loading, setLoading] = useState(true);
  const folder = session?.user.id ?? "";
  const load = useCallback(async () => {
    if (!folder) return;
    const { data } = await supabase.storage.from("images").list(folder, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
    setImages((data ?? []).filter((f) => f.id).map((f) => ({
      name: f.name, size: (f.metadata as { size?: number })?.size ?? 0,
      url: supabase.storage.from("images").getPublicUrl(`${folder}/${f.name}`).data.publicUrl,
    })));
    setLoading(false);
  }, [folder]);
  useEffect(() => { load(); }, [load]);

  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (images.length + list.length > MAX_FILES) throw new Error(`You can keep up to ${MAX_FILES} images. Delete some first.`);
    const urls: string[] = [];
    for (const f of list) {
      const blob = await compress(f);
      if (blob.size > 1024 * 1024) throw new Error(`${f.name} is still bigger than 1 MB after shrinking. Try a smaller photo.`);
      const ext = blob.type === "image/gif" ? "gif" : "webp";
      const name = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await supabase.storage.from("images").upload(`${folder}/${name}`, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      urls.push(supabase.storage.from("images").getPublicUrl(`${folder}/${name}`).data.publicUrl);
    }
    await load();
    return urls;
  };
  const remove = async (name: string) => { await supabase.storage.from("images").remove([`${folder}/${name}`]); await load(); };
  return { images, loading, upload, remove, reload: load };
}

export function UploadBox({ onFiles, busy }: { onFiles: (f: FileList) => void; busy: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) onFiles(e.dataTransfer.files); }}
      onClick={() => ref.current?.click()}
      className={"flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition " + (over ? "border-wine-600 bg-wine-50" : "border-line bg-cream hover:border-wine-500")}>
      {busy ? <Spinner className="h-8 w-8" /> : <UploadCloud className="h-9 w-9 text-wine-600" />}
      <p className="mt-2 font-semibold">{busy ? "Uploading…" : "Drag photos here, or click to choose"}</p>
      <p className="text-xs text-ink/55">JPG, PNG, WebP or GIF. Big photos are shrunk automatically.</p>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files?.length && onFiles(e.target.files)} />
    </div>
  );
}

export function ImageGrid({ images, onPick, onDelete }: { images: StoredImage[]; onPick?: (url: string) => void; onDelete?: (name: string) => void }) {
  const [copied, setCopied] = useState("");
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      {images.map((im) => (
        <div key={im.name} className="group relative overflow-hidden rounded-xl border border-line bg-cream">
          <button type="button" className="block w-full" onClick={() => onPick?.(im.url)} disabled={!onPick}>
            <img src={im.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
          </button>
          <div className="absolute inset-x-1 bottom-1 flex justify-end gap-1 opacity-0 transition group-hover:opacity-100">
            {!onPick && <button type="button" onClick={() => { navigator.clipboard.writeText(im.url); setCopied(im.name); setTimeout(() => setCopied(""), 1500); }} className="rounded-lg bg-white/95 p-1.5 shadow" title="Copy link">
              {copied === im.name ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}</button>}
            {onDelete && <button type="button" onClick={() => confirm("Delete this image? Pages using it will show an empty box.") && onDelete(im.name)} className="rounded-lg bg-white/95 p-1.5 text-red-600 shadow" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Pick an image (or upload a new one) — used by the editor and the product form */
export function ImagePickerModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (url: string) => void }) {
  const { images, loading, upload } = useImages();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [link, setLink] = useState("");
  const onFiles = async (fl: FileList) => {
    setErr(""); setBusy(true);
    try { const urls = await upload(fl); if (urls.length === 1) { onPick(urls[0]); onClose(); } }
    catch (e) { setErr(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Choose an image" wide>
      <div className="space-y-4">
        <UploadBox onFiles={onFiles} busy={busy} />
        {err && <Alert>{err}</Alert>}
        <div className="flex gap-2">
          <input className="input" placeholder="…or paste an image link (https://…)" value={link} onChange={(e) => setLink(e.target.value)} />
          <button type="button" className="btn-ghost" disabled={!/^https:\/\//.test(link)} onClick={() => { onPick(link); onClose(); }}>Use link</button>
        </div>
        {loading ? <Spinner /> : images.length ? <ImageGrid images={images} onPick={(u) => { onPick(u); onClose(); }} /> : <p className="text-center text-sm text-ink/55">No images yet. Upload your first one above.</p>}
      </div>
    </Modal>
  );
}
