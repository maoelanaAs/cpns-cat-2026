"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { finishTryoutAction } from "@/app/exam/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export type OptionKey = "A" | "B" | "C" | "D" | "E";

export interface CatQuestionOption {
  key: OptionKey;
  text: string;
}

export interface CatPublicQuestion {
  id: string;
  nomor_urut: number;
  kategori: "TWK" | "TIU" | "TKP";
  sub_materi: string;
  teks_soal: string;
  gambar_url: string | null;
  opsi: CatQuestionOption[];
}

export interface SavedAnswerState {
  jawaban_dipilih: OptionKey | null;
  ragu_ragu: boolean;
}

interface CatWorkspaceProps {
  sessionId: string;
  sessionTitle: string;
  formasi: string;
  participantName: string;
  waktuMulaiIso: string;
  durasiMenit: number;
  questions: CatPublicQuestion[];
  initialAnswers: Record<string, SavedAnswerState>;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function CatWorkspace({
  sessionId,
  sessionTitle,
  formasi,
  participantName,
  waktuMulaiIso,
  durasiMenit,
  questions,
  initialAnswers,
}: CatWorkspaceProps) {
  const supabase = useMemo(() => createClient(), []);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] =
    useState<Record<string, SavedAnswerState>>(initialAnswers);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, startSubmitTransition] = useTransition();
  const autoSubmittedRef = useRef(false);

  const deadlineMs = useMemo(() => {
    return new Date(waktuMulaiIso).getTime() + durasiMenit * 60 * 1000;
  }, [waktuMulaiIso, durasiMenit]);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000)),
  );

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(diff);
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadlineMs]);

  const isTimeUp = remainingSeconds <= 0;
  const isWarningTime = remainingSeconds > 0 && remainingSeconds <= 300;
  const currentQuestion = questions[currentIndex];

  // Auto-submit otomatis ketika waktu menyentuh 00:00
  useEffect(() => {
    if (isTimeUp && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      setShowFinishModal(true);
      setSubmitError(null);
      startSubmitTransition(async () => {
        const result = await finishTryoutAction(sessionId);
        if (result?.error) {
          setSubmitError(result.error);
        }
      });
    }
  }, [isTimeUp, sessionId]);

  const stats = useMemo(() => {
    let terjawab = 0;
    let ragu = 0;

    for (const q of questions) {
      const ans = answers[q.id];
      if (ans?.ragu_ragu) {
        ragu += 1;
      } else if (ans?.jawaban_dipilih) {
        terjawab += 1;
      }
    }

    const belumDijawab = questions.length - terjawab - ragu;
    return { terjawab, ragu, belumDijawab };
  }, [questions, answers]);

  async function persistAnswer(
    questionId: string,
    nextState: SavedAnswerState,
  ) {
    if (isTimeUp || isSubmitting) return;

    const prevState = answers[questionId];
    if (
      prevState &&
      prevState.jawaban_dipilih === nextState.jawaban_dipilih &&
      prevState.ragu_ragu === nextState.ragu_ragu
    ) {
      return;
    }

    setAnswers((prev) => ({
      ...prev,
      [questionId]: nextState,
    }));
    setSaveStatus("saving");
    setSaveError(null);

    const { error } = await supabase.from("user_answers").upsert(
      {
        session_id: sessionId,
        question_id: questionId,
        jawaban_dipilih: nextState.jawaban_dipilih,
        ragu_ragu: nextState.ragu_ragu,
        poin_diperoleh: 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "session_id,question_id" },
    );

    if (error) {
      setSaveStatus("error");
      setSaveError(error.message);
    } else {
      setSaveStatus("saved");
    }
  }

  function handleConfirmFinish() {
    setSubmitError(null);
    startSubmitTransition(async () => {
      const result = await finishTryoutAction(sessionId);
      if (result?.error) {
        setSubmitError(result.error);
      }
    });
  }

  if (!currentQuestion) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Soal Tidak Ditemukan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Sesi ini belum memiliki soal atau sudah tidak valid.
            </p>
            <Link href="/dashboard">
              <Button>Kembali ke Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const currentAnswer: SavedAnswerState = answers[currentQuestion.id] ?? {
    jawaban_dipilih: null,
    ragu_ragu: false,
  };

  function handleSelectOption(key: OptionKey) {
    void persistAnswer(currentQuestion.id, {
      jawaban_dipilih: key,
      ragu_ragu: currentAnswer.ragu_ragu,
    });
  }

  function handleToggleRagu() {
    void persistAnswer(currentQuestion.id, {
      jawaban_dipilih: currentAnswer.jawaban_dipilih,
      ragu_ragu: !currentAnswer.ragu_ragu,
    });
  }

  function handleClearOption() {
    void persistAnswer(currentQuestion.id, {
      jawaban_dipilih: null,
      ragu_ragu: false,
    });
  }

  return (
    <div className="min-h-screen bg-muted/30">
      {/* HEADER CAT STICKY */}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                CAT CPNS 2026
              </span>
              <Badge variant="outline" className="text-[11px]">
                {formasi}
              </Badge>
            </div>
            <h1 className="truncate text-sm font-bold sm:text-base">
              {sessionTitle}
            </h1>
            <p className="text-xs text-muted-foreground">
              Peserta: {participantName}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-xs sm:block">
              {saveStatus === "saving" && (
                <span className="text-muted-foreground">Menyimpan...</span>
              )}
              {saveStatus === "saved" && (
                <span className="text-emerald-600 dark:text-emerald-400">
                  Tersimpan otomatis
                </span>
              )}
              {saveStatus === "error" && (
                <span className="text-destructive">Gagal menyimpan</span>
              )}
            </div>

            <div
              className={`rounded-md border px-3 py-1.5 font-mono text-base font-bold tabular-nums sm:text-lg ${
                isTimeUp
                  ? "border-destructive bg-destructive text-destructive-foreground"
                  : isWarningTime
                    ? "animate-pulse border-destructive/50 bg-destructive/10 text-destructive"
                    : "border-border bg-muted text-foreground"
              }`}
            >
              {isTimeUp ? "WAKTU HABIS" : formatCountdown(remainingSeconds)}
            </div>

            <Button
              variant="destructive"
              size="sm"
              disabled={isSubmitting}
              onClick={() => setShowFinishModal(true)}
            >
              Selesai Ujian
            </Button>
          </div>
        </div>
      </header>

      {/* BODY: 2 KOLOM */}
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          {saveError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              Gagal menyimpan jawaban ke server: {saveError}
            </div>
          )}

          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge className="text-xs">
                    Soal No. {currentQuestion.nomor_urut} / {questions.length}
                  </Badge>
                  <Badge variant="secondary">{currentQuestion.kategori}</Badge>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {currentQuestion.sub_materi}
                </span>
              </div>
            </CardHeader>

            <CardContent className="space-y-6 pt-6">
              <div className="whitespace-pre-line text-base leading-relaxed text-foreground">
                {currentQuestion.teks_soal}
              </div>

              {currentQuestion.gambar_url && (
                <div className="overflow-hidden rounded-md border bg-background p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.gambar_url}
                    alt={`Gambar soal nomor ${currentQuestion.nomor_urut}`}
                    className="mx-auto max-h-72 object-contain"
                  />
                </div>
              )}

              <div className="space-y-2.5">
                {currentQuestion.opsi.map((option) => {
                  const isSelected =
                    currentAnswer.jawaban_dipilih === option.key;

                  return (
                    <button
                      key={option.key}
                      type="button"
                      disabled={isTimeUp || isSubmitting}
                      onClick={() => handleSelectOption(option.key)}
                      className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        isSelected
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border bg-background hover:bg-muted/60"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "border border-border bg-muted text-foreground"
                        }`}
                      >
                        {option.key}
                      </span>
                      <span className="pt-0.5 text-sm leading-relaxed">
                        {option.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentIndex === 0}
                    onClick={() =>
                      setCurrentIndex((prev) => Math.max(0, prev - 1))
                    }
                  >
                    ← Sebelumnya
                  </Button>

                  <Button
                    type="button"
                    disabled={isTimeUp || isSubmitting}
                    variant={currentAnswer.ragu_ragu ? "default" : "outline"}
                    className={
                      currentAnswer.ragu_ragu
                        ? "bg-amber-500 text-white hover:bg-amber-600"
                        : "border-amber-500/60 text-amber-700 hover:bg-amber-500/10 dark:text-amber-400"
                    }
                    onClick={handleToggleRagu}
                  >
                    {currentAnswer.ragu_ragu
                      ? "✓ Ragu-ragu"
                      : "Tandai Ragu-ragu"}
                  </Button>

                  {currentAnswer.jawaban_dipilih && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isTimeUp || isSubmitting}
                      onClick={handleClearOption}
                    >
                      Hapus Pilihan
                    </Button>
                  )}
                </div>

                {currentIndex >= questions.length - 1 ? (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isSubmitting}
                    onClick={() => setShowFinishModal(true)}
                  >
                    Selesai &amp; Hitung Skor
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((prev) =>
                        Math.min(questions.length - 1, prev + 1),
                      )
                    }
                  >
                    Simpan &amp; Lanjutkan →
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* PANEL KANAN: NAVIGASI SOAL */}
        <aside className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Navigasi Nomor Soal</CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-emerald-500/10 p-2 text-emerald-700 dark:text-emerald-400">
                  <p className="text-lg font-bold">{stats.terjawab}</p>
                  <p>Dijawab</p>
                </div>
                <div className="rounded-md bg-amber-500/10 p-2 text-amber-700 dark:text-amber-400">
                  <p className="text-lg font-bold">{stats.ragu}</p>
                  <p>Ragu-ragu</p>
                </div>
                <div className="rounded-md bg-muted p-2 text-muted-foreground">
                  <p className="text-lg font-bold">{stats.belumDijawab}</p>
                  <p>Kosong</p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const ans = answers[q.id];
                  const isActive = idx === currentIndex;
                  const isRagu = Boolean(ans?.ragu_ragu);
                  const isAnswered = Boolean(ans?.jawaban_dipilih);

                  let colorClass =
                    "border-border bg-background text-foreground hover:bg-muted";
                  if (isRagu) {
                    colorClass =
                      "border-amber-500 bg-amber-500 text-white hover:bg-amber-600";
                  } else if (isAnswered) {
                    colorClass =
                      "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700";
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`relative flex h-10 flex-col items-center justify-center rounded-md border text-xs font-semibold transition-all ${colorClass} ${
                        isActive
                          ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                          : ""
                      }`}
                    >
                      <span>{q.nomor_urut}</span>
                      {ans?.jawaban_dipilih && (
                        <span className="text-[10px] leading-none opacity-90">
                          {ans.jawaban_dipilih}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-emerald-600" />
                  <span>Sudah dijawab</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-amber-500" />
                  <span>Ditandai ragu-ragu</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm border border-border bg-background" />
                  <span>Belum dijawab</span>
                </div>
              </div>

              <div className="border-t pt-3">
                <Link href="/dashboard" className="block">
                  <Button variant="outline" size="sm" className="w-full">
                    Kembali ke Dashboard
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </aside>
      </main>

      {/* MODAL KONFIRMASI SELESAI UJIAN */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md shadow-lg">
            <CardHeader>
              <CardTitle>
                {isTimeUp ? "Waktu Ujian Habis" : "Konfirmasi Selesai Ujian"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {isTimeUp
                  ? "Waktu pengerjaan telah selesai. Sistem sedang menghitung skor Anda secara otomatis."
                  : "Setelah dikumpulkan, jawaban tidak dapat diubah lagi dan skor SKD akan langsung dihitung oleh server."}
              </p>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-emerald-500/10 p-2 text-emerald-700 dark:text-emerald-400">
                  <p className="text-lg font-bold">{stats.terjawab}</p>
                  <p>Dijawab</p>
                </div>
                <div className="rounded-md bg-amber-500/10 p-2 text-amber-700 dark:text-amber-400">
                  <p className="text-lg font-bold">{stats.ragu}</p>
                  <p>Ragu-ragu</p>
                </div>
                <div className="rounded-md bg-muted p-2 text-muted-foreground">
                  <p className="text-lg font-bold">{stats.belumDijawab}</p>
                  <p>Kosong</p>
                </div>
              </div>

              {stats.belumDijawab + stats.ragu > 0 && !isTimeUp && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Masih ada <strong>{stats.belumDijawab} soal kosong</strong>{" "}
                  dan <strong>{stats.ragu} soal ragu-ragu</strong>. Yakin ingin
                  mengumpulkan sekarang?
                </div>
              )}

              {submitError && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  Gagal memproses nilai: {submitError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                {!isTimeUp && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => setShowFinishModal(false)}
                  >
                    Kembali ke Soal
                  </Button>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isSubmitting}
                  onClick={handleConfirmFinish}
                >
                  {isSubmitting
                    ? "Menghitung Skor..."
                    : "Ya, Selesai & Lihat Hasil"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
