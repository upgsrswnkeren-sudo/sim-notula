import type { StandardizationResult } from "../shared/standardization.ts";

export type MeetingStatus = "terjadwal" | "berlangsung" | "selesai" | "dibatalkan";

export interface Meeting {
  id: string;
  title: string;
  meeting_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  organizer: string | null;
  chairperson: string | null;
  status: MeetingStatus;
  created_at: string;
}

export type TextDocType = "undangan" | "materi_rapat" | "notulen";

export interface MeetingDocument {
  id: string;
  meeting_id: string;
  doc_type: TextDocType | "jenis_lain";
  title: string | null;
  raw_text: string | null;
  standard_id: string | null;
  standard_en: string | null;
  standardization: StandardizationResult | null;
  attachment_path: string | null;
  updated_at: string;
}

export type AttendanceStatus = "Hadir" | "Izin" | "Tidak Hadir";

export interface Attendance {
  id: string;
  meeting_id: string;
  participant_name: string;
  position: string | null;
  organization: string | null;
  status: AttendanceStatus;
  note: string | null;
}

export type ActionStatus = "belum dimulai" | "dalam proses" | "selesai" | "belum ditentukan";

export interface ActionItem {
  id: string;
  meeting_id: string;
  description: string;
  pic: string;
  deadline: string;
  status: ActionStatus;
}

export interface Photo {
  id: string;
  meeting_id: string;
  storage_path: string;
  caption_raw: string | null;
  caption_id: string | null;
  caption_en: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string | null;
  position: string | null;
  role: "admin" | "notulis" | "viewer";
}
