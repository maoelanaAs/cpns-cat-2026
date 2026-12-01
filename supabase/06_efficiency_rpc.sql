-- ============================================================================
-- 06_EFFICIENCY_RPC.SQL
-- Optimasi query: Ambil seluruh pembahasan soal yang sudah dijawab pada sesi
-- LATIHAN_INSTAN dalam 1x RPC read-only (menghindari N+1 RPC & write berulang).
-- ============================================================================

create or replace function public.get_practice_feedbacks(p_session_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.tryout_sessions%rowtype;
  v_result jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Tidak terautentikasi.';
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
    return '[]'::jsonb;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'question_id', ua.question_id,
        'jawaban_dipilih', upper(trim(ua.jawaban_dipilih)),
        'poin_diperoleh', coalesce(ua.poin_diperoleh, (meta.bobot_opsi->>upper(trim(ua.jawaban_dipilih)))::int, 0),
        'is_benar', (coalesce(ua.poin_diperoleh, (meta.bobot_opsi->>upper(trim(ua.jawaban_dipilih)))::int, 0) = 5),
        'kunci_jawaban', meta.kunci_terbaik,
        'bobot_opsi', meta.bobot_opsi,
        'pembahasan', coalesce(q.pembahasan, 'Pembahasan belum tersedia.')
      )
      order by sq.nomor_urut asc
    ),
    '[]'::jsonb
  )
  into v_result
  from public.user_answers ua
  join public.session_questions sq
    on sq.session_id = ua.session_id
   and sq.question_id = ua.question_id
  join public.questions q
    on q.id = ua.question_id
  cross join lateral public._parse_question_meta(q.kategori, q.opsi, q.kunci_jawaban) meta
  where ua.session_id = p_session_id
    and ua.jawaban_dipilih is not null
    and trim(ua.jawaban_dipilih) <> '';

  return v_result;
end;
$$;

grant execute on function public.get_practice_feedbacks(uuid) to authenticated;
