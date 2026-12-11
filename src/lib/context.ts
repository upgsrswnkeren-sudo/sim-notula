import type { Meeting } from "./types.ts";
import { formatDate, formatTime } from "../components/ui.tsx";

/** Ringkasan konteks rapat yang dikirim ke Language Standardization Engine. */
export function meetingContext(m: Meeting): string {
  return [
    `Judul: ${m.title}`,
    `Hari/tanggal: ${formatDate(m.meeting_date)}`,
    m.start_time && `Waktu: ${formatTime(m.start_time)}${m.end_time ? `–${formatTime(m.end_time)}` : ""}`,
    m.location && `Tempat: ${m.location}`,
    m.organizer && `Penyelenggara: ${m.organizer}`,
    m.chairperson && `Pimpinan rapat: ${m.chairperson}`,
  ]
    .filter(Boolean)
    .join("; ");
}
