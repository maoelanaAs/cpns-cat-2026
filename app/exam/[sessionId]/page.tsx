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
    .select("id, package_id, formasi, waktu_mulai, status")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .single();

  if (sessionError || !session) {
    redirect("/dashboard");
  }

  // Jika sesi sudah selesai, arahkan ke halaman hasil (akan dibangun di Tahap 10)
  if (session.status === "selesai") {
    redirect(`/exam/${session.id}/result`);
  }

  // 2. Ambil paket, profil, soal publik (tanpa kunci), & jawaban tersimpan secara paralel
  const [
    { data: pkg },
    { data: profile },
    { data: questionsRaw, error: questionsError },
    { data: savedAnswersRaw },
  ] = await Promise.all([
    supabase
      .from("packages")
      .select("id, judul, durasi_menit")
      .eq("id", session.package_id)
      .single(),
    supabase
      .from("profiles")
      .select("nama_lengkap")
      .eq("id", user.id)
      .single(),
    supabase.rpc("get_package_questions_public", {
      p_package_id: session.package_id,
    }),
    supabase
      .from("user_answers")
      .select("question_id, jawaban_dipilih, ragu_ragu")
      .eq("session_id", session.id),
  ]);

  if (questionsError || !pkg) {
    redirect("/dashboard");
  }

  const questions = (questionsRaw ?? []) as CatPublicQuestion[];
  const initialAnswers: Record<string, SavedAnswerState> = {};

  for (const row of savedAnswersRaw ?? []) {
    initialAnswers[row.question_id] = {
      jawaban_dipilih: (row.jawaban_dipilih as OptionKey | null) ?? null,
      ragu_ragu: Boolean(row.ragu_ragu),
    };
  }

  const participantName =
    profile?.nama_lengkap ||
    (user.user_metadata?.nama_lengkap as string | undefined) ||
    user.email ||
    "Peserta";

  return (
    <CatWorkspace
      sessionId={session.id}
      packageTitle={pkg.judul}
      formasi={session.formasi}
      participantName={participantName}
      waktuMulaiIso={session.waktu_mulai}
      durasiMenit={pkg.durasi_menit}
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
          Menyiapkan ruang ujian CAT...
        </div>
      }
    >
      <ExamContent params={params} />
    </Suspense>
  );
}