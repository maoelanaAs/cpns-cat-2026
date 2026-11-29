-- ============================================================================
-- 01_SCHEMA_RLS.SQL — Database Simulasi CAT CPNS 2026
-- ============================================================================

-- 1. TABEL PROFILES (Terhubung 1-ke-1 dengan auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama_lengkap text,
  email text,
  role text not null default 'peserta' check (role in ('peserta', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. TABEL PACKAGES (Daftar Paket Tryout)
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  deskripsi text,
  durasi_menit integer not null default 100,
  jumlah_soal integer not null default 110,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. TABEL QUESTIONS (Bank Soal + Kunci Jawaban + Pembahasan)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  nomor_urut integer not null,
  kategori text not null check (kategori in ('TWK', 'TIU', 'TKP')),
  sub_materi text not null,
  teks_soal text not null,
  gambar_url text,
  opsi jsonb not null,
  kunci_jawaban jsonb not null,
  pembahasan text not null,
  created_at timestamptz not null default now(),
  unique (package_id, nomor_urut)
);

-- 4. TABEL TRYOUT_SESSIONS (Riwayat & Skor Sesi Ujian Peserta)
create table if not exists public.tryout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid not null references public.packages(id) on delete cascade,
  formasi text not null default 'UMUM' check (
    formasi in (
      'UMUM',
      'CUM_LAUDE',
      'DIASPORA',
      'DISABILITAS',
      'DISABILITAS_NETRA',
      'PAPUA',
      'DAERAH_TERTINGGAL'
    )
  ),
  waktu_mulai timestamptz not null default now(),
  waktu_selesai timestamptz,
  status text not null default 'berlangsung' check (status in ('berlangsung', 'selesai')),
  skor_twk integer not null default 0,
  skor_tiu integer not null default 0,
  skor_tkp integer not null default 0,
  total_skor integer not null default 0,
  lulus_pg boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. TABEL USER_ANSWERS (Jawaban Peserta per Nomor Soal)
create table if not exists public.user_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.tryout_sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  jawaban_dipilih text check (jawaban_dipilih in ('A', 'B', 'C', 'D', 'E')),
  ragu_ragu boolean not null default false,
  poin_diperoleh integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (session_id, question_id)
);

-- Index untuk mempercepat query ujian & riwayat
create index if not exists idx_questions_package_nomor on public.questions (package_id, nomor_urut);
create index if not exists idx_sessions_user_status on public.tryout_sessions (user_id, status);
create index if not exists idx_answers_session on public.user_answers (session_id);

-- ============================================================================
-- TRIGGER OTOMATIS: Buat baris profiles saat akun baru mendaftar
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, nama_lengkap)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data ->> 'nama_lengkap',
      new.raw_user_meta_data ->> 'full_name',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper aman untuk membaca role user tanpa memicu rekursi RLS
create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.packages enable row level security;
alter table public.questions enable row level security;
alter table public.tryout_sessions enable row level security;
alter table public.user_answers enable row level security;

-- Policy: profiles
drop policy if exists "User dapat melihat profil sendiri" on public.profiles;
create policy "User dapat melihat profil sendiri"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "User dapat memperbarui profil sendiri" on public.profiles;
create policy "User dapat memperbarui profil sendiri"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.get_my_role());

-- Policy: packages (Paket yang dipublikasikan boleh dibaca)
drop policy if exists "Paket publik dapat dilihat" on public.packages;
create policy "Paket publik dapat dilihat"
  on public.packages
  for select
  to anon, authenticated
  using (is_published = true);

-- Policy: questions (Kunci & pembahasan HANYA terbuka setelah sesi ujian selesai)
drop policy if exists "Soal lengkap terbuka setelah ujian selesai" on public.questions;
create policy "Soal lengkap terbuka setelah ujian selesai"
  on public.questions
  for select
  to authenticated
  using (
    public.get_my_role() = 'admin'
    or exists (
      select 1
      from public.tryout_sessions ts
      where ts.package_id = questions.package_id
        and ts.user_id = auth.uid()
        and ts.status = 'selesai'
    )
  );

-- Policy: tryout_sessions (User hanya melihat & membuat sesi miliknya sendiri)
drop policy if exists "User dapat melihat sesi miliknya" on public.tryout_sessions;
create policy "User dapat melihat sesi miliknya"
  on public.tryout_sessions
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "User dapat memulai sesi baru" on public.tryout_sessions;
create policy "User dapat memulai sesi baru"
  on public.tryout_sessions
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'berlangsung'
    and skor_twk = 0
    and skor_tiu = 0
    and skor_tkp = 0
    and total_skor = 0
    and lulus_pg = false
  );

-- Policy: user_answers (Hanya boleh isi/ubah saat sesi masih berlangsung)
drop policy if exists "User dapat melihat jawabannya sendiri" on public.user_answers;
create policy "User dapat melihat jawabannya sendiri"
  on public.user_answers
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.tryout_sessions ts
      where ts.id = user_answers.session_id
        and ts.user_id = auth.uid()
    )
  );

drop policy if exists "User dapat menyimpan jawaban saat berlangsung" on public.user_answers;
create policy "User dapat menyimpan jawaban saat berlangsung"
  on public.user_answers
  for insert
  to authenticated
  with check (
    poin_diperoleh = 0
    and exists (
      select 1
      from public.tryout_sessions ts
      where ts.id = user_answers.session_id
        and ts.user_id = auth.uid()
        and ts.status = 'berlangsung'
    )
  );

drop policy if exists "User dapat mengubah jawaban saat berlangsung" on public.user_answers;
create policy "User dapat mengubah jawaban saat berlangsung"
  on public.user_answers
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.tryout_sessions ts
      where ts.id = user_answers.session_id
        and ts.user_id = auth.uid()
        and ts.status = 'berlangsung'
    )
  )
  with check (
    poin_diperoleh = 0
    and exists (
      select 1
      from public.tryout_sessions ts
      where ts.id = user_answers.session_id
        and ts.user_id = auth.uid()
        and ts.status = 'berlangsung'
    )
  );

-- ============================================================================
-- FUNGSI AMAN (RPC): Mengambil soal ujian TANPA kunci jawaban & pembahasan
-- ============================================================================
create or replace function public.get_package_questions_public(p_package_id uuid)
returns table (
  id uuid,
  package_id uuid,
  nomor_urut integer,
  kategori text,
  sub_materi text,
  teks_soal text,
  gambar_url text,
  opsi jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    q.id,
    q.package_id,
    q.nomor_urut,
    q.kategori,
    q.sub_materi,
    q.teks_soal,
    q.gambar_url,
    q.opsi
  from public.questions q
  join public.packages p on p.id = q.package_id
  where q.package_id = p_package_id
    and p.is_published = true
    and auth.uid() is not null
  order by q.nomor_urut asc;
$$;

revoke all on function public.get_package_questions_public(uuid) from public;
grant execute on function public.get_package_questions_public(uuid) to authenticated;