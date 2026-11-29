import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/auth/actions";
import { startTryoutAction } from "@/app/exam/actions";
import { getPassingGradeRule } from "@/lib/passing-grade";
import type { TryoutPackage } from "@/types/exam";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const FORMASI_OPTIONS = [
  { value: "UMUM", label: "Formasi Umum" },
  { value: "CUM_LAUDE", label: "Cum Laude (Lulusan Terbaik)" },
  { value: "DIASPORA", label: "Diaspora" },
  { value: "DISABILITAS", label: "Penyandang Disabilitas" },
  { value: "DISABILITAS_NETRA", label: "Penyandang Disabilitas Netra" },
  { value: "PAPUA", label: "Putra/Putri Papua" },
  { value: "DAERAH_TERTINGGAL", label: "Putra/Putri Daerah Tertinggal" },
];

function formatDateWib(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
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
    { data: packages, error: packagesError },
    { data: activeSessions },
    { data: finishedSessions },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("nama_lengkap, email, role")
      .eq("id", user.id)
      .single(),
    supabase
      .from("packages")
      .select(
        "id, judul, deskripsi, durasi_menit, jumlah_soal, is_published, created_at",
      )
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    supabase
      .from("tryout_sessions")
      .select("id, package_id, formasi, waktu_mulai")
      .eq("user_id", user.id)
      .eq("status", "berlangsung")
      .order("created_at", { ascending: false }),
    supabase
      .from("tryout_sessions")
      .select(
        "id, package_id, formasi, skor_twk, skor_tiu, skor_tkp, total_skor, lulus_pg, waktu_mulai, waktu_selesai",
      )
      .eq("user_id", user.id)
      .eq("status", "selesai")
      .order("waktu_selesai", { ascending: false })
      .limit(10),
  ]);

  const namaPeserta =
    profile?.nama_lengkap ||
    (user.user_metadata?.nama_lengkap as string | undefined) ||
    user.email;

  const daftarPaket = (packages ?? []) as TryoutPackage[];
  const packageTitleById = new Map(daftarPaket.map((p) => [p.id, p.judul]));

  const activeSessionByPackage = new Map<
    string,
    { id: string; formasi: string; waktu_mulai: string }
  >();
  for (const s of activeSessions ?? []) {
    if (!activeSessionByPackage.has(s.package_id)) {
      activeSessionByPackage.set(s.package_id, {
        id: s.id,
        formasi: s.formasi,
        waktu_mulai: s.waktu_mulai,
      });
    }
  }

  const riwayatSelesai = finishedSessions ?? [];

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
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

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        <section className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">
            Selamat datang, {namaPeserta}
          </h2>
          <p className="text-sm text-muted-foreground">
            Pilih jenis formasi dan mulai simulasi SKD CPNS 2026 dengan standar
            CAT BKN.
          </p>
        </section>

        {packagesError && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            Gagal memuat daftar paket: {packagesError.message}
          </div>
        )}

        {/* DAFTAR PAKET TRYOUT */}
        <section className="grid gap-4 md:grid-cols-2">
          {daftarPaket.length === 0 ? (
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Belum ada paket tryout</CardTitle>
                <CardDescription>
                  Pastikan skrip 02_seed_dummy.sql sudah dijalankan di Supabase.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            daftarPaket.map((paket) => {
              const activeSession = activeSessionByPackage.get(paket.id);

              return (
                <Card key={paket.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        {paket.jumlah_soal} Soal
                      </Badge>
                      <Badge variant="outline">
                        {paket.durasi_menit} Menit
                      </Badge>
                      {activeSession && (
                        <Badge className="bg-amber-500 text-white hover:bg-amber-600">
                          Sedang Berlangsung
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-lg">{paket.judul}</CardTitle>
                    <CardDescription>
                      {paket.deskripsi || "Latihan simulasi SKD CPNS 2026."}
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    {activeSession ? (
                      <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                        Anda memiliki sesi aktif (Formasi:{" "}
                        <strong>{activeSession.formasi}</strong>). Progres
                        jawaban Anda tersimpan otomatis.
                      </div>
                    ) : null}
                  </CardContent>

                  <CardFooter>
                    {activeSession ? (
                      <Link
                        href={`/exam/${activeSession.id}`}
                        className="w-full"
                      >
                        <Button className="w-full">
                          Lanjutkan Ujian Sekarang
                        </Button>
                      </Link>
                    ) : (
                      <form
                        action={startTryoutAction}
                        className="flex w-full flex-col gap-3"
                      >
                        <input
                          type="hidden"
                          name="package_id"
                          value={paket.id}
                        />
                        <div className="space-y-1">
                          <label
                            htmlFor={`formasi-${paket.id}`}
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Pilih Kategori Formasi (Menentukan Ambang Batas)
                          </label>
                          <select
                            id={`formasi-${paket.id}`}
                            name="formasi"
                            defaultValue="UMUM"
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          >
                            {FORMASI_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <Button type="submit" className="w-full">
                          Mulai Tryout Sekarang
                        </Button>
                      </form>
                    )}
                  </CardFooter>
                </Card>
              );
            })
          )}
        </section>

        {/* RIWAYAT TRYOUT SELESAI */}
        <section className="space-y-3">
          <div>
            <h3 className="text-lg font-bold tracking-tight">
              Riwayat Tryout Selesai
            </h3>
            <p className="text-sm text-muted-foreground">
              Buka kembali skor dan pembahasan soal dari sesi yang sudah Anda
              kerjakan.
            </p>
          </div>

          {riwayatSelesai.length === 0 ? (
            <Card>
              <CardContent className="py-6 text-center text-sm text-muted-foreground">
                Belum ada sesi tryout yang diselesaikan.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {riwayatSelesai.map((item) => {
                const pgRule = getPassingGradeRule(item.formasi);
                return (
                  <Card key={item.id}>
                    <CardContent className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">
                            {packageTitleById.get(item.package_id) ??
                              "Paket Tryout SKD"}
                          </span>
                          <Badge variant="outline" className="text-[11px]">
                            {pgRule.label}
                          </Badge>
                          <Badge
                            className={
                              item.lulus_pg
                                ? "bg-emerald-600 text-[11px] text-white"
                                : "bg-amber-600 text-[11px] text-white"
                            }
                          >
                            {item.lulus_pg ? "Lulus PG" : "Belum PG"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Selesai:{" "}
                          {formatDateWib(
                            item.waktu_selesai || item.waktu_mulai,
                          )}{" "}
                          WIB • TWK: <strong>{item.skor_twk}</strong> | TIU:{" "}
                          <strong>{item.skor_tiu}</strong> | TKP:{" "}
                          <strong>{item.skor_tkp}</strong> | Total:{" "}
                          <strong>{item.total_skor}</strong>
                        </p>
                      </div>

                      <Link href={`/exam/${item.id}/result`}>
                        <Button variant="outline" size="sm">
                          Lihat Hasil &amp; Pembahasan
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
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
