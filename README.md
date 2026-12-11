# SIM Notula

Sistem Informasi Dokumentasi Kegiatan Rapat: undangan, materi rapat, presensi, notulen (dengan action item), dan dokumentasi foto, plus **Language Standardization Engine** yang merapikan teks ke Bahasa Indonesia baku (PUEBI/EYD) dan Bahasa Inggris formal memakai Claude API.

## Arsitektur

| Bagian | Teknologi |
|---|---|
| Frontend | React 19 + Vite + TypeScript + Tailwind CSS (SPA statis di Netlify) |
| Auth | Supabase Auth (email + kata sandi) |
| Database | Supabase Postgres dengan Row Level Security |
| File | Supabase Storage: bucket privat `foto-rapat` dan `materi-rapat` |
| AI | Netlify Function `/api/standardize` → Claude API (`claude-opus-5-5`), output JSON terstruktur |

```
Browser ──(Supabase JS, token pengguna)──> Supabase (DB, Auth, Storage)
   │
   └──POST /api/standardize (Bearer token)──> Netlify Function ──> Claude API
                                              (verifikasi token ke Supabase,
                                               API key hanya ada di server)
```

### Tabel

| Tabel | Isi |
|---|---|
| `profiles` | Nama, jabatan, peran (`admin` / `notulis` / `viewer`) |
| `meetings` | Judul, tanggal, waktu, tempat, penyelenggara, pimpinan, status |
| `meeting_documents` | Undangan, materi, notulen: teks asli, versi ID baku, versi EN formal, JSON standarisasi, lampiran |
| `attendances` | Presensi: nama, jabatan, instansi, status Hadir/Izin/Tidak Hadir |
| `action_items` | Tindak lanjut notulen: PIC, deadline, status |
| `photos` | Foto kegiatan + caption ID/EN |
| `standardization_logs` | Riwayat setiap pemanggilan standarisasi |

**Hak akses:** semua pengguna yang login bisa membaca. Hanya peran `admin` dan `notulis` yang bisa menambah/mengubah/menghapus. Pengguna baru otomatis berperan `notulis`; ubah di tabel `profiles` bila perlu.

## Langkah deploy

### 1. Supabase
1. Buat proyek di <https://supabase.com>.
2. Buka **SQL Editor → New query**, tempel isi `supabase/migrations/001_init.sql`, lalu **Run**. Ini membuat tabel, RLS, trigger profil, dan dua bucket storage.
3. **Authentication → URL Configuration**: isi *Site URL* dengan alamat Netlify Anda (mis. `https://sim-notula.netlify.app`).
4. Bila aplikasi hanya untuk internal, matikan pendaftaran publik di **Authentication → Providers → Email** setelah akun tim dibuat, atau undang pengguna lewat **Authentication → Users → Invite**.
5. Catat dari **Project Settings → API**: `Project URL` dan `anon public key`.

### 2. Claude API
Buat API key di <https://console.anthropic.com> (menu API Keys).

### 3. Netlify
1. **Add new site → Import an existing project → GitHub**, pilih repo ini. Build command dan folder publish sudah diatur di `netlify.toml`.
2. **Site configuration → Environment variables**, tambahkan:

| Variabel | Nilai |
|---|---|
| `VITE_SUPABASE_URL` | Project URL Supabase |
| `VITE_SUPABASE_ANON_KEY` | anon public key Supabase |
| `SUPABASE_URL` | sama dengan `VITE_SUPABASE_URL` |
| `SUPABASE_ANON_KEY` | sama dengan `VITE_SUPABASE_ANON_KEY` |
| `ANTHROPIC_API_KEY` | API key Claude (rahasia, jangan diberi prefix `VITE_`) |
| `CLAUDE_MODEL` | opsional, default `claude-opus-5-5` |
| `STANDARDIZE_EFFORT` | opsional: `low` (default, paling cepat), `medium`, `high` |

3. **Deploys → Trigger deploy**.

> Jangan pernah menempelkan API key di chat, kode, atau commit. Simpan hanya di environment variables Netlify.

### Pengembangan lokal
```bash
npm install
cp .env.example .env     # isi nilainya
npx netlify dev          # menjalankan Vite + Netlify Functions di http://localhost:8888
```

## Language Standardization Engine

- Prompt lengkap ada di `netlify/lib/prompt.ts`. Bagian INPUT dikirim sebagai pesan user, instruksi lain sebagai system prompt (di-cache).
- Output dijamin sesuai skema JSON lewat *structured outputs*, lalu ditampilkan di panel: versi ID/EN, penanda `[PERLU KONFIRMASI: ...]` disorot kuning, daftar perubahan, glosarium, dan pemeriksaan kualitas.
- Hasil **tidak** tersimpan otomatis. Pengguna menekan "Pakai hasil ini", meninjau/menyunting, lalu "Simpan".
- Respons di-stream agar tidak terkena batas waktu fungsi sinkron Netlify (10 detik).
- Penolakan model ditangani lewat *server-side fallback* (`fallbacks: "default"`).
- Teks kosong langsung dijawab sesuai ketentuan prompt tanpa memanggil API.

## Fitur per modul

1. **Undangan**: draf bebas → undangan resmi ID/EN.
2. **Materi rapat**: poin materi + ringkasan eksekutif, unggah lampiran (PDF/PPT/DOC).
3. **Presensi**: tambah peserta satu per satu atau impor massal (`Nama, Jabatan, Instansi, Status`); status yang tidak jelas ditandai `[PERLU KONFIRMASI]`.
4. **Notulen**: catatan bebas → Pembukaan, Agenda, Pembahasan, Keputusan, Action Item; tabel action item dengan PIC, deadline, status.
5. **Dokumentasi foto**: unggah banyak foto, caption satu kalimat ID/EN.
6. **Cetak laporan**: satu halaman berisi semua modul, bisa beralih ID/EN, cetak atau simpan sebagai PDF dari browser.
