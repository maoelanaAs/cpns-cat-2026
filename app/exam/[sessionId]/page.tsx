import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  CatWorkspace,
  type CatPublicQuestion,
  type OptionKey,
  type SavedAnswerState,
} from "@/components/exam/cat-workspace";
import {
  PracticeWorkspace,
  type PracticeFeedback,
} from "@/components/exam/practice-workspace";

async function ExamContent({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  await connection();
  const { sessionId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 1. Ambil data sesi ujian milik user ini
  const { data: session, error: sessionError } = await supabase
    .from("tryout_sessions")
    .select("id, mode, judul_sesi, formasi, durasi_menit, waktu_mulai, status")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .single();

  if (sessionError || !session) {
    redirect("/dashboard");
  }

  if (session.status === "selesai") {
    redirect(`/exam/${session.id}/result`);
  }

  // 2. Ambil profil, daftar soal sesi (tanpa kunci), & jawaban tersimpan secara paralel
  const [
    { data: profile },
    { data: questionsRaw, error: questionsError },
    { data: savedAnswersRaw },
  ] = await Promise.all([
    supabase.from("profiles").select("nama_lengkap").eq("id", user.id).single(),
    supabase.rpc("get_session_questions_public", {
      p_session_id: session.id,
    }),
    supabase
      .from("user_answers")
      .select("question_id, jawaban_dipilih, ragu_ragu")
      .eq("session_id", session.id),
  ]);

  if (questionsError) {
    redirect("/dashboard");
  }

  const questions = (questionsRaw ?? []) as CatPublicQuestion[];
  const participantName =
    profile?.nama_lengkap ||
    (user.user_metadata?.nama_lengkap as string | undefined) ||
    user.email ||
    "Peserta";

  // MODE 1: LATIHAN PEMBAHASAN INSTAN
  if (session.mode === "LATIHAN_INSTAN") {
    const answeredRows = (savedAnswersRaw ?? []).filter(
      (r) => typeof r.jawaban_dipilih === "string" && r.jawaban_dipilih.trim(),
    );

    const initialFeedbacks: Record<string, PracticeFeedback> = {};

    if (answeredRows.length > 0) {
      // Ambil seluruh pembahasan dalam 1x RPC read-only (hemat request & bebas write)
      const { data: batchFeedbacks, error: batchError } = await supabase.rpc(
        "get_practice_feedbacks",
        { p_session_id: session.id },
      );

      if (!batchError && Array.isArray(batchFeedbacks)) {
        for (const item of batchFeedbacks as PracticeFeedback[]) {
          if (item?.question_id) {
            initialFeedbacks[item.question_id] = item;
          }
        }
      } else if (batchError?.code === "PGRST202") {
        // Fallback sementara jika 06_efficiency_rpc.sql belum dijalankan di Supabase
        const feedbackPairs = await Promise.all(
          answeredRows.map(async (row) => {
            const { data } = await supabase.rpc("check_practice_answer", {
              p_session_id: session.id,
              p_question_id: row.question_id,
              p_jawaban: row.jawaban_dipilih,
            });
            return data
              ? ([row.question_id, data as PracticeFeedback] as const)
              : null;
          }),
        );

        for (const pair of feedbackPairs) {
          if (pair) {
            initialFeedbacks[pair[0]] = pair[1];
          }
        }
      }
    }

    return (
      <PracticeWorkspace
        sessionId={session.id}
        sessionTitle={session.judul_sesi}
        participantName={participantName}
        questions={questions}
        initialFeedbacks={initialFeedbacks}
          />
    );
  }

  // MODE 2: TRYOUT SKD CAT (DENGAN TIMER)
  const initialAnswers: Record<string, SavedAnswerState> = {};
  for (const row of savedAnswersRaw ?? []) {
    initialAnswers[row.question_id] = {
      jawaban_dipilih: (row.jawaban_dipilih as OptionKey | null) ?? null,
      ragu_ragu: Boolean(row.ragu_ragu),
    };
  }

  return (
    <CatWorkspace
      sessionId={session.id}
      sessionTitle={session.judul_sesi}
      formasi={session.formasi}
      participantName={participantName}
      waktuMulaiIso={session.waktu_mulai}
      durasiMenit={session.durasi_menit || 100}
      questions={questions}
      initialAnswers={initialAnswers}
    />
  );
}

export default function ExamSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Menyiapkan ruang ujian...
        </div>
      }
    >
      <ExamContent params={params} />
    </Suspense>
  );
}
