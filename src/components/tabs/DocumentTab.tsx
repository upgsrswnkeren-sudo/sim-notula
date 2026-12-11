import { useEffect, useState } from "react";
import { BUCKET_MATERI, supabase } from "../../lib/supabase.ts";
import type { Meeting, MeetingDocument, TextDocType } from "../../lib/types.ts";
import { meetingContext } from "../../lib/context.ts";
import { useAuth } from "../AuthProvider.tsx";
import { Button, Card, ErrorText, Field, Input, Textarea } from "../ui.tsx";
import StandardizePanel from "../StandardizePanel.tsx";
import ActionItems from "./ActionItems.tsx";

const META: Record<TextDocType, { title: string; placeholder: string; audience: string }> = {
  undangan: {
    title: "Undangan Rapat",
    audience: "peserta undangan rapat",
    placeholder:
      "Tulis draf undangan apa adanya, mis.: mohon hadir rapat koordinasi anggaran hari senin 15 des jam 9 di ruang rapat lt 2, agenda evaluasi Q4, konfirmasi ke bu sari",
  },
  materi_rapat: {
    title: "Materi Rapat",
    audience: "peserta rapat",
    placeholder: "Tempel poin-poin materi, data, dan angka yang akan dibahas.",
  },
  notulen: {
    title: "Notulen Rapat",
    audience: "pimpinan dan peserta rapat",
    placeholder:
      "Catat jalannya rapat apa adanya: pembukaan, agenda, pembahasan, keputusan, dan tindak lanjut (PIC, deadline).",
  },
};

export default function DocumentTab({ meeting, docType }: { meeting: Meeting; docType: TextDocType }) {
  const { canWrite } = useAuth();
  const meta = META[docType];
  const [doc, setDoc] = useState<Partial<MeetingDocument>>({ doc_type: docType, meeting_id: meeting.id });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState("");
  const [fileUrl, setFileUrl] = useState("");

  useEffect(() => {
    supabase
      .from("meeting_documents")
      .select("*")
      .eq("meeting_id", meeting.id)
      .eq("doc_type", docType)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        if (data) setDoc(data as MeetingDocument);
        setLoading(false);
      });
  }, [meeting.id, docType]);

  useEffect(() => {
    if (!doc.attachment_path) return setFileUrl("");
    supabase.storage
      .from(BUCKET_MATERI)
      .createSignedUrl(doc.attachment_path, 3600)
      .then(({ data }) => setFileUrl(data?.signedUrl ?? ""));
  }, [doc.attachment_path]);

  const set = <K extends keyof MeetingDocument>(k: K, v: MeetingDocument[K]) => setDoc((d) => ({ ...d, [k]: v }));

  async function save(next: Partial<MeetingDocument> = doc) {
    setSaving(true);
    setError("");
    const payload = {
      meeting_id: meeting.id,
      doc_type: docType,
      title: next.title ?? null,
      raw_text: next.raw_text ?? null,
      standard_id: next.standard_id ?? null,
      standard_en: next.standard_en ?? null,
      standardization: next.standardization ?? null,
      attachment_path: next.attachment_path ?? null,
    };
    const { data, error } = next.id
      ? await supabase.from("meeting_documents").update(payload).eq("id", next.id).select().single()
      : await supabase.from("meeting_documents").insert(payload).select().single();
    setSaving(false);
    if (error) return setError(error.message);
    setDoc(data as MeetingDocument);
    setSavedAt(new Date().toLocaleTimeString("id-ID"));
  }

  async function upload(file: File) {
    setError("");
    const path = `${meeting.id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error } = await supabase.storage.from(BUCKET_MATERI).upload(path, file);
    if (error) return setError(error.message);
    if (doc.attachment_path) await supabase.storage.from(BUCKET_MATERI).remove([doc.attachment_path]);
    await save({ ...doc, attachment_path: path });
  }

  if (loading) return <p className="text-slate-500">Memuat…</p>;

  return (
    <div className="space-y-4">
      <Card
        title={meta.title}
        actions={savedAt && <span className="text-xs text-green-700">Tersimpan {savedAt}</span>}
      >
        <div className="space-y-4">
          <Field label="Judul dokumen (opsional)">
            <Input value={doc.title ?? ""} onChange={(e) => set("title", e.target.value)} disabled={!canWrite} />
          </Field>
          <Field label="Teks asli (draf)" hint="Tulis bebas. Gunakan tombol Standarkan Bahasa untuk merapikan ke Bahasa Indonesia baku dan Bahasa Inggris formal.">
            <Textarea
              rows={8}
              placeholder={meta.placeholder}
              value={doc.raw_text ?? ""}
              onChange={(e) => set("raw_text", e.target.value)}
              disabled={!canWrite}
            />
          </Field>

          {canWrite && (
            <StandardizePanel
              documentType={docType}
              rawText={doc.raw_text ?? ""}
              meetingContext={meetingContext(meeting)}
              audience={meta.audience}
              meetingId={meeting.id}
              applyLabel="Pakai hasil ini ke versi resmi"
              onApply={(r) => setDoc((d) => ({ ...d, standard_id: r.standard_id, standard_en: r.standard_en, standardization: r }))}
            />
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Versi resmi — Bahasa Indonesia baku">
              <Textarea rows={12} value={doc.standard_id ?? ""} onChange={(e) => set("standard_id", e.target.value)} disabled={!canWrite} />
            </Field>
            <Field label="Official version — Formal English">
              <Textarea rows={12} value={doc.standard_en ?? ""} onChange={(e) => set("standard_en", e.target.value)} disabled={!canWrite} />
            </Field>
          </div>

          {docType === "materi_rapat" && (
            <Field label="Lampiran materi (PDF, PPT, DOC, dll.)">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {fileUrl && (
                  <a href={fileUrl} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                    📎 {doc.attachment_path?.split("/").pop()?.replace(/^[0-9a-f-]{36}-/, "")}
                  </a>
                )}
                {canWrite && <input type="file" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />}
              </div>
            </Field>
          )}

          <ErrorText>{error}</ErrorText>
          {canWrite && (
            <Button onClick={() => save()} disabled={saving}>
              {saving ? "Menyimpan…" : "Simpan"}
            </Button>
          )}
        </div>
      </Card>

      {docType === "notulen" && <ActionItems meeting={meeting} />}
    </div>
  );
}
