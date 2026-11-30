-- ============================================================================
-- 05_V2_BANK_SOAL_MIGRATION.SQL
-- Migrasi v1.0 (Paket Statis) -> v2.0 (Bank Soal Dinamis, Latihan Instan & XP)
-- ============================================================================

-- 1. RESET DATA LAMA (Akun & role di tabel profiles TIDAK disentuh)
truncate table
  public.user_answers,
  public.tryout_sessions,
  public.questions,
  public.packages
cascade;

-- 2. TAMBAH KOLOM GAMIFIKASI (XP & STREAK) DI PROFILES
alter table public.profiles
  add column if not exists xp integer not null default 0,
  add column if not exists streak_days integer not null default 0,
  add column if not exists last_practice_date date;

-- 3. UBAH TABEL QUESTIONS MENJADI BANK SOAL TERPUSAT
alter table public.questions
  alter column package_id drop not null,
  alter column nomor_urut drop not null;

alter table public.questions
  drop constraint if exists questions_package_id_nomor_urut_key;

alter table public.questions
  add column if not exists is_active boolean not null default true,
  add column if not exists include_in_tryout boolean not null default true;

create index if not exists idx_questions_bank_filter
  on public.questions (kategori, sub_materi, is_active, include_in_tryout);

-- 4. PERLUAS TABEL TRYOUT_SESSIONS UNTUK 2 MODE (TRYOUT_SKD & LATIHAN_INSTAN)
alter table public.tryout_sessions
  alter column package_id drop not null;

alter table public.tryout_sessions
  add column if not exists waktu_selesai timestamptz,
  add column if not exists mode text not null default 'TRYOUT_SKD',
  add column if not exists judul_sesi text not null default 'Tryout SKD CPNS 2026',
  add column if not exists target_kategori text,
  add column if not exists target_sub_materi text,
  add column if not exists jumlah_soal integer not null default 0,
  add column if not exists durasi_menit integer not null default 100,
  add column if not exists xp_earned integer not null default 0;

alter table public.tryout_sessions
  drop constraint if exists tryout_sessions_mode_check;
alter table public.tryout_sessions
  add constraint tryout_sessions_mode_check
  check (mode in ('TRYOUT_SKD', 'LATIHAN_INSTAN'));

alter table public.tryout_sessions
  drop constraint if exists tryout_sessions_target_kategori_check;
alter table public.tryout_sessions
  add constraint tryout_sessions_target_kategori_check
  check (target_kategori is null or target_kategori in ('TWK', 'TIU', 'TKP'));

-- 5. TABEL BARU: SESSION_QUESTIONS (Snapshot Soal Acak & Nomor Urut per Sesi)
create table if not exists public.session_questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.tryout_sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  nomor_urut integer not null,
  unique (session_id, nomor_urut),
  unique (session_id, question_id)
);

create index if not exists idx_session_questions_session
  on public.session_questions (session_id, nomor_urut);

alter table public.session_questions enable row level security;

drop policy if exists "User dapat melihat daftar soal sesinya" on public.session_questions;
create policy "User dapat melihat daftar soal sesinya"
  on public.session_questions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.tryout_sessions ts
      where ts.id = session_questions.session_id
        and ts.user_id = auth.uid()
    )
  );

-- 6. PERBARUI RLS QUESTIONS AGAR BERBASIS SESSION_QUESTIONS
drop policy if exists "Soal lengkap terbuka setelah ujian selesai" on public.questions;
create policy "Soal lengkap terbuka setelah ujian selesai"
  on public.questions
  for select
  to authenticated
  using (
    public.get_my_role() = 'admin'
    or exists (
      select 1
      from public.session_questions sq
      join public.tryout_sessions ts on ts.id = sq.session_id
      where sq.question_id = questions.id
        and ts.user_id = auth.uid()
        and ts.status = 'selesai'
    )
  );

-- ============================================================================
-- HELPER INTERNAL (TIDAK DAPAT DIPANGGIL LANGSUNG DARI BROWSER)
-- ============================================================================

