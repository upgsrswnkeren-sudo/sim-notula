import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase.ts";
import type { ActionItem, ActionStatus, Meeting } from "../../lib/types.ts";
import { useAuth } from "../AuthProvider.tsx";
import { Button, Card, ErrorText, Input, Select } from "../ui.tsx";

const STATUSES: ActionStatus[] = ["belum dimulai", "dalam proses", "selesai", "belum ditentukan"];

export default function ActionItems({ meeting }: { meeting: Meeting }) {
  const { canWrite } = useAuth();
  const [items, setItems] = useState<ActionItem[]>([]);
  const [draft, setDraft] = useState({ description: "", pic: "", deadline: "" });
  const [error, setError] = useState("");

  const load = () =>
    supabase
      .from("action_items")
      .select("*")
      .eq("meeting_id", meeting.id)
      .order("created_at")
      .then(({ data, error }) => {
        if (error) setError(error.message);
        setItems((data as ActionItem[]) ?? []);
      });

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting.id]);

  async function add(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("action_items").insert({
      meeting_id: meeting.id,
      description: draft.description,
      pic: draft.pic.trim() || "belum ditentukan",
      deadline: draft.deadline.trim() || "belum ditentukan",
      status: "belum dimulai",
    });
    if (error) return setError(error.message);
    setDraft({ description: "", pic: "", deadline: "" });
    load();
  }

  async function update(id: string, patch: Partial<ActionItem>) {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("action_items").update(patch).eq("id", id);
    if (error) setError(error.message);
  }

  async function remove(id: string) {
    const { error } = await supabase.from("action_items").delete().eq("id", id);
    if (error) return setError(error.message);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }

  return (
    <Card title="Action Item / Tindak Lanjut">
      <div className="space-y-3">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr>
              <th className="py-1 pr-2">No.</th>
              <th className="py-1 pr-2">Tindak lanjut</th>
              <th className="py-1 pr-2">PIC</th>
              <th className="py-1 pr-2">Deadline</th>
              <th className="py-1 pr-2">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={it.id} className="border-t border-slate-100 align-top">
                <td className="py-1 pr-2">{i + 1}</td>
                <td className="py-1 pr-2">{it.description}</td>
                <td className="py-1 pr-2">{it.pic}</td>
                <td className="py-1 pr-2">{it.deadline}</td>
                <td className="py-1 pr-2">
                  <Select value={it.status} disabled={!canWrite} onChange={(e) => update(it.id, { status: e.target.value as ActionStatus })}>
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                </td>
                <td className="py-1">
                  {canWrite && (
                    <Button variant="ghost" onClick={() => remove(it.id)}>
                      ✕
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="py-2 text-slate-500">
                  Belum ada action item.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {canWrite && (
          <form onSubmit={add} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
            <Input required placeholder="Tindak lanjut" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            <Input placeholder="PIC" value={draft.pic} onChange={(e) => setDraft({ ...draft, pic: e.target.value })} />
            <Input placeholder="Deadline (mis. 20 Desember 2026)" value={draft.deadline} onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} />
            <Button type="submit">Tambah</Button>
          </form>
        )}
        <ErrorText>{error}</ErrorText>
      </div>
    </Card>
  );
}
