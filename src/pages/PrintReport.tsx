import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BUCKET_FOTO, supabase } from "../lib/supabase.ts";
import type { ActionItem, Attendance, Meeting, MeetingDocument, Photo } from "../lib/types.ts";
import { Button, formatDate, formatTime } from "../components/ui.tsx";

type Lang = "id" | "en";

const L = {
  id: { report: "Laporan Dokumentasi Rapat", date: "Hari/tanggal", time: "Waktu", place: "Tempat", chair: "Pimpinan rapat", organizer: "Penyelenggara", inv: "Undangan", mat: "Materi Rapat", att: "Daftar Hadir", min: "Notulen", act: "Action Item", photo: "Dokumentasi Foto", name: "Nama", pos: "Jabatan", org: "Instansi/Unit", status: "Status", task: "Tindak lanjut", none: "Belum tersedia." },
  en: { report: "Meeting Documentation Report", date: "Date", time: "Time", place: "Venue", chair: "Chair", organizer: "Organizer", inv: "Invitation", mat: "Meeting Materials", att: "Attendance List", min: "Minutes of Meeting", act: "Action Items", photo: "Photo Documentation", name: "Name", pos: "Position", org: "Organization/Unit", status: "Status", task: "Action", none: "Not available." },
};

const STATUS_EN: Record<string, string> = { Hadir: "Present", Izin: "Excused", "Tidak Hadir": "Absent" };

export default function PrintReport() {
  const { id } = useParams();
  const [lang, setLang] = useState<Lang>("id");
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [docs, setDocs] = useState<MeetingDocument[]>([]);
  const [att, setAtt] = useState<Attendance[]>([]);
  const [actions, setActions] = useState<ActionItem[]>([]);
  const [photos, setPhotos] = useState<(Photo & { url: string })[]>([]);

  useEffect(() => {
    (async () => {
      const [m, d, a, ai, p] = await Promise.all([
        supabase.from("meetings").select("*").eq("id", id!).single(),
        supabase.from("meeting_documents").select("*").eq("meeting_id", id!).order("updated_at", { ascending: false }),
        supabase.from("attendances").select("*").eq("meeting_id", id!).order("created_at"),
        supabase.from("action_items").select("*").eq("meeting_id", id!).order("created_at"),
        supabase.from("photos").select("*").eq("meeting_id", id!).order("created_at"),
      ]);
      setMeeting(m.data as Meeting);
      setDocs((d.data as MeetingDocument[]) ?? []);
      setAtt((a.data as Attendance[]) ?? []);
      setActions((ai.data as ActionItem[]) ?? []);
      const list = (p.data as Photo[]) ?? [];
      const signed = list.length
        ? (await supabase.storage.from(BUCKET_FOTO).createSignedUrls(list.map((x) => x.storage_path), 3600)).data ?? []
        : [];
      setPhotos(list.map((x, i) => ({ ...x, url: signed[i]?.signedUrl ?? "" })));
    })();
  }, [id]);

  if (!meeting) return <p className="p-8">Memuat…</p>;
  const t = L[lang];
  const doc = (type: string) => docs.find((d) => d.doc_type === type);
  const body = (type: string) => {
    const d = doc(type);
    const text = lang === "id" ? d?.standard_id || d?.raw_text : d?.standard_en;
    return text ? <div className="whitespace-pre-wrap">{text}</div> : <p className="italic text-slate-500">{t.none}</p>;
  };
  const dateStr = lang === "id" ? formatDate(meeting.meeting_date) : new Date(`${meeting.meeting_date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="mx-auto max-w-4xl bg-white p-8 text-sm leading-relaxed print:p-0">
      <div className="mb-6 flex gap-2 print:hidden">
        <Button onClick={() => window.print()}>🖨 Cetak / Simpan PDF</Button>
        <Button variant="secondary" onClick={() => setLang(lang === "id" ? "en" : "id")}>
          {lang === "id" ? "Switch to English" : "Ganti ke Bahasa Indonesia"}
        </Button>
      </div>

      <h1 className="text-center text-xl font-bold uppercase">{t.report}</h1>
      <h2 className="mb-4 text-center text-lg font-semibold">{meeting.title}</h2>
      <table className="mb-6">
        <tbody>
          <tr><td className="pr-4">{t.date}</td><td>: {dateStr}</td></tr>
          {meeting.start_time && <tr><td className="pr-4">{t.time}</td><td>: {formatTime(meeting.start_time)}{meeting.end_time && `–${formatTime(meeting.end_time)}`}</td></tr>}
          {meeting.location && <tr><td className="pr-4">{t.place}</td><td>: {meeting.location}</td></tr>}
          {meeting.organizer && <tr><td className="pr-4">{t.organizer}</td><td>: {meeting.organizer}</td></tr>}
          {meeting.chairperson && <tr><td className="pr-4">{t.chair}</td><td>: {meeting.chairperson}</td></tr>}
        </tbody>
      </table>

      <Section title={`1. ${t.inv}`}>{body("undangan")}</Section>
      <Section title={`2. ${t.mat}`}>{body("materi_rapat")}</Section>

      <Section title={`3. ${t.att}`}>
        {att.length === 0 ? (
          <p className="italic text-slate-500">{t.none}</p>
        ) : (
          <table className="w-full border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100">
                {["No.", t.name, t.pos, t.org, t.status].map((h) => (
                  <th key={h} className="border border-slate-400 px-2 py-1 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {att.map((a, i) => (
                <tr key={a.id}>
                  <td className="border border-slate-400 px-2 py-1">{i + 1}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.participant_name}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.position}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.organization}</td>
                  <td className="border border-slate-400 px-2 py-1">{lang === "id" ? a.status : STATUS_EN[a.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title={`4. ${t.min}`}>
        {body("notulen")}
        <h4 className="mt-4 font-semibold">{t.act}</h4>
        {actions.length === 0 ? (
          <p className="italic text-slate-500">{t.none}</p>
        ) : (
          <table className="w-full border-collapse border border-slate-400">
            <thead>
              <tr className="bg-slate-100">
                {["No.", t.task, "PIC", "Deadline", t.status].map((h) => (
                  <th key={h} className="border border-slate-400 px-2 py-1 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {actions.map((a, i) => (
                <tr key={a.id}>
                  <td className="border border-slate-400 px-2 py-1">{i + 1}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.description}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.pic}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.deadline}</td>
                  <td className="border border-slate-400 px-2 py-1">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title={`5. ${t.photo}`}>
        {photos.length === 0 ? (
          <p className="italic text-slate-500">{t.none}</p>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {photos.map((p) => (
              <figure key={p.id} className="break-inside-avoid">
                {p.url && <img src={p.url} alt="" className="aspect-video w-full object-cover" />}
                <figcaption className="mt-1 text-xs">{lang === "id" ? p.caption_id || p.caption_raw : p.caption_en}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 break-inside-avoid-page">
      <h3 className="mb-2 border-b border-slate-300 pb-1 text-base font-bold">{title}</h3>
      {children}
    </section>
  );
}
