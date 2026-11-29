-- 1. Pastikan kolom waktu_selesai tersedia di tryout_sessions
alter table public.tryout_sessions
  add column if not exists waktu_selesai timestamptz;

-- 2. Fungsi RPC untuk menyelesaikan sesi & menghitung skor SKD di server
create or replace function public.submit_tryout_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.tryout_sessions%rowtype;
  v_q record;
  v_qjson jsonb;
  v_q_id uuid;
  v_kategori text;
  v_kunci text;
  v_bobot_map jsonb;
  v_effective_bobot jsonb;
  v_elem jsonb;
  v_opt_key text;
  v_opt_poin int;
  v_ans_dipilih text;
  v_poin int;
  v_skor_twk int := 0;
  v_skor_tiu int := 0;
  v_skor_tkp int := 0;
  v_total int := 0;
  v_lulus_pg boolean := false;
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
    raise exception 'Sesi tryout tidak ditemukan atau bukan milik Anda.';
  end if;

  -- Jika sudah selesai sebelumnya, langsung kembalikan skor tersimpan (idempotent)
  if v_session.status = 'selesai' then
    return jsonb_build_object(
      'session_id', v_session.id,
      'skor_twk', v_session.skor_twk,
      'skor_tiu', v_session.skor_tiu,
      'skor_tkp', v_session.skor_tkp,
      'total_skor', v_session.total_skor,
      'lulus_pg', v_session.lulus_pg
    );
  end if;

  for v_q in
    select *
    from public.questions
    where package_id = v_session.package_id
    order by nomor_urut asc
  loop
    v_qjson := to_jsonb(v_q);
    v_q_id := (v_qjson->>'id')::uuid;
    v_kategori := upper(coalesce(v_qjson->>'kategori', ''));
    v_kunci := upper(coalesce(v_qjson->>'kunci_jawaban', v_qjson->>'jawaban_benar', ''));
    v_bobot_map := coalesce(
      v_qjson->'bobot_opsi',
      v_qjson->'bobot_tkp',
      v_qjson->'bobot_jawaban',
      v_qjson->'skor_opsi',
      '{}'::jsonb
    );
    v_effective_bobot := '{}'::jsonb;

    -- Bangun peta bobot A-E secara fleksibel (dari elemen opsi, kolom bobot, atau kunci_jawaban)
    if jsonb_typeof(v_qjson->'opsi') = 'array' then
      for v_elem in select value from jsonb_array_elements(v_qjson->'opsi')
      loop
        v_opt_key := upper(coalesce(v_elem->>'key', ''));
        if v_opt_key = '' then
          continue;
        end if;

        if (v_elem ? 'poin') and (v_elem->>'poin') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'poin')::int;
        elsif (v_elem ? 'bobot') and (v_elem->>'bobot') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'bobot')::int;
        elsif (v_elem ? 'score') and (v_elem->>'score') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'score')::int;
        elsif (v_elem ? 'nilai') and (v_elem->>'nilai') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'nilai')::int;
        elsif (v_bobot_map ? v_opt_key) and (v_bobot_map->>v_opt_key) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>v_opt_key)::int;
        elsif (v_bobot_map ? lower(v_opt_key)) and (v_bobot_map->>lower(v_opt_key)) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>lower(v_opt_key))::int;
        elsif v_kategori in ('TWK', 'TIU') and v_kunci <> '' then
          v_opt_poin := case when v_opt_key = v_kunci then 5 else 0 end;
        else
          v_opt_poin := 0;
        end if;

        v_effective_bobot := v_effective_bobot || jsonb_build_object(v_opt_key, v_opt_poin);
      end loop;
    elsif jsonb_typeof(v_qjson->'opsi') = 'object' then
      for v_opt_key in select upper(k) from jsonb_object_keys(v_qjson->'opsi') as k
      loop
        if (v_bobot_map ? v_opt_key) and (v_bobot_map->>v_opt_key) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>v_opt_key)::int;
        elsif (v_bobot_map ? lower(v_opt_key)) and (v_bobot_map->>lower(v_opt_key)) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>lower(v_opt_key))::int;
        elsif v_kategori in ('TWK', 'TIU') and v_kunci <> '' then
          v_opt_poin := case when v_opt_key = v_kunci then 5 else 0 end;
        else
          v_opt_poin := 0;
        end if;

        v_effective_bobot := v_effective_bobot || jsonb_build_object(v_opt_key, v_opt_poin);
      end loop;
    end if;

    -- Ambil jawaban peserta untuk soal ini
    select upper(ua.jawaban_dipilih)
    into v_ans_dipilih
    from public.user_answers ua
    where ua.session_id = p_session_id
      and ua.question_id = v_q_id;

    if v_ans_dipilih is null or v_ans_dipilih = '' then
      v_poin := 0;
    else
      v_poin := coalesce((v_effective_bobot->>v_ans_dipilih)::int, 0);
    end if;

    -- Simpan poin_diperoleh ke baris jawaban peserta (jika ada)
    update public.user_answers ua
    set poin_diperoleh = v_poin
    where ua.session_id = p_session_id
      and ua.question_id = v_q_id;

    if v_kategori = 'TWK' then
      v_skor_twk := v_skor_twk + v_poin;
    elsif v_kategori = 'TIU' then
      v_skor_tiu := v_skor_tiu + v_poin;
    elsif v_kategori = 'TKP' then
      v_skor_tkp := v_skor_tkp + v_poin;
    end if;
  end loop;

  v_total := v_skor_twk + v_skor_tiu + v_skor_tkp;

  -- Evaluasi Passing Grade resmi SKD CPNS sesuai kategori formasi
  if v_session.formasi = 'UMUM' then
    v_lulus_pg := (v_skor_twk >= 65 and v_skor_tiu >= 80 and v_skor_tkp >= 166);
  elsif v_session.formasi in ('CUM_LAUDE', 'DIASPORA') then
    v_lulus_pg := (v_total >= 311 and v_skor_tiu >= 85);
  elsif v_session.formasi in ('DISABILITAS', 'DISABILITAS_NETRA', 'PAPUA', 'DAERAH_TERTINGGAL') then
    v_lulus_pg := (v_total >= 286 and v_skor_tiu >= 60);
  else
    v_lulus_pg := (v_skor_twk >= 65 and v_skor_tiu >= 80 and v_skor_tkp >= 166);
  end if;

  update public.tryout_sessions
  set status = 'selesai',
      waktu_selesai = now(),
      skor_twk = v_skor_twk,
      skor_tiu = v_skor_tiu,
      skor_tkp = v_skor_tkp,
      total_skor = v_total,
      lulus_pg = v_lulus_pg
  where id = p_session_id;

  return jsonb_build_object(
    'session_id', p_session_id,
    'skor_twk', v_skor_twk,
    'skor_tiu', v_skor_tiu,
    'skor_tkp', v_skor_tkp,
    'total_skor', v_total,
    'lulus_pg', v_lulus_pg
  );
