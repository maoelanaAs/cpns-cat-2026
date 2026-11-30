import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/auth/actions";
import {
  DashboardTabs,
  type ActiveSessionRow,
  type BankCatalogRow,
  type FinishedSessionRow,
  type KategoriStat,
  type LearningStatsData,
  type SubMateriStat,
  type TrendSessionPoint,
} from "@/components/dashboard/dashboard-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function normalizeStats(
  raw: Record<string, unknown> | null,
  fallbackXp: number,
  fallbackStreak: number,
  finishedSessions: FinishedSessionRow[],
): LearningStatsData {
  const xp = typeof raw?.xp === "number" ? raw.xp : fallbackXp;
  const level =
    typeof raw?.level === "number" ? raw.level : 1 + Math.floor(xp / 200);
  const streak_days =
    typeof raw?.streak_days === "number" ? raw.streak_days : fallbackStreak;

  const by_kategori = Array.isArray(raw?.by_kategori)
    ? (raw.by_kategori as KategoriStat[])
    : [];
  const by_sub_materi = Array.isArray(raw?.by_sub_materi)
    ? (raw.by_sub_materi as SubMateriStat[])
    : [];

  const rawFokus =
    raw?.fokus_berikutnya ?? raw?.fokus ?? raw?.rekomendasi ?? null;
  const fokus =
    rawFokus && typeof rawFokus === "object"
      ? (rawFokus as LearningStatsData["fokus"])
      : by_sub_materi.length > 0
        ? {
            kategori: by_sub_materi[0].kategori,
            sub_materi: by_sub_materi[0].sub_materi,
            total_soal: by_sub_materi[0].total_soal,
            akurasi: by_sub_materi[0].akurasi,
          }
        : null;

  const rawRecent =
    raw?.recent_sessions ?? raw?.tren_sesi ?? raw?.riwayat_tren ?? null;
  const recent_sessions: TrendSessionPoint[] = Array.isArray(rawRecent)
    ? (rawRecent as TrendSessionPoint[])
    : [...finishedSessions]
        .slice(0, 12)
        .reverse()
        .map((s) => {
          const maxSkor = s.jumlah_soal * 5;
          return {
            id: s.id,
            mode: s.mode,
            judul_sesi: s.judul_sesi,
            total_skor: s.total_skor,
            jumlah_soal: s.jumlah_soal,
            persen:
              maxSkor > 0 ? Math.round((s.total_skor / maxSkor) * 100) : 0,
            lulus_pg: s.lulus_pg,
            waktu_selesai: s.waktu_selesai,
          };
        });

  return {
    xp,
    level,
    streak_days,
    total_sesi: typeof raw?.total_sesi === "number" ? raw.total_sesi : 0,
    total_tryout: typeof raw?.total_tryout === "number" ? raw.total_tryout : 0,
    total_latihan:
      typeof raw?.total_latihan === "number" ? raw.total_latihan : 0,
    total_soal_dikerjakan:
      typeof raw?.total_soal_dikerjakan === "number"
        ? raw.total_soal_dikerjakan
        : 0,
    akurasi_total:
      typeof raw?.akurasi_total === "number" ? raw.akurasi_total : 0,
    by_kategori,
    by_sub_materi,
    fokus,
    recent_sessions,
  };
}

async function DashboardContent() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    { data: profile },
    { data: catalogRaw },
    { data: statsRaw },
    { data: activeSessionsRaw },
    { data: finishedSessionsRaw },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("nama_lengkap, email, role, xp, streak_days, last_practice_date")
      .eq("id", user.id)
      .single(),
    supabase.rpc("get_bank_soal_catalog"),
    supabase.rpc("get_user_learning_stats"),
    supabase
      .from("tryout_sessions")
      .select(
        "id, mode, judul_sesi, formasi, jumlah_soal, durasi_menit, waktu_mulai",
      )
      .eq("user_id", user.id)
      .eq("status", "berlangsung")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("tryout_sessions")
      .select(
        "id, mode, judul_sesi, formasi, skor_twk, skor_tiu, skor_tkp, total_skor, jumlah_soal, lulus_pg, xp_earned, waktu_mulai, waktu_selesai",
      )
      .eq("user_id", user.id)
      .eq("status", "selesai")
      .order("waktu_selesai", { ascending: false })
      .limit(15),
  ]);

  const namaPeserta =
    profile?.nama_lengkap ||
    (user.user_metadata?.nama_lengkap as string | undefined) ||
    user.email ||
    "Peserta";

  const catalog = (catalogRaw ?? []) as BankCatalogRow[];
  const activeSessions = (activeSessionsRaw ?? []) as ActiveSessionRow[];
  const finishedSessions = (finishedSessionsRaw ?? []) as FinishedSessionRow[];

  const stats = normalizeStats(
    (statsRaw ?? null) as Record<string, unknown> | null,
    profile?.xp ?? 0,
    profile?.streak_days ?? 0,
    finishedSessions,
  );

  const xpInCurrentLevel = stats.xp % 200;
  const xpProgressPct = Math.round((xpInCurrentLevel / 200) * 100);

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Simulasi CAT CPNS 2026
            </p>
            <h1 className="text-lg font-bold">Dashboard Peserta</h1>
          </div>

          <div className="flex items-center gap-3">
            {profile?.role === "admin" && (
              <Link href="/admin">
                <Button variant="secondary" size="sm">
                  Panel Admin
                </Button>
              </Link>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-none">{namaPeserta}</p>
              <p className="mt-1 text-xs text-muted-foreground">{user.email}</p>
            </div>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                Keluar
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {/* HERO SAMBUTAN & GAMIFIKASI (XP, LEVEL, STREAK) */}
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 py-5 md:flex-row md:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>Level {stats.level}</Badge>
                <Badge variant="outline">
                  🔥 Streak {stats.streak_days} Hari
                </Badge>
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Selamat datang, {namaPeserta}
              </h2>
              <p className="text-sm text-muted-foreground">
                Latihan konsisten setiap hari untuk menjaga streak dan menaikkan
                level penguasaan SKD Anda.
              </p>
            </div>

            <div className="w-full space-y-1.5 rounded-lg border bg-muted/30 p-3.5 md:w-64">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">
                  Progress Level {stats.level}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {xpInCurrentLevel} / 200 XP
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${xpProgressPct}%` }}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Total XP: <strong>{stats.xp} XP</strong> •{" "}
                {200 - xpInCurrentLevel} XP lagi ke Level {stats.level + 1}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 3 TAB UTAMA DASHBOARD v2.0 */}
        <DashboardTabs
          catalog={catalog}
          activeSessions={activeSessions}
          finishedSessions={finishedSessions}
          stats={stats}
        />
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat dashboard peserta...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
