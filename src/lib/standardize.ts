import { supabase } from "./supabase.ts";
import type { StandardizationResult, StandardizeRequest } from "../shared/standardization.ts";

/**
 * Memanggil Netlify Function /api/standardize.
 * Respons di-stream sebagai teks; onProgress menerima jumlah karakter yang sudah diterima.
 */
export async function standardizeText(
  input: StandardizeRequest,
  opts: { meetingId?: string; onProgress?: (chars: number) => void; signal?: AbortSignal } = {},
): Promise<StandardizationResult> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Silakan login terlebih dahulu.");

  const res = await fetch("/api/standardize", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
    signal: opts.signal,
  });

  if (!res.ok || !res.body) {
    let msg = `Gagal (${res.status})`;
    try {
      msg = (await res.json()).error ?? msg;
    } catch {
      /* abaikan */
    }
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    opts.onProgress?.(text.length);
  }
  text += decoder.decode();

  const errIdx = text.indexOf("\n__ERROR__:");
  if (errIdx >= 0) throw new Error(text.slice(errIdx + 11).trim());

  let result: StandardizationResult;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error("Respons bukan JSON valid. Silakan coba lagi.");
  }

  // Simpan log (abaikan bila gagal)
  const model = res.headers.get("x-model");
  void supabase
    .from("standardization_logs")
    .insert({
      meeting_id: opts.meetingId ?? null,
      document_type: result.document_type,
      raw_text: input.raw_text,
      result,
      model,
    })
    .then(({ error }) => error && console.warn("log gagal:", error.message));

  return result;
}
