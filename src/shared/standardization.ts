// Dipakai bersama oleh frontend dan Netlify Function.

export const DOCUMENT_TYPES = [
  "undangan",
  "materi_rapat",
  "presensi",
  "notulen",
  "dokumentasi_foto",
  "jenis_lain",
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  undangan: "Undangan",
  materi_rapat: "Materi Rapat",
  presensi: "Presensi",
  notulen: "Notulen",
  dokumentasi_foto: "Dokumentasi Foto",
  jenis_lain: "Jenis Lain",
};

export function normalizeDocumentType(value: unknown): DocumentType {
  return DOCUMENT_TYPES.includes(value as DocumentType) ? (value as DocumentType) : "jenis_lain";
}

export interface StandardizeRequest {
  document_type: string;
  meeting_context?: string;
  audience?: string;
  raw_text: string;
}

export interface StandardizationResult {
  source_language: "id" | "en" | "mixed" | "unknown";
  document_type: DocumentType;
  standard_id: string;
  standard_en: string;
  changes: { before: string; after: string; reason: string }[];
  ambiguities: string[];
  glossary: { term: string; id: string; en: string }[];
  quality_check: {
    facts_preserved: boolean;
    names_unchanged: boolean;
    numbers_unchanged: boolean;
    notes: string;
  };
}

export const MAX_RAW_TEXT_CHARS = 30000;

export function emptyResult(documentType: DocumentType): StandardizationResult {
  return {
    source_language: "unknown",
    document_type: documentType,
    standard_id: "",
    standard_en: "",
    changes: [],
    ambiguities: ["[PERLU KONFIRMASI: teks tidak tersedia]"],
    glossary: [],
    quality_check: {
      facts_preserved: true,
      names_unchanged: true,
      numbers_unchanged: true,
      notes: "Teks masukan kosong.",
    },
  };
}
