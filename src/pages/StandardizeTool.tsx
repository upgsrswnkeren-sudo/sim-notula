import { useState } from "react";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS, type DocumentType } from "../shared/standardization.ts";
import { Card, Field, Input, Select, Textarea } from "../components/ui.tsx";
import StandardizePanel from "../components/StandardizePanel.tsx";

/** Halaman bebas untuk mencoba Language Standardization Engine tanpa terikat rapat tertentu. */
export default function StandardizeTool() {
  const [docType, setDocType] = useState<DocumentType>("notulen");
  const [context, setContext] = useState("");
  const [audience, setAudience] = useState("");
  const [raw, setRaw] = useState("");

  return (
    <div className="mx-auto max-w-3xl">
      <Card title="Standarisasi Bahasa (Bahasa Indonesia baku + Formal English)">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Jenis dokumen">
              <Select value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)}>
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {DOCUMENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Audiens (opsional)">
              <Input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="mis. pimpinan dan peserta rapat" />
            </Field>
          </div>
          <Field label="Konteks rapat (opsional)">
            <Input value={context} onChange={(e) => setContext(e.target.value)} placeholder="mis. Rapat koordinasi anggaran 2027" />
          </Field>
          <Field label="Teks asli">
            <Textarea rows={8} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="rapat mulai jam 9 an, yg hadir pak budi dkk, hasilnya kita lanjut minggu depan" />
          </Field>
          <StandardizePanel documentType={docType} rawText={raw} meetingContext={context} audience={audience} />
        </div>
      </Card>
    </div>
  );
}
