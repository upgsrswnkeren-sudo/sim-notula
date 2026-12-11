import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase.ts";
import type { Attendance, AttendanceStatus, Meeting } from "../../lib/types.ts";
import { meetingContext } from "../../lib/context.ts";
import { useAuth } from "../AuthProvider.tsx";
import { Button, Card, ErrorText, Field, Input, Select, Textarea } from "../ui.tsx";
import StandardizePanel from "../StandardizePanel.tsx";

const STATUSES: AttendanceStatus[] = ["Hadir", "Izin", "Tidak Hadir"];

/** Normalisasi sederhana status kehadiran dari teks bebas. null = tidak jelas. */
function guessStatus(s: string): AttendanceStatus | null {
  const v = s.trim().toLowerCase();
  if (!v) return null;
  if (/^(tidak hadir|tdk hadir|absen|alpa|alpha|th)$/.test(v)) return "Tidak Hadir";
  if (/^(izin|ijin|sakit|cuti|dinas luar|dl)$/.test(v)) return "Izin";
  if (/^(hadir|h|ok|v|✓|present)$/.test(v)) return "Hadir";
  return null;
}

export default function AttendanceTab({ meeting }: { meeting: Meeting }) {
  const { canWrite } = useAuth();
  const [rows, setRows] = useState<Attendance[]>([]);
  const [draft, setDraft] = useState({ participant_name: "", position: "", organization: "", status: "Hadir" as AttendanceStatus });
  const [bulk, setBulk] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const load = () =>
    supabase
      .from("attendances")
      .select("*")
      .eq("meeting_id", meeting.id)
      .order("created_at")
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setRows((data as Attendance[]) ?? []);
      });

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting.id]);

  async function add(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("attendances").insert({
      meeting_id: meeting.id,
      participant_name: draft.participant_name.trim(),
      position: draft.position.trim() || null,
      organization: draft.organization.trim() || null,
      status: draft.status,
    });
    if (error) return setError(error.message);
    setDraft({ participant_name: "", position: "", organization: "", status: "Hadir" });
    load();
  }

  async function importBulk() {
    setError("");
    setInfo("");
    const lines = bulk.split("\n").map((l) => l.trim()).filter(Boolean);
    const unclear: string[] = [];
    const records = lines.map((line) => {
      const [name, position, organization, statusText] = line.split(/\s*[,;\t|]\s*/);
      const status = guessStatus(statusText ?? "");
      if (!status) unclear.push(name);
      return {
        meeting_id: meeting.id,
        participant_name: name,
        position: position || null,
        organization: organization || null,
        status: status ?? "Hadir",
        note: status ? null : `[PERLU KONFIRMASI: status kehadiran "${statusText ?? ""}"]`,
      };
    });
    if (records.length === 0) return;
    const { error } = await supabase.from("attendances").insert(records);
    if (error) return setError(error.message);
    setBulk("");
    setInfo(
      `${records.length} peserta diimpor.` +
        (unclear.length ? ` Status ${unclear.length} peserta belum jelas dan ditandai untuk dikonfirmasi: ${unclear.join(", ")}.` : ""),
    );
    load();
  }

  async function update(id: string, patch: Partial<Attendance>) {
    setRows((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("attendances").update(patch).eq("id", id);
    if (error) setError(error.message);
  }

  async function remove(id: string) {
    const { error } = await supabase.from("attendances").delete().eq("id", id);
    if (error) return setError(error.message);
    setRows((xs) => xs.filter((x) => x.id !== id));
  }

  const count = (s: AttendanceStatus) => rows.filter((r) => r.status === s).length;

  return (
    <div className="space-y-4">
      <Card
        title="Presensi Peserta"
        actions={
          <span className="text-xs text-slate-600">
            Hadir {count("Hadir")} · Izin {count("Izin")} · Tidak Hadir {count("Tidak Hadir")} · Total {rows.length}
          </span>
        }
      >
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 pr-2">No.</th>
              <th className="py-1 pr-2">Nama</th>
              <th className="py-1 pr-2">Jabatan</th>
              <th className="py-1 pr-2">Instansi/Unit</th>
              <th className="py-1 pr-2">Status</th>
              <th className="py-1 pr-2">Catatan</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="py-1 pr-2">{i + 1}</td>
                <td className="py-1 pr-2 font-medium">{r.participant_name}</td>
                <td className="py-1 pr-2">{r.position}</td>
                <td className="py-1 pr-2">{r.organization}</td>
                <td className="py-1 pr-2">
                  <Select value={r.status} disabled={!canWrite} onChange={(e) => update(r.id, { status: e.target.value as AttendanceStatus, note: null })}>
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                </td>
                <td className="py-1 pr-2 text-xs text-amber-800">{r.note}</td>
                <td className="py-1">
                  {canWrite && (
                    <Button variant="ghost" onClick={() => remove(r.id)}>
                      ✕
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-2 text-slate-500">
                  Belum ada peserta.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {canWrite && (
          <form onSubmit={add} className="mt-3 grid gap-2 sm:grid-cols-[2fr_1.5fr_1.5fr_1fr_auto]">
            <Input required placeholder="Nama peserta" value={draft.participant_name} onChange={(e) => setDraft({ ...draft, participant_name: e.target.value })} />
            <Input placeholder="Jabatan" value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} />
            <Input placeholder="Instansi/unit" value={draft.organization} onChange={(e) => setDraft({ ...draft, organization: e.target.value })} />
            <Select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as AttendanceStatus })}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
            <Button type="submit">Tambah</Button>
          </form>
        )}
        <div className="mt-2">
          <ErrorText>{error}</ErrorText>
        </div>
      </Card>

      {canWrite && (
        <Card title="Impor daftar hadir">
          <div className="space-y-3">
            <Field label="Satu peserta per baris: Nama, Jabatan, Instansi, Status" hint="Status dikenali: hadir, izin/sakit/cuti/DL, tidak hadir/absen. Status yang tidak jelas ditandai [PERLU KONFIRMASI].">
              <Textarea rows={6} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"Budi Santoso, kabag keuangan, Biro Umum, hadir\nSari Dewi, staf, Biro Umum, ijin"} />
            </Field>
            <StandardizePanel
              documentType="presensi"
              rawText={bulk}
              meetingContext={meetingContext(meeting)}
              meetingId={meeting.id}
            />
            <Button variant="secondary" onClick={importBulk} disabled={!bulk.trim()}>
              Impor ke daftar
            </Button>
            {info && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{info}</p>}
          </div>
        </Card>
      )}
    </div>
  );
}