-- Helper A: Normalisasi opsi, peta bobot A-E, dan kunci terbaik
create or replace function public._parse_question_meta(
  p_kategori text,
  p_opsi jsonb,
  p_kunci_raw jsonb
)
returns table (
  opsi_clean jsonb,
  bobot_opsi jsonb,
  kunci_terbaik text
)
language plpgsql
immutable
set search_path = public
as $$
declare
  v_kategori text := trim(upper(coalesce(p_kategori, '')));
  v_kunci text := '';
  v_bobot_map jsonb;
  v_effective_bobot jsonb := '{}'::jsonb;
  v_opsi_out jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_opt_key text;
  v_opt_text text;
  v_opt_poin int;
  v_best_key text := '';
  v_best_poin int := -1;
begin
  if jsonb_typeof(p_kunci_raw) = 'object' then
    v_kunci := trim(upper(coalesce(
      p_kunci_raw->>'correct_option',
      p_kunci_raw->>'jawaban_benar',
      p_kunci_raw->>'answer',
      p_kunci_raw->>'kunci',
      p_kunci_raw->>'key',
      ''
    )));
  elsif jsonb_typeof(p_kunci_raw) = 'string' then
    v_kunci := trim(upper(coalesce(p_kunci_raw #>> '{}', '')));
  end if;

  v_bobot_map := case
    when jsonb_typeof(p_kunci_raw->'weights') = 'object' then p_kunci_raw->'weights'
    when jsonb_typeof(p_kunci_raw->'scores') = 'object' then p_kunci_raw->'scores'
    when jsonb_typeof(p_kunci_raw->'points') = 'object' then p_kunci_raw->'points'
    when jsonb_typeof(p_kunci_raw->'bobot') = 'object' then p_kunci_raw->'bobot'
    when jsonb_typeof(p_kunci_raw->'bobot_opsi') = 'object' then p_kunci_raw->'bobot_opsi'
    when jsonb_typeof(p_kunci_raw) = 'object' then p_kunci_raw
    else '{}'::jsonb
  end;

  v_best_key := v_kunci;

  if jsonb_typeof(p_opsi) = 'array' then
    for v_elem in select value from jsonb_array_elements(p_opsi)
    loop
      v_opt_key := trim(upper(coalesce(v_elem->>'key', '')));
      v_opt_text := coalesce(v_elem->>'text', v_elem->>'teks', '');
      if v_opt_key = '' then
        continue;
      end if;

      if (v_elem ? 'poin') and (v_elem->>'poin') ~ '^-?[0-9]+$' then
        v_opt_poin := (v_elem->>'poin')::int;
      elsif (v_elem ? 'bobot') and (v_elem->>'bobot') ~ '^-?[0-9]+$' then
        v_opt_poin := (v_elem->>'bobot')::int;
      elsif (v_bobot_map ? v_opt_key) and (v_bobot_map->>v_opt_key) ~ '^-?[0-9]+$' then
        v_opt_poin := (v_bobot_map->>v_opt_key)::int;
      elsif (v_bobot_map ? lower(v_opt_key)) and (v_bobot_map->>lower(v_opt_key)) ~ '^-?[0-9]+$' then
        v_opt_poin := (v_bobot_map->>lower(v_opt_key))::int;
      elsif v_kategori in ('TWK', 'TIU') and v_kunci <> '' then
        v_opt_poin := case when v_opt_key = v_kunci then 5 else 0 end;
      else
        v_opt_poin := 0;
      end if;

      v_opsi_out := v_opsi_out || jsonb_build_array(
        jsonb_build_object('key', v_opt_key, 'text', v_opt_text)
      );
      v_effective_bobot := v_effective_bobot || jsonb_build_object(v_opt_key, v_opt_poin);

      if v_opt_poin > v_best_poin then
        v_best_poin := v_opt_poin;
        v_best_key := v_opt_key;
      end if;
    end loop;
  end if;

  opsi_clean := v_opsi_out;
  bobot_opsi := v_effective_bobot;
  kunci_terbaik := coalesce(nullif(v_kunci, ''), v_best_key);
  return next;
end;
$$;

revoke all on function public._parse_question_meta(text, jsonb, jsonb) from public, anon, authenticated;

-- Helper B: Tambah XP & Perbarui Streak Harian (Zona Waktu WIB)
create or replace function public._award_user_xp(p_uid uuid, p_xp int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_last date;
  v_streak int;
begin
  if p_xp <= 0 then
    return;
  end if;

  select last_practice_date, streak_days
  into v_last, v_streak
  from public.profiles
  where id = p_uid
  for update;

  if not found then
    return;
  end if;

  if v_last = v_today then
    update public.profiles
    set xp = xp + p_xp
    where id = p_uid;
  elsif v_last = (v_today - 1) then
    update public.profiles
    set xp = xp + p_xp,
        streak_days = coalesce(v_streak, 0) + 1,
        last_practice_date = v_today
    where id = p_uid;
  else
    update public.profiles
    set xp = xp + p_xp,
        streak_days = 1,
        last_practice_date = v_today
    where id = p_uid;
  end if;
end;
$$;

revoke all on function public._award_user_xp(uuid, int) from public, anon, authenticated;

-- ============================================================================
-- RPC PUBLIK (TERAUTENTIKASI) UNTUK v2.0
-- ============================================================================

-- 1. Katalog Stok Bank Soal per Kategori & Sub-Materi
create or replace function public.get_bank_soal_catalog()
returns table (
  kategori text,
  sub_materi text,
  total_aktif integer,
  total_tryout integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    q.kategori,
    q.sub_materi,
    count(*)::integer as total_aktif,
    count(*) filter (where q.include_in_tryout = true)::integer as total_tryout
  from public.questions q
  where q.is_active = true
    and auth.uid() is not null
  group by q.kategori, q.sub_materi
  order by
    case q.kategori when 'TWK' then 1 when 'TIU' then 2 when 'TKP' then 3 else 4 end,
    q.sub_materi asc;
$$;

-- 2. Generator Sesi Tryout SKD Acak Proporsional (Max 30 TWK, 35 TIU, 45 TKP)
create or replace function public.create_tryout_skd_session(p_formasi text default 'UMUM')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_formasi text := upper(trim(coalesce(p_formasi, 'UMUM')));
  v_session_id uuid;
  v_count_twk int := 0;
  v_count_tiu int := 0;
  v_count_tkp int := 0;
  v_total_soal int := 0;
  v_base_durasi int;
  v_durasi int;
  v_judul text;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  if v_formasi not in (
    'UMUM', 'CUM_LAUDE', 'DIASPORA', 'DISABILITAS',
    'DISABILITAS_NETRA', 'PAPUA', 'DAERAH_TERTINGGAL'
  ) then
    v_formasi := 'UMUM';
  end if;

  insert into public.tryout_sessions (
    user_id,
    package_id,
    formasi,
    mode,
    judul_sesi,
    status,
    jumlah_soal,
    durasi_menit
  )
  values (
    v_uid,
    null,
    v_formasi,
    'TRYOUT_SKD',
    'Tryout SKD CPNS 2026 (Acak)',
    'berlangsung',
    0,
    100
  )
  returning id into v_session_id;

  -- Pengacakan berimbang (stratified random) per sub_materi di masing-masing subtes
  with twk as (
    select id, 1 as cat_order
    from public.questions
    where is_active = true
      and include_in_tryout = true
      and kategori = 'TWK'
    order by row_number() over (partition by sub_materi order by random()) asc, random() asc
    limit 30
  ),
  tiu as (
    select id, 2 as cat_order
    from public.questions
    where is_active = true
      and include_in_tryout = true
      and kategori = 'TIU'
    order by row_number() over (partition by sub_materi order by random()) asc, random() asc
    limit 35
  ),
  tkp as (
    select id, 3 as cat_order
    from public.questions
    where is_active = true
      and include_in_tryout = true
      and kategori = 'TKP'
    order by row_number() over (partition by sub_materi order by random()) asc, random() asc
    limit 45
  ),
  combined as (
    select id, cat_order, random() as inner_order from twk
    union all
    select id, cat_order, random() as inner_order from tiu
    union all
    select id, cat_order, random() as inner_order from tkp
  )
  insert into public.session_questions (session_id, question_id, nomor_urut)
  select
    v_session_id,
    id,
    row_number() over (order by cat_order asc, inner_order asc)::int
  from combined;

  select
    count(*) filter (where q.kategori = 'TWK')::int,
    count(*) filter (where q.kategori = 'TIU')::int,
    count(*) filter (where q.kategori = 'TKP')::int,
    count(*)::int
  into v_count_twk, v_count_tiu, v_count_tkp, v_total_soal
  from public.session_questions sq
  join public.questions q on q.id = sq.question_id
  where sq.session_id = v_session_id;

  if v_total_soal = 0 then
    raise exception 'Bank soal masih kosong. Tambahkan soal terlebih dahulu melalui Panel Admin.';
  end if;

  v_base_durasi := case when v_formasi = 'DISABILITAS_NETRA' then 130 else 100 end;
  if v_total_soal >= 110 then
    v_durasi := v_base_durasi;
    v_judul := 'Tryout SKD Penuh (110 Soal)';
  else
    v_durasi := greatest(5, round((v_total_soal::numeric / 110.0) * v_base_durasi)::int);
    v_judul := 'Tryout SKD Acak (' || v_total_soal || ' Soal)';
  end if;

  update public.tryout_sessions
  set jumlah_soal = v_total_soal,
      durasi_menit = v_durasi,
      judul_sesi = v_judul
  where id = v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'judul_sesi', v_judul,
    'jumlah_soal', v_total_soal,
    'durasi_menit', v_durasi,
    'count_twk', v_count_twk,
    'count_tiu', v_count_tiu,
    'count_tkp', v_count_tkp
  );
end;
$$;

-- 3. Generator Sesi Latihan per Kategori & Sub-Materi (Mode Pembahasan Instan)
create or replace function public.create_practice_session(
  p_kategori text,
  p_sub_materi text default null,
  p_limit integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_kategori text := upper(trim(coalesce(p_kategori, '')));
  v_sub_materi text := nullif(trim(coalesce(p_sub_materi, '')), '');
  v_limit int := case when p_limit is null or p_limit <= 0 then 10000 else p_limit end;
  v_session_id uuid;
  v_total_soal int := 0;
  v_judul text;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  if v_kategori not in ('TWK', 'TIU', 'TKP') then
    raise exception 'Kategori harus TWK, TIU, atau TKP.';
  end if;

  v_judul := 'Latihan ' || v_kategori || coalesce(' — ' || v_sub_materi, ' (Semua Materi)');

  insert into public.tryout_sessions (
    user_id,
    package_id,
    formasi,
    mode,
    judul_sesi,
    target_kategori,
    target_sub_materi,
    status,
    jumlah_soal,
    durasi_menit
  )
  values (
    v_uid,
    null,
    'UMUM',
    'LATIHAN_INSTAN',
    v_judul,
    v_kategori,
    v_sub_materi,
    'berlangsung',
    0,
    0
  )
  returning id into v_session_id;

  with picked as (
    select id
    from public.questions
    where is_active = true
      and kategori = v_kategori
      and (v_sub_materi is null or sub_materi = v_sub_materi)
    order by random()
    limit v_limit
  )
  insert into public.session_questions (session_id, question_id, nomor_urut)
  select v_session_id, id, row_number() over (order by random())::int
  from picked;

  select count(*)::int
  into v_total_soal
  from public.session_questions
  where session_id = v_session_id;

  if v_total_soal = 0 then
    raise exception 'Belum ada soal aktif untuk kategori/sub-materi ini.';
  end if;

  update public.tryout_sessions
  set jumlah_soal = v_total_soal
  where id = v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'judul_sesi', v_judul,
    'jumlah_soal', v_total_soal
  );
end;
$$;

-- 4. Ambil Daftar Soal Sesi TANPA Kunci Jawaban & Pembahasan
create or replace function public.get_session_questions_public(p_session_id uuid)
returns table (
  id uuid,
  nomor_urut integer,
  kategori text,
  sub_materi text,
  teks_soal text,
  gambar_url text,
  opsi jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  if not exists (
    select 1
    from public.tryout_sessions ts
    where ts.id = p_session_id
      and ts.user_id = v_uid
  ) then
    raise exception 'Sesi tidak ditemukan.';
  end if;

  return query
  select
    q.id,
    sq.nomor_urut,
    q.kategori,
    q.sub_materi,
    q.teks_soal,
    q.gambar_url,
    m.opsi_clean as opsi
  from public.session_questions sq
  join public.questions q on q.id = sq.question_id
  cross join lateral public._parse_question_meta(q.kategori, q.opsi, q.kunci_jawaban) m
  where sq.session_id = p_session_id
  order by sq.nomor_urut asc;
end;
$$;

-- 5. Cek Jawaban & Buka Pembahasan Instan (KHUSUS Mode LATIHAN_INSTAN)
create or replace function public.check_practice_answer(
  p_session_id uuid,
  p_question_id uuid,
  p_jawaban text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.tryout_sessions%rowtype;
  v_q public.questions%rowtype;
  v_meta record;
  v_ans text := upper(trim(coalesce(p_jawaban, '')));
  v_poin int := 0;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  if v_ans not in ('A', 'B', 'C', 'D', 'E') then
    raise exception 'Pilihan jawaban tidak valid.';
  end if;

  select *
  into v_session
  from public.tryout_sessions
  where id = p_session_id
    and user_id = v_uid;

  if not found then
    raise exception 'Sesi latihan tidak ditemukan.';
  end if;

  if v_session.mode <> 'LATIHAN_INSTAN' then
    raise exception 'Pembahasan instan hanya tersedia pada mode Latihan.';
  end if;

  if v_session.status <> 'berlangsung' then
    raise exception 'Sesi latihan ini sudah selesai.';
  end if;

  if not exists (
    select 1
    from public.session_questions sq
    where sq.session_id = p_session_id
      and sq.question_id = p_question_id
  ) then
    raise exception 'Soal tidak termasuk dalam sesi latihan ini.';
  end if;

  select * into v_q from public.questions where id = p_question_id;
  select * into v_meta from public._parse_question_meta(v_q.kategori, v_q.opsi, v_q.kunci_jawaban);

  v_poin := coalesce((v_meta.bobot_opsi->>v_ans)::int, 0);

  insert into public.user_answers (session_id, question_id, jawaban_dipilih, ragu_ragu, poin_diperoleh, updated_at)
  values (p_session_id, p_question_id, v_ans, false, v_poin, now())
  on conflict (session_id, question_id)
  do update set
    jawaban_dipilih = excluded.jawaban_dipilih,
    poin_diperoleh = excluded.poin_diperoleh,
    updated_at = now();

  return jsonb_build_object(
    'question_id', p_question_id,
    'jawaban_dipilih', v_ans,
    'poin_diperoleh', v_poin,
    'is_benar', (v_poin = 5),
    'kunci_jawaban', v_meta.kunci_terbaik,
    'bobot_opsi', v_meta.bobot_opsi,
    'pembahasan', coalesce(v_q.pembahasan, 'Pembahasan belum tersedia.')
  );
end;
$$;

-- 6. Selesaikan Sesi, Hitung Skor, Evaluasi PG & Tambah XP/Streak
create or replace function public.submit_tryout_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.tryout_sessions%rowtype;
  v_row record;
  v_meta record;
  v_ans_dipilih text;
  v_poin int;
  v_skor_twk int := 0;
  v_skor_tiu int := 0;
  v_skor_tkp int := 0;
  v_total int := 0;
  v_lulus_pg boolean := false;
  v_answered_count int := 0;
  v_final_count int := 0;
  v_xp int := 0;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  select *
  into v_session
  from public.tryout_sessions
  where id = p_session_id
    and user_id = v_uid
  for update;

  if not found then
    raise exception 'Sesi tidak ditemukan atau bukan milik Anda.';
  end if;

  if v_session.status = 'selesai' then
    return jsonb_build_object(
      'session_id', v_session.id,
      'mode', v_session.mode,
      'skor_twk', v_session.skor_twk,
      'skor_tiu', v_session.skor_tiu,
      'skor_tkp', v_session.skor_tkp,
      'total_skor', v_session.total_skor,
      'lulus_pg', v_session.lulus_pg,
      'jumlah_soal', v_session.jumlah_soal,
      'xp_earned', v_session.xp_earned
    );
  end if;

  -- Khusus Mode Latihan Instan: jika peserta menekan "Selesai" lebih awal,
  -- hapus soal yang belum sempat dibuka/dijawab agar akurasi statistik tetap adil.
  if v_session.mode = 'LATIHAN_INSTAN' then
    delete from public.session_questions sq
    where sq.session_id = p_session_id
      and not exists (
        select 1
        from public.user_answers ua
        where ua.session_id = p_session_id
          and ua.question_id = sq.question_id
          and ua.jawaban_dipilih is not null
      );
  end if;

  for v_row in
    select sq.question_id, q.kategori, q.opsi, q.kunci_jawaban
    from public.session_questions sq
    join public.questions q on q.id = sq.question_id
    where sq.session_id = p_session_id
    order by sq.nomor_urut asc
  loop
    v_final_count := v_final_count + 1;
    select * into v_meta
    from public._parse_question_meta(v_row.kategori, v_row.opsi, v_row.kunci_jawaban);

    select trim(upper(ua.jawaban_dipilih))
    into v_ans_dipilih
    from public.user_answers ua
    where ua.session_id = p_session_id
      and ua.question_id = v_row.question_id;

    if v_ans_dipilih is null or v_ans_dipilih = '' then
      v_poin := 0;
    else
      v_answered_count := v_answered_count + 1;
      v_poin := coalesce((v_meta.bobot_opsi->>v_ans_dipilih)::int, 0);
    end if;

    update public.user_answers ua
    set poin_diperoleh = v_poin
    where ua.session_id = p_session_id
      and ua.question_id = v_row.question_id;

    if v_row.kategori = 'TWK' then
      v_skor_twk := v_skor_twk + v_poin;
    elsif v_row.kategori = 'TIU' then
      v_skor_tiu := v_skor_tiu + v_poin;
    elsif v_row.kategori = 'TKP' then
      v_skor_tkp := v_skor_tkp + v_poin;
    end if;
  end loop;

  v_total := v_skor_twk + v_skor_tiu + v_skor_tkp;

  -- Passing Grade hanya dievaluasi pada mode TRYOUT_SKD
  if v_session.mode = 'TRYOUT_SKD' then
    if v_session.formasi = 'UMUM' then
      v_lulus_pg := (v_skor_twk >= 65 and v_skor_tiu >= 80 and v_skor_tkp >= 166);
    elsif v_session.formasi in ('CUM_LAUDE', 'DIASPORA') then
      v_lulus_pg := (v_total >= 311 and v_skor_tiu >= 85);
    elsif v_session.formasi in ('DISABILITAS', 'DISABILITAS_NETRA', 'PAPUA', 'DAERAH_TERTINGGAL') then
      v_lulus_pg := (v_total >= 286 and v_skor_tiu >= 60);
    else
      v_lulus_pg := (v_skor_twk >= 65 and v_skor_tiu >= 80 and v_skor_tkp >= 166);
    end if;
  else
    v_lulus_pg := false;
  end if;

  -- Hitung XP (1 poin = 1 XP, bonus +30 jika lulus PG atau sempurna di latihan >= 5 soal)
  if v_answered_count > 0 then
    v_xp := v_total;
    if v_session.mode = 'TRYOUT_SKD' and v_lulus_pg then
      v_xp := v_xp + 30;
    elsif v_session.mode = 'LATIHAN_INSTAN' and v_final_count >= 5 and v_total = (v_final_count * 5) then
      v_xp := v_xp + 20;
    end if;
    perform public._award_user_xp(v_uid, v_xp);
  end if;

  update public.tryout_sessions
  set status = 'selesai',
      waktu_selesai = now(),
      jumlah_soal = v_final_count,
      skor_twk = v_skor_twk,
      skor_tiu = v_skor_tiu,
      skor_tkp = v_skor_tkp,
      total_skor = v_total,
      lulus_pg = v_lulus_pg,
      xp_earned = v_xp
  where id = p_session_id;

  return jsonb_build_object(
    'session_id', p_session_id,
    'mode', v_session.mode,
    'skor_twk', v_skor_twk,
    'skor_tiu', v_skor_tiu,
    'skor_tkp', v_skor_tkp,
    'total_skor', v_total,
    'lulus_pg', v_lulus_pg,
    'jumlah_soal', v_final_count,
    'xp_earned', v_xp
  );
end;
$$;

-- 7. Pembahasan Lengkap Sesi Selesai (Berbasis session_questions)
create or replace function public.get_session_review(p_session_id uuid)
returns table (
  question_id uuid,
  nomor_urut int,
  kategori text,
  sub_materi text,
  teks_soal text,
  gambar_url text,
  opsi jsonb,
  jawaban_dipilih text,
  ragu_ragu boolean,
  poin_diperoleh int,
  kunci_jawaban text,
  bobot_opsi jsonb,
  pembahasan text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.tryout_sessions%rowtype;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  select *
  into v_session
  from public.tryout_sessions ts
  where ts.id = p_session_id
    and ts.user_id = v_uid;

  if not found then
    raise exception 'Sesi tidak ditemukan.';
  end if;

  if v_session.status <> 'selesai' then
    raise exception 'Pembahasan hanya dapat dibuka setelah sesi selesai.';
  end if;

  return query
  select
    q.id as question_id,
    sq.nomor_urut,
    q.kategori,
    q.sub_materi,
    q.teks_soal,
    q.gambar_url,
    m.opsi_clean as opsi,
    upper(ua.jawaban_dipilih) as jawaban_dipilih,
    coalesce(ua.ragu_ragu, false) as ragu_ragu,
    coalesce(ua.poin_diperoleh, 0) as poin_diperoleh,
    m.kunci_terbaik as kunci_jawaban,
    m.bobot_opsi,
    coalesce(q.pembahasan, 'Pembahasan belum tersedia.') as pembahasan
  from public.session_questions sq
  join public.questions q on q.id = sq.question_id
  cross join lateral public._parse_question_meta(q.kategori, q.opsi, q.kunci_jawaban) m
  left join public.user_answers ua
    on ua.session_id = p_session_id
   and ua.question_id = q.id
  where sq.session_id = p_session_id
  order by sq.nomor_urut asc;
end;
$$;

-- 8. Statistik Progres, Grafik 12 Sesi Terakhir & Rekomendasi Materi Lemah
create or replace function public.get_user_learning_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_xp int := 0;
  v_streak int := 0;
  v_last date;
  v_total_sesi int := 0;
  v_total_tryout int := 0;
  v_total_latihan int := 0;
  v_total_soal int := 0;
  v_total_poin int := 0;
  v_by_kategori jsonb := '[]'::jsonb;
  v_by_sub_materi jsonb := '[]'::jsonb;
  v_fokus jsonb := null;
  v_recent jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
  end if;

  select coalesce(xp, 0), coalesce(streak_days, 0), last_practice_date
  into v_xp, v_streak, v_last
  from public.profiles
  where id = v_uid;

  -- Jika terakhir latihan lebih dari kemarin, streak aktif kembali 0
  if v_last is null or v_last < (v_today - 1) then
    v_streak := 0;
  end if;

  select
    count(*)::int,
    count(*) filter (where mode = 'TRYOUT_SKD')::int,
    count(*) filter (where mode = 'LATIHAN_INSTAN')::int
  into v_total_sesi, v_total_tryout, v_total_latihan
  from public.tryout_sessions
  where user_id = v_uid
    and status = 'selesai'
    and jumlah_soal > 0;

  -- Akurasi total & per kategori
  with item_scores as (
    select
      q.kategori,
      q.sub_materi,
      coalesce(ua.poin_diperoleh, 0) as poin
    from public.tryout_sessions ts
    join public.session_questions sq on sq.session_id = ts.id
    join public.questions q on q.id = sq.question_id
    left join public.user_answers ua
      on ua.session_id = ts.id
     and ua.question_id = sq.question_id
    where ts.user_id = v_uid
      and ts.status = 'selesai'
  )
  select
    count(*)::int,
    coalesce(sum(poin), 0)::int
  into v_total_soal, v_total_poin
  from item_scores;

  with item_scores as (
    select
      q.kategori,
      coalesce(ua.poin_diperoleh, 0) as poin
    from public.tryout_sessions ts
    join public.session_questions sq on sq.session_id = ts.id
    join public.questions q on q.id = sq.question_id
    left join public.user_answers ua
      on ua.session_id = ts.id
     and ua.question_id = sq.question_id
    where ts.user_id = v_uid
      and ts.status = 'selesai'
  ),
  agg as (
    select
      kategori,
      count(*)::int as total_soal,
      coalesce(sum(poin), 0)::int as total_poin,
      (count(*) * 5)::int as max_poin,
      round((coalesce(sum(poin), 0)::numeric / nullif(count(*) * 5, 0)) * 100)::int as akurasi
    from item_scores
    group by kategori
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'kategori', kategori,
      'total_soal', total_soal,
      'total_poin', total_poin,
      'max_poin', max_poin,
      'akurasi', coalesce(akurasi, 0)
    )
    order by case kategori when 'TWK' then 1 when 'TIU' then 2 when 'TKP' then 3 else 4 end
  ), '[]'::jsonb)
  into v_by_kategori
  from agg;

  -- Akurasi per sub_materi + deteksi materi terlemah
  with item_scores as (
    select
      q.kategori,
      q.sub_materi,
      coalesce(ua.poin_diperoleh, 0) as poin
    from public.tryout_sessions ts
    join public.session_questions sq on sq.session_id = ts.id
    join public.questions q on q.id = sq.question_id
    left join public.user_answers ua
      on ua.session_id = ts.id
     and ua.question_id = sq.question_id
    where ts.user_id = v_uid
      and ts.status = 'selesai'
  ),
  agg as (
    select
      kategori,
      sub_materi,
      count(*)::int as total_soal,
      coalesce(sum(poin), 0)::int as total_poin,
      (count(*) * 5)::int as max_poin,
      round((coalesce(sum(poin), 0)::numeric / nullif(count(*) * 5, 0)) * 100)::int as akurasi
    from item_scores
    group by kategori, sub_materi
  )
  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'kategori', kategori,
        'sub_materi', sub_materi,
        'total_soal', total_soal,
        'total_poin', total_poin,
        'max_poin', max_poin,
        'akurasi', coalesce(akurasi, 0)
      )
      order by akurasi asc, total_soal desc
    ), '[]'::jsonb),
    (
      select jsonb_build_object(
        'kategori', a.kategori,
        'sub_materi', a.sub_materi,
        'total_soal', a.total_soal,
        'akurasi', coalesce(a.akurasi, 0)
      )
      from agg a
      order by (case when a.total_soal >= 3 then 0 else 1 end) asc, a.akurasi asc, a.total_soal desc
      limit 1
    )
  into v_by_sub_materi, v_fokus
  from agg;

  -- 12 Sesi Selesai Terakhir (urut kronologis untuk grafik batang)
  with last12 as (
    select
      id,
      mode,
      judul_sesi,
      total_skor,
      jumlah_soal,
      lulus_pg,
      waktu_selesai,
      round((total_skor::numeric / nullif(jumlah_soal * 5, 0)) * 100)::int as persen
    from public.tryout_sessions
    where user_id = v_uid
      and status = 'selesai'
      and jumlah_soal > 0
    order by waktu_selesai desc nulls last
    limit 12
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', id,
      'mode', mode,
      'judul_sesi', judul_sesi,
      'total_skor', total_skor,
      'jumlah_soal', jumlah_soal,
      'persen', coalesce(persen, 0),
      'lulus_pg', lulus_pg,
      'waktu_selesai', waktu_selesai
    )
    order by waktu_selesai asc nulls last
  ), '[]'::jsonb)
  into v_recent
  from last12;

  return jsonb_build_object(
    'xp', v_xp,
    'level', 1 + floor(v_xp / 200.0)::int,
    'streak_days', v_streak,
    'total_sesi', v_total_sesi,
    'total_tryout', v_total_tryout,
    'total_latihan', v_total_latihan,
    'total_soal_dikerjakan', v_total_soal,
    'akurasi_total', case when v_total_soal > 0 then round((v_total_poin::numeric / (v_total_soal * 5)) * 100)::int else 0 end,
    'by_kategori', v_by_kategori,
    'by_sub_materi', v_by_sub_materi,
    'fokus_berikutnya', v_fokus,
    'recent_sessions', v_recent
  );
end;
$$;

-- Hak eksekusi RPC untuk pengguna terautentikasi
grant execute on function public.get_bank_soal_catalog() to authenticated;
grant execute on function public.create_tryout_skd_session(text) to authenticated;
grant execute on function public.create_practice_session(text, text, integer) to authenticated;
grant execute on function public.get_session_questions_public(uuid) to authenticated;
grant execute on function public.check_practice_answer(uuid, uuid, text) to authenticated;
grant execute on function public.submit_tryout_session(uuid) to authenticated;
grant execute on function public.get_session_review(uuid) to authenticated;
grant execute on function public.get_user_learning_stats() to authenticated;