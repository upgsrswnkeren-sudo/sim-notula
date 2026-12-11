-- SIM Notula: skema awal
-- Jalankan di Supabase: SQL Editor -> New query -> tempel -> Run
-- (atau `supabase db push` bila memakai Supabase CLI)

-- ============ PROFIL PENGGUNA ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  position text,              -- jabatan
  role text not null default 'notulis' check (role in ('admin', 'notulis', 'viewer')),
  created_at timestamptz not null default now()
);

-- Buat profil otomatis saat pengguna mendaftar
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: apakah pengguna saat ini boleh menulis (admin/notulis)
create or replace function public.can_write()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'notulis')
  );
$$;

-- ============ RAPAT ============
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  meeting_date date not null,
  start_time time,
  end_time time,
  location text,
  organizer text,             -- unit/penyelenggara
  chairperson text,           -- pimpinan rapat
  status text not null default 'terjadwal'
    check (status in ('terjadwal', 'berlangsung', 'selesai', 'dibatalkan')),
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============ DOKUMEN TEKS: undangan, materi, notulen ============
create table if not exists public.meeting_documents (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  doc_type text not null
    check (doc_type in ('undangan', 'materi_rapat', 'notulen', 'jenis_lain')),
  title text,
  raw_text text,              -- teks asli dari pengguna
  standard_id text,           -- hasil Bahasa Indonesia baku (disetujui)
  standard_en text,           -- hasil Bahasa Inggris formal (disetujui)
  standardization jsonb,      -- JSON lengkap dari Language Standardization Engine
  attachment_path text,       -- path file di bucket "materi-rapat"
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meeting_documents_meeting_idx on public.meeting_documents(meeting_id, doc_type);

-- ============ PRESENSI ============
create table if not exists public.attendances (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  participant_name text not null,
  position text,              -- jabatan
  organization text,          -- instansi/unit
  status text not null default 'Hadir'
    check (status in ('Hadir', 'Izin', 'Tidak Hadir')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists attendances_meeting_idx on public.attendances(meeting_id);

-- ============ ACTION ITEM (bagian dari notulen) ============
create table if not exists public.action_items (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  description text not null,
  pic text not null default 'belum ditentukan',
  deadline text not null default 'belum ditentukan',
  status text not null default 'belum dimulai'
    check (status in ('belum dimulai', 'dalam proses', 'selesai', 'belum ditentukan')),
  created_at timestamptz not null default now()
);
create index if not exists action_items_meeting_idx on public.action_items(meeting_id);

-- ============ DOKUMENTASI FOTO ============
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  storage_path text not null, -- path file di bucket "foto-rapat"
  caption_raw text,
  caption_id text,
  caption_en text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists photos_meeting_idx on public.photos(meeting_id);

-- ============ LOG STANDARISASI BAHASA ============
create table if not exists public.standardization_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) default auth.uid(),
  meeting_id uuid references public.meetings(id) on delete set null,
  document_type text not null,
  raw_text text not null,
  result jsonb,
  model text,
  created_at timestamptz not null default now()
);

-- ============ updated_at otomatis ============
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists meetings_touch on public.meetings;
create trigger meetings_touch before update on public.meetings
  for each row execute function public.touch_updated_at();
drop trigger if exists meeting_documents_touch on public.meeting_documents;
create trigger meeting_documents_touch before update on public.meeting_documents
  for each row execute function public.touch_updated_at();

-- ============ ROW LEVEL SECURITY ============
-- Model akses: semua pengguna yang login boleh membaca;
-- hanya role admin/notulis yang boleh menambah, mengubah, dan menghapus.
alter table public.profiles enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_documents enable row level security;
alter table public.attendances enable row level security;
alter table public.action_items enable row level security;
alter table public.photos enable row level security;
alter table public.standardization_logs enable row level security;

create policy "profiles: baca" on public.profiles for select to authenticated using (true);
create policy "profiles: ubah diri sendiri" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['meetings', 'meeting_documents', 'attendances', 'action_items', 'photos'] loop
    execute format('create policy "%1$s: baca" on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy "%1$s: tambah" on public.%1$I for insert to authenticated with check (public.can_write())', t);
    execute format('create policy "%1$s: ubah" on public.%1$I for update to authenticated using (public.can_write()) with check (public.can_write())', t);
    execute format('create policy "%1$s: hapus" on public.%1$I for delete to authenticated using (public.can_write())', t);
  end loop;
end $$;

create policy "logs: baca milik sendiri" on public.standardization_logs for select to authenticated
  using (user_id = auth.uid());
create policy "logs: tambah milik sendiri" on public.standardization_logs for insert to authenticated
  with check (user_id = auth.uid());

-- ============ STORAGE ============
insert into storage.buckets (id, name, public)
values ('foto-rapat', 'foto-rapat', false), ('materi-rapat', 'materi-rapat', false)
on conflict (id) do nothing;

create policy "storage: baca" on storage.objects for select to authenticated
  using (bucket_id in ('foto-rapat', 'materi-rapat'));
create policy "storage: unggah" on storage.objects for insert to authenticated
  with check (bucket_id in ('foto-rapat', 'materi-rapat') and public.can_write());
create policy "storage: ubah" on storage.objects for update to authenticated
  using (bucket_id in ('foto-rapat', 'materi-rapat') and public.can_write());
create policy "storage: hapus" on storage.objects for delete to authenticated
  using (bucket_id in ('foto-rapat', 'materi-rapat') and public.can_write());
