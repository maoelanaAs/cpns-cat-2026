import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPassingGradeRule } from "@/lib/passing-grade";
import {
  ReviewList,
  type ReviewQuestionItem,
} from "@/components/exam/review-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatDuration(startIso: string, endIso: string | null): string {
  if (!endIso) return "-";
  const diffSec = Math.max(
    0,
    Math.floor(
      (new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000,
    ),
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins} menit ${secs} detik`;
}

async function ResultContent({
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

  const { data: session, error: sessionError } = await supabase
    .from("tryout_sessions")
    .select(
      "id, mode, judul_sesi, formasi, jumlah_soal, xp_earned, status, waktu_mulai, waktu_selesai, skor_twk, skor_tiu, skor_tkp, total_skor, lulus_pg",
    )
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .single();

  if (sessionError || !session) {
    redirect("/dashboard");
  }

  if (session.status !== "selesai") {
    redirect(`/exam/${session.id}`);
  }

  const [{ data: profile }, { data: reviewRaw, error: reviewError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("nama_lengkap, xp, streak_days")
        .eq("id", user.id)
        .single(),
      supabase.rpc("get_session_review", {
        p_session_id: session.id,
      }),
    ]);

  const reviewItems = (reviewRaw ?? []) as ReviewQuestionItem[];
  const isLatihan = session.mode === "LATIHAN_INSTAN";
  const pgRule = getPassingGradeRule(session.formasi);
  const participantName =
    profile?.nama_lengkap ||
    (user.user_metadata?.nama_lengkap as string | undefined) ||
    user.email ||
    "Peserta";

  const currentXp = profile?.xp ?? 0;
  const currentLevel = 1 + Math.floor(currentXp / 200);
  const currentStreak = profile?.streak_days ?? 0;

  // Hitung skor maksimum sesi ini per kategori
  const maxTwk = reviewItems.filter((i) => i.kategori === "TWK").length * 5;
  const maxTiu = reviewItems.filter((i) => i.kategori === "TIU").length * 5;
  const maxTkp = reviewItems.filter((i) => i.kategori === "TKP").length * 5;
  const maxTotal = maxTwk + maxTiu + maxTkp;
  const overallPct =
    maxTotal > 0 ? Math.round((session.total_skor / maxTotal) * 100) : 0;
  const countPoinMaks = reviewItems.filter(
    (i) => i.poin_diperoleh === 5,
  ).length;
  const countTerjawab = reviewItems.filter((i) =>
    Boolean(i.jawaban_dipilih),
  ).length;
  const isMiniTryout = !isLatihan && reviewItems.length < 110;

  // Agregasi evaluasi per sub-materi
  const subMateriMap = new Map<
    string,
    {
      kategori: string;
      subMateri: string;
      poin: number;
      maxPoin: number;
      jumlah: number;
    }
  >();
  for (const item of reviewItems) {
    const key = `${item.kategori}::${item.sub_materi}`;
    const existing = subMateriMap.get(key) ?? {
      kategori: item.kategori,
      subMateri: item.sub_materi || "Umum",
      poin: 0,
      maxPoin: 0,
      jumlah: 0,
    };
    existing.poin += item.poin_diperoleh;
    existing.maxPoin += 5;
    existing.jumlah += 1;
    subMateriMap.set(key, existing);
  }
  const subMateriStats = Array.from(subMateriMap.values());

  const subtestCards = [
    {
      kode: "TWK",
      nama: "Tes Wawasan Kebangsaan",
      skor: session.skor_twk,
      max: maxTwk,
      pg: pgRule.twkMin,
    },
    {
      kode: "TIU",
      nama: "Tes Intelegensia Umum",
      skor: session.skor_tiu,
      max: maxTiu,
      pg: pgRule.tiuMin,
    },
    {
      kode: "TKP",
      nama: "Tes Karakteristik Pribadi",
      skor: session.skor_tkp,
      max: maxTkp,
      pg: pgRule.tkpMin,
    },
  ];

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {isLatihan
                ? "Ringkasan Latihan Instan"
                : "Hasil & Pembahasan SKD CPNS 2026"}
            </p>
            <h1 className="text-lg font-bold">
              {session.judul_sesi || "Hasil Ujian SKD"}
            </h1>
          </div>

          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              ← Kembali ke Dashboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {/* BANNER RINGKASAN SKOR & XP */}
        <Card
          className={
            isLatihan
              ? "border-sky-600/40 bg-sky-500/5"
              : session.lulus_pg
                ? "border-emerald-600/50 bg-emerald-500/5"
                : "border-amber-500/50 bg-amber-500/5"
          }
        >
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {isLatihan ? (
                    <Badge className="bg-sky-600 text-white">
                      LATIHAN SELESAI • AKURASI {overallPct}%
                    </Badge>
                  ) : (
                    <>
                      <Badge
                        className={
                          session.lulus_pg
                            ? "bg-emerald-600 text-white"
                            : "bg-amber-600 text-white"
                        }
                      >
                        {session.lulus_pg
                          ? "MEMENUHI PASSING GRADE"
                          : "BELUM MEMENUHI PASSING GRADE"}
                      </Badge>
                      <Badge variant="outline">{pgRule.label}</Badge>
                    </>
                  )}

                  {session.xp_earned > 0 && (
                    <Badge variant="secondary">
                      +{session.xp_earned} XP Diperoleh
                    </Badge>
                  )}
                </div>

                <CardTitle className="pt-1 text-2xl">
                  Peserta: {participantName}
                </CardTitle>

                <CardDescription>
                  {isLatihan ? (
                    <>
                      Terjawab:{" "}
                      <strong>
                        {countTerjawab}/{reviewItems.length}
                      </strong>{" "}
                      soal • Poin maksimal (5): <strong>{countPoinMaks}</strong>{" "}
                      soal • Durasi:{" "}
                      <strong>
                        {formatDuration(
                          session.waktu_mulai,
                          session.waktu_selesai,
                        )}
                      </strong>
                    </>
                  ) : (
                    <>
                      Target Ambang Batas Resmi:{" "}
                      <strong>{pgRule.ringkasan}</strong> • Waktu pengerjaan:{" "}
                      <strong>
                        {formatDuration(
                          session.waktu_mulai,
                          session.waktu_selesai,
                        )}
                      </strong>
                    </>
                  )}
                </CardDescription>

                <p className="text-xs text-muted-foreground">
                  Status Profil Saat Ini: <strong>Level {currentLevel}</strong>{" "}
                  ({currentXp} XP) • 🔥 Streak{" "}
                  <strong>{currentStreak} hari</strong>
                </p>
              </div>

              <div className="rounded-lg border bg-background px-5 py-3 text-center">
                <p className="text-xs font-medium uppercase text-muted-foreground">
                  Total Skor
                </p>
                <p className="text-3xl font-bold tabular-nums text-primary">
                  {session.total_skor}
                </p>
                <p className="text-xs text-muted-foreground">
                  dari maks {maxTotal} ({overallPct}%)
                </p>
              </div>
            </div>
          </CardHeader>

          {isMiniTryout && (
            <CardContent className="pt-0">
              <div className="rounded-md border border-border bg-background/80 px-3 py-2 text-xs text-muted-foreground">
                <strong>Catatan Stok Adaptif:</strong> Sesi ini berisi{" "}
                {reviewItems.length} soal (skor maksimal {maxTotal}), sedangkan
                ambang batas resmi BKN ({pgRule.ringkasan}) berlaku untuk paket
                penuh 110 soal (skor maksimal 550).
              </div>
            </CardContent>
          )}
        </Card>

        {/* 3 KARTU SUBTES TWK, TIU, TKP (KHUSUS TRYOUT SKD) */}
        {!isLatihan && (
          <section className="grid gap-4 md:grid-cols-3">
            {subtestCards.map((sub) => {
              const passedSubtest = sub.pg === null ? true : sub.skor >= sub.pg;
              const pct =
                sub.max > 0 ? Math.round((sub.skor / sub.max) * 100) : 0;

              return (
                <Card key={sub.kode}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary">{sub.kode}</Badge>
                      {sub.pg !== null ? (
                        <span
                          className={`text-xs font-semibold ${
                            passedSubtest
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-destructive"
                          }`}
                        >
                          PG: {sub.pg}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Tanpa PG Khusus
                        </span>
                      )}
                    </div>
                    <CardDescription className="pt-1 text-xs">
                      {sub.nama}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-2">
                    <div className="flex items-baseline justify-between">
                      <span className="text-3xl font-bold tabular-nums">
                        {sub.skor}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        / {sub.max} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${
                          passedSubtest ? "bg-emerald-600" : "bg-primary"
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </section>
        )}

        {/* EVALUASI PER SUB-MATERI */}
        {subMateriStats.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Analisis Performa per Sub-Materi
              </CardTitle>
              <CardDescription>
                Gunakan ringkasan ini untuk melihat materi yang masih perlu
                dilatih.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {subMateriStats.map((stat) => {
                  const pct =
                    stat.maxPoin > 0
                      ? Math.round((stat.poin / stat.maxPoin) * 100)
                      : 0;
                  return (
                    <div
                      key={`${stat.kategori}-${stat.subMateri}`}
                      className="rounded-lg border bg-background p-3 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {stat.kategori}
                        </Badge>
                        <span className="text-xs font-semibold tabular-nums">
                          {stat.poin}/{stat.maxPoin} ({pct}%)
                        </span>
                      </div>
                      <p className="mt-1.5 font-medium">{stat.subMateri}</p>
                      <p className="text-xs text-muted-foreground">
                        {stat.jumlah} soal
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* DAFTAR PEMBAHASAN SOAL */}
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              Pembahasan Lengkap Soal
            </h2>
            <p className="text-sm text-muted-foreground">
              Periksa jawaban Anda, kunci jawaban, serta bobot poin 1–5 untuk
              soal TKP.
            </p>
          </div>

          {reviewError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              Gagal memuat pembahasan: {reviewError.message}
            </div>
          ) : (
            <ReviewList items={reviewItems} />
          )}
        </section>
      </main>
    </div>
  );
}

export default function ExamResultPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat hasil dan pembahasan ujian...
        </div>
      }
    >
      <ResultContent params={params} />
    </Suspense>
  );
}
