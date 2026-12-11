import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase.ts";
import type { Meeting } from "../lib/types.ts";
import { useAuth } from "../components/AuthProvider.tsx";
import { Button, ErrorText, Input, formatDate, formatTime } from "../components/ui.tsx";

export const STATUS_BADGE: Record<string, string> = {
  terjadwal: "bg-blue-100 text-blue-800",
  berlangsung: "bg-amber-100 text-amber-800",
  selesai: "bg-green-100 text-green-800",
  dibatalkan: "bg-slate-200 text-slate-600",
};

export default function MeetingList() {
  const { canWrite } = useAuth();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("meetings")
      .select("*")
      .order("meeting_date", { ascending: false })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setMeetings((data as Meeting[]) ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return meetings.filter((m) => [m.title, m.location, m.organizer].some((v) => v?.toLowerCase().includes(s)));
  }, [meetings, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Daftar Rapat</h1>
        <div className="flex gap-2">
          <Input placeholder="Cari judul, tempat, penyelenggara…" value={q} onChange={(e) => setQ(e.target.value)} className="w-72" />
          {canWrite && (
            <Link to="/rapat/baru">
              <Button>+ Rapat Baru</Button>
            </Link>
          )}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {loading ? (
        <p className="text-slate-500">Memuat…</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-slate-500">Belum ada rapat.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="px-4 py-2">Judul</th>
                <th className="px-4 py-2">Hari/Tanggal</th>
                <th className="px-4 py-2">Waktu</th>
                <th className="px-4 py-2">Tempat</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((m) => (
                <tr key={m.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2">
                    <Link to={`/rapat/${m.id}`} className="font-medium text-blue-700 hover:underline">
                      {m.title}
                    </Link>
                  </td>
                  <td className="px-4 py-2">{formatDate(m.meeting_date)}</td>
                  <td className="px-4 py-2">
                    {formatTime(m.start_time)}
                    {m.end_time && `–${formatTime(m.end_time)}`}
                  </td>
                  <td className="px-4 py-2">{m.location}</td>
                  <td className="px-4 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[m.status]}`}>{m.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
