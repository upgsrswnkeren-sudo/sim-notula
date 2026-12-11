import { useRef, useState } from "react";
import { standardizeText } from "../lib/standardize.ts";
import type { DocumentType, StandardizationResult } from "../shared/standardization.ts";
import { Button, ErrorText } from "./ui.tsx";

interface Props {
  documentType: DocumentType;
  rawText: string;
  meetingContext?: string;
  audience?: string;
  meetingId?: string;
  /** Dipanggil saat pengguna menyetujui hasil. */
  onApply?: (result: StandardizationResult) => void;
  applyLabel?: string;
  disabled?: boolean;
}

/** Menyorot penanda [PERLU KONFIRMASI: ...] agar mudah terlihat. */
function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(\[PERLU KONFIRMASI:[^\]]*\])/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("[PERLU KONFIRMASI") ? (
          <mark key={i} className="rounded bg-amber-200 px-0.5">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export default function StandardizePanel(props: Props) {
  const [result, setResult] = useState<StandardizationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [lang, setLang] = useState<"id" | "en">("id");
  const abortRef = useRef<AbortController | null>(null);

  async function run() {
    setError("");
    setResult(null);
    setLoading(true);
    setProgress(0);
    abortRef.current = new AbortController();
    try {
      const r = await standardizeText(
        {
          document_type: props.documentType,
          meeting_context: props.meetingContext ?? "",
          audience: props.audience ?? "",
          raw_text: props.rawText,
        },
        { meetingId: props.meetingId, onProgress: setProgress, signal: abortRef.current.signal },
      );
      setResult(r);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const qc = result?.quality_check;
  const qcOk = qc && qc.facts_preserved && qc.names_unchanged && qc.numbers_unchanged;

  return (
    <div className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={run} disabled={loading || props.disabled || !props.rawText.trim()}>
          {loading ? "Memproses…" : "✨ Standarkan Bahasa (ID + EN)"}
        </Button>
        {loading && (
          <>
            <span className="text-xs text-slate-500">{progress > 0 ? `${progress} karakter diterima` : "Menghubungi Claude…"}</span>
            <Button type="button" variant="ghost" onClick={() => abortRef.current?.abort()}>
              Batal
            </Button>
          </>
        )}
      </div>
      <ErrorText>{error}</ErrorText>

      {result && (
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            {(["id", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded px-2 py-1 text-xs font-semibold ${lang === l ? "bg-indigo-700 text-white" : "bg-white text-slate-700"}`}
              >
                {l === "id" ? "Bahasa Indonesia baku" : "Formal English"}
              </button>
            ))}
            <span className="ml-auto text-xs text-slate-500">Bahasa sumber: {result.source_language}</span>
          </div>
          <div className="whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-3 leading-relaxed">
            <Highlighted text={lang === "id" ? result.standard_id : result.standard_en} />
          </div>

          {result.ambiguities.length > 0 && (
            <div className="rounded-md bg-amber-50 p-3">
              <p className="mb-1 font-semibold text-amber-800">Perlu konfirmasi</p>
              <ul className="list-disc space-y-0.5 pl-5 text-amber-900">
                {result.ambiguities.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {result.changes.length > 0 && (
            <details className="rounded-md bg-white p-3">
              <summary className="cursor-pointer font-semibold">Perubahan penting ({result.changes.length})</summary>
              <table className="mt-2 w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-1 pr-2">Sebelum</th>
                    <th className="py-1 pr-2">Sesudah</th>
                    <th className="py-1">Alasan</th>
                  </tr>
                </thead>
                <tbody>
                  {result.changes.map((c, i) => (
                    <tr key={i} className="border-t border-slate-100 align-top">
                      <td className="py-1 pr-2 text-red-700 line-through">{c.before}</td>
                      <td className="py-1 pr-2 text-green-700">{c.after}</td>
                      <td className="py-1 text-slate-600">{c.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}

          {result.glossary.length > 0 && (
            <details className="rounded-md bg-white p-3">
              <summary className="cursor-pointer font-semibold">Glosarium ({result.glossary.length})</summary>
              <ul className="mt-2 space-y-0.5 text-xs">
                {result.glossary.map((g, i) => (
                  <li key={i}>
                    <b>{g.term}</b>: {g.id} / <i>{g.en}</i>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {qc && (
            <p className={`text-xs ${qcOk ? "text-green-700" : "text-red-700"}`}>
              Pemeriksaan kualitas: fakta {qc.facts_preserved ? "✓" : "✗"} · nama {qc.names_unchanged ? "✓" : "✗"} · angka{" "}
              {qc.numbers_unchanged ? "✓" : "✗"}
              {qc.notes && ` — ${qc.notes}`}
            </p>
          )}

          {props.onApply && (
            <div className="flex gap-2">
              <Button type="button" onClick={() => props.onApply!(result)}>
                {props.applyLabel ?? "Gunakan hasil ini"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setResult(null)}>
                Abaikan
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
