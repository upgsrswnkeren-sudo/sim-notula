// Netlify Function: Language Standardization Engine
// POST /api/standardize  (Authorization: Bearer <Supabase access token>)
// Body: { document_type, meeting_context?, audience?, raw_text }
// Respons: teks JSON di-stream (agar tidak terkena batas waktu fungsi sinkron),
// klien menggabungkan potongan lalu mem-parse JSON di akhir.

import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { SYSTEM_PROMPT, OUTPUT_SCHEMA, buildUserMessage } from "../lib/prompt.ts";
import {
  MAX_RAW_TEXT_CHARS,
  emptyResult,
  normalizeDocumentType,
  type StandardizeRequest,
} from "../../src/shared/standardization.ts";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
type Effort = (typeof EFFORTS)[number];
// "low" menjaga respons cepat; naikkan ke "medium"/"high" bila kualitas perlu ditingkatkan.
const EFFORT: Effort = EFFORTS.includes(process.env.STANDARDIZE_EFFORT as Effort)
  ? (process.env.STANDARDIZE_EFFORT as Effort)
  : "low";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function requireUser(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return null;
  const supabase = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data.user;
}

export default async (req: Request) => {
  if (req.method !== "POST") return json(405, { error: "Metode tidak diizinkan" });
  if (!process.env.ANTHROPIC_API_KEY) {
    return json(500, { error: "ANTHROPIC_API_KEY belum diatur di Netlify" });
  }

  const user = await requireUser(req);
  if (!user) return json(401, { error: "Sesi tidak valid. Silakan login kembali." });

  let body: StandardizeRequest;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Body harus JSON" });
  }

  const documentType = normalizeDocumentType(body.document_type);
  const rawText = typeof body.raw_text === "string" ? body.raw_text.trim() : "";
  if (rawText.length > MAX_RAW_TEXT_CHARS) {
    return json(413, { error: `Teks terlalu panjang (maks. ${MAX_RAW_TEXT_CHARS} karakter)` });
  }
  if (!rawText) {
    return new Response(JSON.stringify(emptyResult(documentType)), {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: EFFORT,
      format: { type: "json_schema", schema: OUTPUT_SCHEMA as unknown as Record<string, unknown> },
    },
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [
      {
        role: "user",
        content: buildUserMessage({
          document_type: documentType,
          meeting_context: String(body.meeting_context ?? "").slice(0, 2000),
          audience: String(body.audience ?? "").slice(0, 500),
          raw_text: rawText,
        }),
      },
    ],
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      stream.on("text", (delta) => controller.enqueue(encoder.encode(delta)));
      try {
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n__ERROR__:Permintaan ditolak oleh model."));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("\n__ERROR__:Hasil terpotong karena terlalu panjang."));
        }
      } catch (err) {
        const msg = err instanceof Anthropic.APIError ? `${err.status ?? ""} ${err.message}` : "Gagal menghubungi Claude API";
        console.error("standardize error", err);
        controller.enqueue(encoder.encode(`\n__ERROR__:${msg}`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(readable, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-model": MODEL,
    },
  });
};

export const config: Config = {
  path: "/api/standardize",
};
