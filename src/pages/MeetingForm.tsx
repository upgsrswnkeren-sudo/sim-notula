import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase.ts";
import type { Meeting } from "../lib/types.ts";
import { Button, Card, ErrorText, Field, Input, Select } from "../components/ui.tsx";

type FormState = Omit<Meeting, "id" | "created_at">;

const EMPTY: FormState = {
  title: "",
  meeting_date: new Date().toISOString().slice(0, 10),
  start_time: "",
  end_time: "",
  location: "",
  organizer: "",
  chairperson: "",
  status: "terjadwal",
};

export default function MeetingForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    supabase
      .from("meetings")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => data && setForm({ ...EMPTY, ...(data as Meeting) }));
  }, [id]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const payload = {
      title: form.title,
      meeting_date: form.meeting_date,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      location: form.location || null,
      organizer: form.organizer || null,
      chairperson: form.chairperson || null,
      status: form.status,
    };
    const { data, error } = id
      ? await supabase.from("meetings").update(payload).eq("id", id).select().single()
      : await supabase.from("meetings").insert(payload).select().single();
    setBusy(false);
    if (error) return setError(error.message);
    navigate(`/rapat/${(data as Meeting).id}`);
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl">
      <Card title={id ? "Ubah Data Rapat" : "Rapat Baru"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Judul / perihal rapat">
              <Input required value={form.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
          </div>
          <Field label="Tanggal">
            <Input type="date" required value={form.meeting_date} onChange={(e) => set("meeting_date", e.target.value)} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => set("status", e.target.value as FormState["status"])}>
              <option value="terjadwal">Terjadwal</option>
              <option value="berlangsung">Berlangsung</option>
              <option value="selesai">Selesai</option>
              <option value="dibatalkan">Dibatalkan</option>
            </Select>
          </Field>
          <Field label="Waktu mulai">
            <Input type="time" value={form.start_time ?? ""} onChange={(e) => set("start_time", e.target.value)} />
          </Field>
          <Field label="Waktu selesai">
            <Input type="time" value={form.end_time ?? ""} onChange={(e) => set("end_time", e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Tempat">
              <Input value={form.location ?? ""} onChange={(e) => set("location", e.target.value)} />
            </Field>
          </div>
          <Field label="Penyelenggara / unit">
            <Input value={form.organizer ?? ""} onChange={(e) => set("organizer", e.target.value)} />
          </Field>
          <Field label="Pimpinan rapat">
            <Input value={form.chairperson ?? ""} onChange={(e) => set("chairperson", e.target.value)} />
          </Field>
        </div>
        <div className="mt-4 space-y-2">
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>
              Simpan
            </Button>
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
              Batal
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}
