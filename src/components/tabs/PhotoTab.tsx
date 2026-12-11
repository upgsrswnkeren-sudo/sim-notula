import { useEffect, useState } from "react";
import { BUCKET_FOTO, supabase } from "../../lib/supabase.ts";
import type { Meeting, Photo } from "../../lib/types.ts";
import { meetingContext } from "../../lib/context.ts";
import { useAuth } from "../AuthProvider.tsx";
import { Button, Card, ErrorText, Textarea } from "../ui.tsx";
import StandardizePanel from "../StandardizePanel.tsx";

type PhotoWithUrl = Photo & { url: string };

const MAX_MB = 10;

export default function PhotoTab({ meeting }: { meeting: Meeting }) {
  const { canWrite } = useAuth();
  const [photos, setPhotos] = useState<PhotoWithUrl[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const { data, error } = await supabase.from("photos").select("*").eq("meeting_id", meeting.id).order("created_at");
    if (error) return setError(error.message);
    const list = (data as Photo[]) ?? [];
    const paths = list.map((p) => p.storage_path);
    const signed = paths.length ? (await supabase.storage.from(BUCKET_FOTO).createSignedUrls(paths, 3600)).data ?? [] : [];
    setPhotos(list.map((p, i) => ({ ...p, url: signed[i]?.signedUrl ?? "" })));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting.id]);

  async function upload(files: FileList) {
    setError("");
    setUploading(true);
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        setError(`${file.name} bukan gambar.`);
        continue;
      }
      if (file.size > MAX_MB * 1024 * 1024) {
        setError(`${file.name} melebihi ${MAX_MB} MB.`);
        continue;
      }
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${meeting.id}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from(BUCKET_FOTO).upload(path, file, { contentType: file.type });
      if (up.error) {
        setError(up.error.message);
        continue;
      }
      const ins = await supabase.from("photos").insert({ meeting_id: meeting.id, storage_path: path });
      if (ins.error) setError(ins.error.message);
    }
    setUploading(false);
    load();
  }

  async function update(id: string, patch: Partial<Photo>) {
    setPhotos((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("photos").update(patch).eq("id", id);
    if (error) setError(error.message);
  }

  async function remove(p: PhotoWithUrl) {
    if (!confirm("Hapus foto ini?")) return;
    await supabase.storage.from(BUCKET_FOTO).remove([p.storage_path]);
    const { error } = await supabase.from("photos").delete().eq("id", p.id);
    if (error) return setError(error.message);
    setPhotos((xs) => xs.filter((x) => x.id !== p.id));
  }

  return (
    <Card
      title="Dokumentasi Foto Kegiatan"
      actions={
        canWrite && (
          <label className="cursor-pointer rounded-md bg-blue-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-800">
            {uploading ? "Mengunggah…" : "+ Unggah Foto"}
            <input type="file" accept="image/*" multiple hidden disabled={uploading} onChange={(e) => e.target.files && upload(e.target.files)} />
          </label>
        )
      }
    >
      <ErrorText>{error}</ErrorText>
      {photos.length === 0 && <p className="text-sm text-slate-500">Belum ada foto.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {photos.map((p) => (
          <div key={p.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
            {p.url && <img src={p.url} alt={p.caption_id ?? "Foto kegiatan"} className="aspect-video w-full rounded object-cover" />}
            {p.caption_id && (
              <div className="text-sm">
                <p>{p.caption_id}</p>
                <p className="italic text-slate-500">{p.caption_en}</p>
              </div>
            )}
            {canWrite && (
              <>
                <Textarea
                  rows={2}
                  placeholder="Keterangan foto (draf), mis.: pembukaan rapat oleh kepala dinas di aula"
                  value={p.caption_raw ?? ""}
                  onChange={(e) => setPhotos((xs) => xs.map((x) => (x.id === p.id ? { ...x, caption_raw: e.target.value } : x)))}
                  onBlur={(e) => update(p.id, { caption_raw: e.target.value })}
                />
                <StandardizePanel
                  documentType="dokumentasi_foto"
                  rawText={p.caption_raw ?? ""}
                  meetingContext={meetingContext(meeting)}
                  meetingId={meeting.id}
                  applyLabel="Simpan sebagai caption"
                  onApply={(r) => update(p.id, { caption_raw: p.caption_raw, caption_id: r.standard_id, caption_en: r.standard_en })}
                />
                <Button variant="ghost" className="text-red-600" onClick={() => remove(p)}>
                  Hapus foto
                </Button>
              </>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