end;
$$;

-- 3. Fungsi RPC untuk membuka kunci jawaban & pembahasan (HANYA untuk sesi yang sudah selesai)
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
  v_q record;
  v_qjson jsonb;
  v_q_id uuid;
  v_kategori text;
  v_kunci text;
  v_bobot_map jsonb;
  v_effective_bobot jsonb;
  v_opsi_clean jsonb;
  v_elem jsonb;
  v_opt_key text;
  v_opt_text text;
  v_opt_poin int;
  v_best_key text;
  v_best_poin int;
  v_ans_row record;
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
    raise exception 'Sesi tryout tidak ditemukan.';
  end if;

  if v_session.status <> 'selesai' then
    raise exception 'Pembahasan hanya dapat dibuka setelah ujian selesai.';
  end if;

  for v_q in
    select *
    from public.questions q
    where q.package_id = v_session.package_id
    order by q.nomor_urut asc
  loop
    v_qjson := to_jsonb(v_q);
    v_q_id := (v_qjson->>'id')::uuid;
    v_kategori := upper(coalesce(v_qjson->>'kategori', ''));
    v_kunci := upper(coalesce(v_qjson->>'kunci_jawaban', v_qjson->>'jawaban_benar', ''));
    v_bobot_map := coalesce(
      v_qjson->'bobot_opsi',
      v_qjson->'bobot_tkp',
      v_qjson->'bobot_jawaban',
      v_qjson->'skor_opsi',
      '{}'::jsonb
    );
    v_effective_bobot := '{}'::jsonb;
    v_opsi_clean := '[]'::jsonb;
    v_best_key := v_kunci;
    v_best_poin := -1;

    if jsonb_typeof(v_qjson->'opsi') = 'array' then
      for v_elem in select value from jsonb_array_elements(v_qjson->'opsi')
      loop
        v_opt_key := upper(coalesce(v_elem->>'key', ''));
        v_opt_text := coalesce(v_elem->>'text', v_elem->>'teks', '');
        if v_opt_key = '' then
          continue;
        end if;

        if (v_elem ? 'poin') and (v_elem->>'poin') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'poin')::int;
        elsif (v_elem ? 'bobot') and (v_elem->>'bobot') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'bobot')::int;
        elsif (v_elem ? 'score') and (v_elem->>'score') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'score')::int;
        elsif (v_elem ? 'nilai') and (v_elem->>'nilai') ~ '^-?[0-9]+$' then
          v_opt_poin := (v_elem->>'nilai')::int;
        elsif (v_bobot_map ? v_opt_key) and (v_bobot_map->>v_opt_key) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>v_opt_key)::int;
        elsif (v_bobot_map ? lower(v_opt_key)) and (v_bobot_map->>lower(v_opt_key)) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>lower(v_opt_key))::int;
        elsif v_kategori in ('TWK', 'TIU') and v_kunci <> '' then
          v_opt_poin := case when v_opt_key = v_kunci then 5 else 0 end;
        else
          v_opt_poin := 0;
        end if;

        v_opsi_clean := v_opsi_clean || jsonb_build_array(
          jsonb_build_object('key', v_opt_key, 'text', v_opt_text)
        );
        v_effective_bobot := v_effective_bobot || jsonb_build_object(v_opt_key, v_opt_poin);

        if v_opt_poin > v_best_poin then
          v_best_poin := v_opt_poin;
          v_best_key := v_opt_key;
        end if;
      end loop;
    elsif jsonb_typeof(v_qjson->'opsi') = 'object' then
      for v_opt_key in select k from jsonb_object_keys(v_qjson->'opsi') as k order by k asc
      loop
        v_opt_text := coalesce(v_qjson->'opsi'->>v_opt_key, '');
        v_opt_key := upper(v_opt_key);

        if (v_bobot_map ? v_opt_key) and (v_bobot_map->>v_opt_key) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>v_opt_key)::int;
        elsif (v_bobot_map ? lower(v_opt_key)) and (v_bobot_map->>lower(v_opt_key)) ~ '^-?[0-9]+$' then
          v_opt_poin := (v_bobot_map->>lower(v_opt_key))::int;
        elsif v_kategori in ('TWK', 'TIU') and v_kunci <> '' then
          v_opt_poin := case when v_opt_key = v_kunci then 5 else 0 end;
        else
          v_opt_poin := 0;
        end if;

        v_opsi_clean := v_opsi_clean || jsonb_build_array(
          jsonb_build_object('key', v_opt_key, 'text', v_opt_text)
        );
        v_effective_bobot := v_effective_bobot || jsonb_build_object(v_opt_key, v_opt_poin);

        if v_opt_poin > v_best_poin then
          v_best_poin := v_opt_poin;
          v_best_key := v_opt_key;
        end if;
      end loop;
    end if;

    select ua.jawaban_dipilih, ua.ragu_ragu, ua.poin_diperoleh
    into v_ans_row
    from public.user_answers ua
    where ua.session_id = p_session_id
      and ua.question_id = v_q_id;

    question_id := v_q_id;
    nomor_urut := (v_qjson->>'nomor_urut')::int;
    kategori := v_kategori;
    sub_materi := coalesce(v_qjson->>'sub_materi', '');
    teks_soal := coalesce(v_qjson->>'teks_soal', '');
    gambar_url := v_qjson->>'gambar_url';
    opsi := v_opsi_clean;
    jawaban_dipilih := upper(v_ans_row.jawaban_dipilih);
    ragu_ragu := coalesce(v_ans_row.ragu_ragu, false);
    poin_diperoleh := coalesce(v_ans_row.poin_diperoleh, 0);
    kunci_jawaban := coalesce(nullif(v_kunci, ''), v_best_key);
    bobot_opsi := v_effective_bobot;
    pembahasan := coalesce(v_qjson->>'pembahasan', 'Pembahasan belum tersedia.');

    return next;
  end loop;
end;
$$;

grant execute on function public.submit_tryout_session(uuid) to authenticated;
grant execute on function public.get_session_review(uuid) to authenticated;