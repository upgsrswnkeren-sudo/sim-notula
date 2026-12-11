import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase.ts";
import type { Meeting } from "../lib/types.ts";
import { useAuth } from "../components/AuthProvider.tsx";
import { Button, ErrorText, formatDate, formatTime } from "../components/ui.tsx";
import { STATUS_BADGE } from "./MeetingList.tsx";
import DocumentTab from "../components/tabs/DocumentTab.tsx";
import AttendanceTab from "../components/tabs/AttendanceTab.tsx";
import PhotoTab from "../components/tabs/PhotoTab.tsx";

const TABS = [
  { key: "undangan", label: "1. Undangan" },
  { key: "materi_rapat", label: "2. Materi Rapat" },
  { key: "presensi", label: "3. Presensi" },
  { key: "notulen", label: "4. Notulen" },
  { key: "foto", label: "5. Dokumentasi Foto" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function MeetingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canWrite } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") as TabKey) || "undangan";
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase
      .from("meetings")
      .select("*")
      .eq("id", id!)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setMeeting(data as Meeting);
      });
  }, [id]);

  async function remove() {
    if (!confirm("Hapus rapat ini beserta seluruh dokumennya?")) return;
    const { error } = await supabase.from("meetings").delete().eq("id", id!);
    if (error) return setError(error.message);
    navigate("/");
  }

  if (error) return <ErrorText>{error}</ErrorText>;
  if (!meeting) return <p className="text-slate-500">Memuat…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/" className="text-sm text-blue-700 hover:underline">
            ← Daftar rapat
          </Link>
          <h1 className="text-2xl font-bold">{meeting.title}</h1>
          <p className="text-sm text-slate-600">
            {formatDate(meeting.meeting_date)}
            {meeting.start_time && ` · ${formatTime(meeting.start_time)}${meeting.end_time ? `–${formatTime(meeting.end_time)}` : ""}`}
            {meeting.location && ` · ${meeting.location}`}
            {meeting.chairperson && ` · Pimpinan: ${meeting.chairperson}`}
          </p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[meeting.status]}`}>
            {meeting.status}
          </span>
        </div>
        <div className="flex gap-2">
          <Link to={`/rapat/${meeting.id}/cetak`} target="_blank">
            <Button variant="secondary">🖨 Cetak Laporan</Button>
          </Link>
          {canWrite && (
            <>
              <Link to={`/rapat/${meeting.id}/ubah`}>
                <Button variant="secondary">Ubah</Button>
              </Link>
              <Button variant="danger" onClick={remove}>
                Hapus
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setParams({ tab: t.key })}
            className={`-mb-px rounded-t-md border px-3 py-2 text-sm font-medium ${
              tab === t.key ? "border-slate-200 border-b-white bg-white text-blue-800" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "undangan" && <DocumentTab key="undangan" meeting={meeting} docType="undangan" />}
      {tab === "materi_rapat" && <DocumentTab key="materi" meeting={meeting} docType="materi_rapat" />}
      {tab === "presensi" && <AttendanceTab meeting={meeting} />}
      {tab === "notulen" && <DocumentTab key="notulen" meeting={meeting} docType="notulen" />}
      {tab === "foto" && <PhotoTab meeting={meeting} />}
    </div>
  );
}
