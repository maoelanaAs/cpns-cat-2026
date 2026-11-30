"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { finishTryoutAction } from "@/app/exam/actions";
import type {
  CatPublicQuestion,
  OptionKey,
} from "@/components/exam/cat-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface PracticeFeedback {
  question_id: string;
  jawaban_dipilih: OptionKey;
  poin_diperoleh: number;
  is_benar: boolean;
  kunci_jawaban: string;
  bobot_opsi: Record<string, number>;
  pembahasan: string;
}

interface PracticeWorkspaceProps {
  sessionId: string;
  sessionTitle: string;
  participantName: string;
  questions: CatPublicQuestion[];
  initialFeedbacks: Record<string, PracticeFeedback>;
}

export function PracticeWorkspace({
  sessionId,
  sessionTitle,
  participantName,
  questions,
  initialFeedbacks,
}: PracticeWorkspaceProps) {
  const supabase = useMemo(() => createClient(), []);
  const [currentIndex, setCurrentIndex] = useState(() => {
    // Mulai dari soal pertama yang belum dijawab (jika ada)
    const firstUnanswered = questions.findIndex((q) => !initialFeedbacks[q.id]);
    return firstUnanswered >= 0 ? firstUnanswered : 0;
  });
  const [feedbacks, setFeedbacks] =
    useState<Record<string, PracticeFeedback>>(initialFeedbacks);
  const [checkingKey, setCheckingKey] = useState<OptionKey | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, startSubmitTransition] = useTransition();

  const currentQuestion = questions[currentIndex];

  const stats = useMemo(() => {
    let terjawab = 0;
    let poinMaks = 0;
    let totalPoin = 0;

    for (const q of questions) {
      const fb = feedbacks[q.id];
      if (fb) {
        terjawab += 1;
        totalPoin += fb.poin_diperoleh;
        if (fb.poin_diperoleh === 5) {
          poinMaks += 1;
        }
      }
    }

    return {
      terjawab,
      belum: questions.length - terjawab,
      poinMaks,
      totalPoin,
      maxPoinSementara: terjawab * 5,
    };
  }, [questions, feedbacks]);

  async function handleSelectAnswer(key: OptionKey) {
    if (!currentQuestion || checkingKey || isSubmitting) return;
    // Jika soal ini sudah pernah dijawab dan dinilai, kunci agar konsisten
    if (feedbacks[currentQuestion.id]) return;

    setCheckingKey(key);
    setCheckError(null);

    const { data, error } = await supabase.rpc("check_practice_answer", {
      p_session_id: sessionId,
      p_question_id: currentQuestion.id,
      p_jawaban: key,
    });

    setCheckingKey(null);

    if (error || !data) {
      setCheckError(error?.message || "Gagal memeriksa jawaban ke server.");
      return;
    }

    const parsed = data as PracticeFeedback;
    setFeedbacks((prev) => ({
      ...prev,
      [currentQuestion.id]: parsed,
    }));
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
              Sesi latihan ini tidak memiliki soal.
            </p>
            <Link href="/dashboard">
              <Button>Kembali ke Dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  const currentFeedback = feedbacks[currentQuestion.id] ?? null;
  const isTkp = currentQuestion.kategori === "TKP";
  const allAnswered = stats.belum === 0;

  return (
    <div className="min-h-screen bg-muted/30">
      {/* HEADER LATIHAN STICKY */}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-sky-600 text-[11px] text-white hover:bg-sky-700">
                Latihan Instan
              </Badge>
              <span className="text-xs text-muted-foreground">
                Tanpa Timer • Pembahasan Langsung
              </span>
            </div>
            <h1 className="truncate text-sm font-bold sm:text-base">
              {sessionTitle}
            </h1>
            <p className="text-xs text-muted-foreground">
              Peserta: {participantName}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-md border bg-muted/50 px-3 py-1.5 text-right text-xs">
              <p className="text-muted-foreground">Skor Sementara</p>
              <p className="font-mono text-sm font-bold tabular-nums">
                {stats.totalPoin} / {questions.length * 5}
              </p>
            </div>

            <Button
              size="sm"
              variant={allAnswered ? "default" : "outline"}
              disabled={isSubmitting}
              onClick={() => setShowFinishModal(true)}
            >
              {allAnswered ? "Selesai & Klaim XP" : "Akhiri Latihan"}
            </Button>
          </div>
        </div>
      </header>

      {/* BODY: 2 KOLOM */}
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          {checkError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {checkError}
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

              {/* DAFTAR OPSI A-E */}
              <div className="space-y-2.5">
                {currentQuestion.opsi.map((option) => {
                  const isCheckingThis = checkingKey === option.key;
                  const isAnswered = Boolean(currentFeedback);
                  const isSelected =
                    currentFeedback?.jawaban_dipilih === option.key;
                  const isBestKey =
                    currentFeedback?.kunci_jawaban === option.key;
                  const optionPoint =
                    currentFeedback?.bobot_opsi?.[option.key] ?? null;

                  let containerClass =
                    "border-border bg-background hover:bg-muted/60";
                  let badgeClass =
                    "border border-border bg-muted text-foreground";

                  if (isAnswered) {
                    if (isBestKey) {
                      containerClass =
                        "border-emerald-600 bg-emerald-500/10 ring-1 ring-emerald-600/40";
                      badgeClass = "bg-emerald-600 text-white";
                    } else if (isSelected) {
                      if (isTkp && (optionPoint ?? 0) >= 3) {
                        containerClass =
                          "border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40";
                        badgeClass = "bg-amber-500 text-white";
                      } else {
                        containerClass =
                          "border-rose-600 bg-rose-500/10 ring-1 ring-rose-600/40";
                        badgeClass = "bg-rose-600 text-white";
                      }
                    } else {
                      containerClass = "border-border bg-background opacity-75";
                    }
                  } else if (isCheckingThis) {
                    containerClass = "border-primary bg-primary/10";
                    badgeClass = "bg-primary text-primary-foreground";
                  }

                  return (
                    <button
                      key={option.key}
                      type="button"
                      disabled={isAnswered || Boolean(checkingKey)}
                      onClick={() => void handleSelectAnswer(option.key)}
                      className={`flex w-full items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors disabled:cursor-default ${containerClass}`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${badgeClass}`}
                        >
                          {option.key}
                        </span>
                        <span className="pt-0.5 text-sm leading-relaxed">
                          {option.text}
                        </span>
                      </div>

                      {isAnswered && (
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 pt-0.5">
                          {isSelected && (
                            <Badge variant="outline" className="text-[11px]">
                              Pilihan Anda
                            </Badge>
                          )}
                          {isTkp && optionPoint !== null ? (
                            <Badge
                              className={
                                optionPoint === 5
                                  ? "bg-emerald-600 text-[11px] text-white"
                                  : "bg-muted text-[11px] text-foreground"
                              }
                            >
                              {optionPoint} poin
                            </Badge>
                          ) : isBestKey ? (
                            <Badge className="bg-emerald-600 text-[11px] text-white">
                              Kunci
                            </Badge>
                          ) : null}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* KOTAK PEMBAHASAN INSTAN */}
              {currentFeedback && (
                <div
                  className={`space-y-2.5 rounded-lg border p-4 ${
                    currentFeedback.poin_diperoleh === 5
                      ? "border-emerald-600/40 bg-emerald-500/5"
                      : isTkp && currentFeedback.poin_diperoleh >= 3
                        ? "border-amber-500/40 bg-amber-500/5"
                        : "border-rose-600/40 bg-rose-500/5"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          currentFeedback.poin_diperoleh === 5
                            ? "bg-emerald-600 text-white"
                            : isTkp && currentFeedback.poin_diperoleh >= 3
                              ? "bg-amber-500 text-white"
                              : "bg-rose-600 text-white"
                        }
                      >
                        {currentFeedback.poin_diperoleh === 5
                          ? isTkp
                            ? "Poin Maksimal (+5)"
                            : "Jawaban Benar (+5)"
                          : isTkp
                            ? `Mendapat +${currentFeedback.poin_diperoleh} Poin`
                            : "Jawaban Kurang Tepat (0 Poin)"}
                      </Badge>
                      <span className="text-xs font-medium text-muted-foreground">
                        {isTkp
                          ? `Opsi terbaik (5 poin): ${currentFeedback.kunci_jawaban}`
                          : `Kunci Jawaban: ${currentFeedback.kunci_jawaban}`}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 border-t pt-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Pembahasan
                    </p>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                      {currentFeedback.pembahasan}
                    </p>
                  </div>
                </div>
              )}

              {/* TOMBOL NAVIGASI BAWAH */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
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

                {currentIndex >= questions.length - 1 ? (
                  <Button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setShowFinishModal(true)}
                  >
                    Selesai &amp; Simpan XP →
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() =>
                      setCurrentIndex((prev) =>
                        Math.min(questions.length - 1, prev + 1)
                      )
                    }
                  >
                    Soal Berikutnya →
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
              <CardTitle className="text-base">Progres Latihan</CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-emerald-500/10 p-2 text-emerald-700 dark:text-emerald-400">
                  <p className="text-lg font-bold">{stats.poinMaks}</p>
                  <p>Poin 5</p>
                </div>
                <div className="rounded-md bg-sky-500/10 p-2 text-sky-700 dark:text-sky-400">
                  <p className="text-lg font-bold">{stats.terjawab}</p>
                  <p>Dijawab</p>
                </div>
                <div className="rounded-md bg-muted p-2 text-muted-foreground">
                  <p className="text-lg font-bold">{stats.belum}</p>
                  <p>Tersisa</p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const fb = feedbacks[q.id];
                  const isActive = idx === currentIndex;

                  let colorClass =
                    "border-border bg-background text-foreground hover:bg-muted";
                  if (fb) {
                    if (fb.poin_diperoleh === 5) {
                      colorClass =
                        "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700";
                    } else if (fb.poin_diperoleh > 0) {
                      colorClass =
                        "border-amber-500 bg-amber-500 text-white hover:bg-amber-600";
                    } else {
                      colorClass =
                        "border-rose-600 bg-rose-600 text-white hover:bg-rose-700";
                    }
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
                      {fb && (
                        <span className="text-[10px] leading-none opacity-90">
                          +{fb.poin_diperoleh}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-emerald-600" />
                  <span>Benar / Poin 5</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-amber-500" />
                  <span>TKP Poin 1–4</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm bg-rose-600" />
                  <span>Salah (0 Poin)</span>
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

      {/* MODAL KONFIRMASI SELESAI LATIHAN */}
      {showFinishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md shadow-lg">
            <CardHeader>
              <CardTitle>Selesaikan Sesi Latihan?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Setelah diselesaikan, skor akhir, statistik per sub-materi, XP,
                dan streak harian Anda akan langsung diperbarui.
              </p>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md bg-emerald-500/10 p-2 text-emerald-700 dark:text-emerald-400">
                  <p className="text-lg font-bold">{stats.poinMaks}</p>
                  <p>Poin 5</p>
                </div>
                <div className="rounded-md bg-sky-500/10 p-2 text-sky-700 dark:text-sky-400">
                  <p className="text-lg font-bold">{stats.terjawab}</p>
                  <p>Dijawab</p>
                </div>
                <div className="rounded-md bg-muted p-2 text-muted-foreground">
                  <p className="text-lg font-bold">{stats.belum}</p>
                  <p>Tersisa</p>
                </div>
              </div>

              {stats.belum > 0 && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Masih ada <strong>{stats.belum} soal</strong> yang belum
                  dijawab. Yakin ingin menyelesaikan sekarang?
                </div>
              )}

              {submitError && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  Gagal menyimpan sesi: {submitError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={() => setShowFinishModal(false)}
                >
                  Lanjut Latihan
                </Button>
                <Button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmFinish}
                >
                  {isSubmitting
                    ? "Menyimpan..."
                    : "Ya, Selesai & Lihat Ringkasan"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}