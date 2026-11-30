"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  startPracticeAction,
  startTryoutSkdAction,
  type ExamActionState,
} from "@/app/exam/actions";
import { getPassingGradeRule } from "@/lib/passing-grade";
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

export interface BankCatalogRow {
  kategori: string;
  sub_materi: string;
  total_aktif: number;
  total_tryout: number;
}

export interface ActiveSessionRow {
  id: string;
  mode: string;
  judul_sesi: string;
  formasi: string;
  jumlah_soal: number;
  durasi_menit: number;
  waktu_mulai: string;
}

export interface FinishedSessionRow {
  id: string;
  mode: string;
  judul_sesi: string;
  formasi: string;
  skor_twk: number;
  skor_tiu: number;
  skor_tkp: number;
  total_skor: number;
  jumlah_soal: number;
  lulus_pg: boolean;
  xp_earned: number;
  waktu_mulai: string;
  waktu_selesai: string | null;
}

export interface KategoriStat {
  kategori: string;
  total_soal: number;
  total_poin: number;
  max_poin: number;
  akurasi: number;
}

export interface SubMateriStat {
  kategori: string;
  sub_materi: string;
  total_soal: number;
  total_poin: number;
  max_poin: number;
  akurasi: number;
}

export interface TrendSessionPoint {
  id: string;
  mode: string;
  judul_sesi: string;
  total_skor: number;
  jumlah_soal: number;
  persen: number;
  lulus_pg: boolean;
  waktu_selesai: string | null;
}

export interface LearningStatsData {
  xp: number;
  level: number;
  streak_days: number;
  total_sesi: number;
  total_tryout: number;
  total_latihan: number;
  total_soal_dikerjakan: number;
  akurasi_total: number;
  by_kategori: KategoriStat[];
  by_sub_materi: SubMateriStat[];
  fokus: {
    kategori: string;
    sub_materi: string;
    total_soal: number;
    akurasi: number;
  } | null;
  recent_sessions: TrendSessionPoint[];
}

interface DashboardTabsProps {
  catalog: BankCatalogRow[];
  activeSessions: ActiveSessionRow[];
  finishedSessions: FinishedSessionRow[];
  stats: LearningStatsData;
}

type TabKey = "tryout" | "latihan" | "statistik";

const FORMASI_OPTIONS = [
  { value: "UMUM", label: "Formasi Umum" },
  { value: "CUM_LAUDE", label: "Cum Laude (Lulusan Terbaik)" },
  { value: "DIASPORA", label: "Diaspora" },
  { value: "DISABILITAS", label: "Penyandang Disabilitas" },
  { value: "DISABILITAS_NETRA", label: "Penyandang Disabilitas Netra" },
  { value: "PAPUA", label: "Putra/Putri Papua" },
  { value: "DAERAH_TERTINGGAL", label: "Putra/Putri Daerah Tertinggal" },
];

const LIMIT_OPTIONS = [
  { value: 5, label: "5 Soal" },
  { value: 10, label: "10 Soal" },
  { value: 20, label: "20 Soal" },
  { value: 9999, label: "Semua Soal" },
];

const INITIAL_STATE: ExamActionState = {};

function formatDateWib(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function getAccuracyColor(akurasi: number): string {
  if (akurasi >= 75) return "bg-emerald-600";
  if (akurasi >= 50) return "bg-amber-500";
  return "bg-rose-600";
}

export function DashboardTabs({
  catalog,
  activeSessions,
  finishedSessions,
  stats,
}: DashboardTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("tryout");
  const [selectedFormasi, setSelectedFormasi] = useState("UMUM");
  const [practiceKategori, setPracticeKategori] = useState<string>("SEMUA");
  const [practiceLimit, setPracticeLimit] = useState<number>(10);

  const [tryoutState, tryoutFormAction, isStartingTryout] = useActionState(
    startTryoutSkdAction,
    INITIAL_STATE,
  );
  const [practiceState, practiceFormAction, isStartingPractice] =
    useActionState(startPracticeAction, INITIAL_STATE);

  const stok = useMemo(() => {
    const sum = (kat: string, field: "total_aktif" | "total_tryout") =>
      catalog
        .filter((c) => c.kategori === kat)
        .reduce((acc, item) => acc + item[field], 0);

    const twkAktif = sum("TWK", "total_aktif");
    const tiuAktif = sum("TIU", "total_aktif");
    const tkpAktif = sum("TKP", "total_aktif");

    const twkTryout = sum("TWK", "total_tryout");
    const tiuTryout = sum("TIU", "total_tryout");
    const tkpTryout = sum("TKP", "total_tryout");

    return {
      twkAktif,
      tiuAktif,
      tkpAktif,
      totalAktif: twkAktif + tiuAktif + tkpAktif,
      twkTryout,
      tiuTryout,
      tkpTryout,
      totalTryout: twkTryout + tiuTryout + tkpTryout,
      estimasiTwk: Math.min(30, twkTryout),
      estimasiTiu: Math.min(35, tiuTryout),
      estimasiTkp: Math.min(45, tkpTryout),
      estimasiTotal:
        Math.min(30, twkTryout) +
        Math.min(35, tiuTryout) +
        Math.min(45, tkpTryout),
    };
  }, [catalog]);

  const subMateriStatMap = useMemo(() => {
    const map = new Map<string, SubMateriStat>();
    for (const item of stats.by_sub_materi) {
      map.set(`${item.kategori}::${item.sub_materi}`, item);
    }
    return map;
  }, [stats.by_sub_materi]);

  const filteredCatalog = useMemo(() => {
    if (practiceKategori === "SEMUA") return catalog;
    return catalog.filter((c) => c.kategori === practiceKategori);
  }, [catalog, practiceKategori]);

  const selectedPgRule = getPassingGradeRule(selectedFormasi);
  const durasiTryout = selectedFormasi === "DISABILITAS_NETRA" ? 130 : 100;

  return (
    <div className="space-y-6">
      {/* NAVIGASI 3 TAB UTAMA */}
      <div className="flex flex-wrap gap-2 rounded-lg border bg-background p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("tryout")}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "tryout"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          Tryout SKD Acak
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("latihan")}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "latihan"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          Latihan per Sub-Materi
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("statistik")}
          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            activeTab === "statistik"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          Statistik &amp; Fokus Belajar
        </button>
      </div>

      {/* BANNER SESI AKTIF (SELALU TAMPIL DI ATAS JIKA ADA) */}
      {activeSessions.length > 0 && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Badge className="bg-amber-500 text-white hover:bg-amber-600">
                Sedang Berlangsung
              </Badge>
              <CardTitle className="text-base">
                Anda Memiliki {activeSessions.length} Sesi Belum Selesai
              </CardTitle>
            </div>
            <CardDescription>
              Progres jawaban tersimpan otomatis. Lanjutkan sesi sebelumnya agar
              skor dan XP tercatat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {activeSessions.map((sesi) => (
              <div
                key={sesi.id}
                className="flex flex-col justify-between gap-3 rounded-lg border bg-background p-3 sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">
                      {sesi.judul_sesi}
                    </span>
                    <Badge variant="outline" className="text-[11px]">
                      {sesi.mode === "LATIHAN_INSTAN"
                        ? "Latihan Instan"
                        : `Tryout • ${sesi.formasi}`}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {sesi.jumlah_soal} soal • Dimulai{" "}
                    {formatDateWib(sesi.waktu_mulai)} WIB
                  </p>
                </div>
                <Link href={`/exam/${sesi.id}`}>
                  <Button size="sm">Lanjutkan Sesi →</Button>
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ========================================================= */}
      {/* TAB 1: TRYOUT SKD ACAK                                    */}
      {/* ========================================================= */}
      {activeTab === "tryout" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Badge>Standar CAT BKN</Badge>
                <Badge variant="secondary">
                  {stok.estimasiTotal} Soal Siap Diacak
                </Badge>
                <Badge variant="outline">{durasiTryout} Menit</Badge>
              </div>
              <CardTitle className="text-xl">
                Simulasi Tryout SKD CPNS 2026 (Acak Proporsional)
              </CardTitle>
              <CardDescription>
                Sistem mengacak soal secara seimbang dari seluruh sub-materi
                bank soal: target 30 TWK, 35 TIU, dan 45 TKP (110 soal penuh).
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Komposisi Estimasi Soal */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border bg-muted/30 p-3 text-center">
                  <p className="text-xs font-medium text-muted-foreground">
                    TWK
                  </p>
                  <p className="text-2xl font-bold tabular-nums">
                    {stok.estimasiTwk}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    dari stok {stok.twkTryout} (target 30)
                  </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 text-center">
                  <p className="text-xs font-medium text-muted-foreground">
                    TIU
                  </p>
                  <p className="text-2xl font-bold tabular-nums">
                    {stok.estimasiTiu}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    dari stok {stok.tiuTryout} (target 35)
                  </p>
                </div>
                <div className="rounded-lg border bg-muted/30 p-3 text-center">
                  <p className="text-xs font-medium text-muted-foreground">
                    TKP
                  </p>
                  <p className="text-2xl font-bold tabular-nums">
                    {stok.estimasiTkp}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    dari stok {stok.tkpTryout} (target 45)
                  </p>
                </div>
              </div>

              {stok.estimasiTotal > 0 && stok.estimasiTotal < 110 && (
                <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <strong>Mode Adaptif Stok:</strong> Saat ini tersedia{" "}
                  <strong>{stok.estimasiTotal} soal</strong> siap tryout di bank
                  soal. Anda tetap dapat memulai simulasi sekarang; begitu bank
                  soal terisi ≥110 soal, tryout otomatis penuh 110 soal.
                </div>
              )}

              {tryoutState.error && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {tryoutState.error}
                </div>
              )}

              <form action={tryoutFormAction} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="select-formasi-tryout"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Pilih Kategori Formasi (Menentukan Ambang Batas &amp;
                    Durasi)
                  </label>
                  <select
                    id="select-formasi-tryout"
                    name="formasi"
                    value={selectedFormasi}
                    onChange={(e) => setSelectedFormasi(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {FORMASI_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Target Passing Grade:{" "}
                    <strong className="text-foreground">
                      {selectedPgRule.ringkasan}
                    </strong>{" "}
                    • Durasi:{" "}
                    <strong className="text-foreground">
                      {durasiTryout} menit
                    </strong>
                  </p>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={stok.estimasiTotal === 0 || isStartingTryout}
                >
                  {isStartingTryout
                    ? "Menyiapkan Soal Acak..."
                    : stok.estimasiTotal === 0
                      ? "Bank Soal Tryout Masih Kosong"
                      : `Mulai Tryout SKD Baru (${stok.estimasiTotal} Soal)`}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* RIWAYAT SESI SELESAI */}
          <section className="space-y-3">
            <div>
              <h3 className="text-lg font-bold tracking-tight">
                Riwayat Sesi Selesai
              </h3>
              <p className="text-sm text-muted-foreground">
                Buka kembali skor, bobot TKP, dan pembahasan dari sesi Tryout
                maupun Latihan Anda.
              </p>
            </div>

            {finishedSessions.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada sesi yang diselesaikan. Mulai Tryout SKD atau
                  Latihan per Sub-Materi pertama Anda!
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2.5">
                {finishedSessions.map((item) => {
                  const isLatihan = item.mode === "LATIHAN_INSTAN";
                  const pgRule = getPassingGradeRule(item.formasi);
                  const maxSkor = item.jumlah_soal * 5;
                  const pct =
                    maxSkor > 0
                      ? Math.round((item.total_skor / maxSkor) * 100)
                      : 0;

                  return (
                    <Card key={item.id}>
                      <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold">
                              {item.judul_sesi}
                            </span>
                            <Badge variant="secondary" className="text-[11px]">
                              {isLatihan ? "Latihan Instan" : pgRule.label}
                            </Badge>
                            {!isLatihan && (
                              <Badge
                                className={
                                  item.lulus_pg
                                    ? "bg-emerald-600 text-[11px] text-white"
                                    : "bg-amber-600 text-[11px] text-white"
                                }
                              >
                                {item.lulus_pg ? "Lulus PG" : "Belum PG"}
                              </Badge>
                            )}
                            {item.xp_earned > 0 && (
                              <Badge variant="outline" className="text-[11px]">
                                +{item.xp_earned} XP
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatDateWib(
                              item.waktu_selesai || item.waktu_mulai,
                            )}{" "}
                            WIB • Skor:{" "}
                            <strong className="text-foreground">
                              {item.total_skor}/{maxSkor} ({pct}%)
                            </strong>
                            {!isLatihan && (
                              <>
                                {" "}
                                • TWK: <strong>{item.skor_twk}</strong> | TIU:{" "}
                                <strong>{item.skor_tiu}</strong> | TKP:{" "}
                                <strong>{item.skor_tkp}</strong>
                              </>
                            )}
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
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: LATIHAN PER SUB-MATERI (PEMBAHASAN INSTAN)         */}
      {/* ========================================================= */}
      {activeTab === "latihan" && (
        <div className="space-y-6">
          {/* PENGATURAN LATIHAN & FILTER KATEGORI */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                Mode Latihan Pembahasan Instan
              </CardTitle>
              <CardDescription>
                Tanpa tekanan timer ketat — setiap jawaban yang Anda klik
                langsung menampilkan status benar/salah, bobot TKP 1–5, dan
                pembahasan lengkap.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                {/* Filter Kategori */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Filter Kategori
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {["SEMUA", "TWK", "TIU", "TKP"].map((kat) => (
                      <Button
                        key={kat}
                        type="button"
                        size="sm"
                        variant={
                          practiceKategori === kat ? "default" : "outline"
                        }
                        onClick={() => setPracticeKategori(kat)}
                      >
                        {kat === "SEMUA" ? "Semua Materi" : kat}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Pilih Jumlah Soal */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Jumlah Soal per Sesi
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {LIMIT_OPTIONS.map((opt) => (
                      <Button
                        key={opt.value}
                        type="button"
                        size="sm"
                        variant={
                          practiceLimit === opt.value ? "default" : "outline"
                        }
                        onClick={() => setPracticeLimit(opt.value)}
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {practiceState.error && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {practiceState.error}
                </div>
              )}

              {/* LATIHAN CAMPURAN PER KATEGORI */}
              <div className="grid gap-3 pt-1 sm:grid-cols-3">
                {[
                  {
                    kat: "TWK",
                    nama: "Campuran Semua TWK",
                    stok: stok.twkAktif,
                  },
                  {
                    kat: "TIU",
                    nama: "Campuran Semua TIU",
                    stok: stok.tiuAktif,
                  },
                  {
                    kat: "TKP",
                    nama: "Campuran Semua TKP",
                    stok: stok.tkpAktif,
                  },
                ].map((item) => (
                  <form
                    key={item.kat}
                    action={practiceFormAction}
                    className="flex items-center justify-between rounded-lg border bg-muted/20 p-3"
                  >
                    <input type="hidden" name="kategori" value={item.kat} />
                    <input type="hidden" name="sub_materi" value="" />
                    <input
                      type="hidden"
                      name="limit"
                      value={
                        practiceLimit >= 9999
                          ? Math.max(1, item.stok)
                          : Math.min(practiceLimit, Math.max(1, item.stok))
                      }
                    />
                    <div>
                      <p className="text-sm font-semibold">{item.nama}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.stok} soal tersedia
                      </p>
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      variant="secondary"
                      disabled={item.stok === 0 || isStartingPractice}
                    >
                      Latih
                    </Button>
                  </form>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* GRID SUB-MATERI */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                Pilih Sub-Materi ({filteredCatalog.length})
              </h3>
              <span className="text-xs text-muted-foreground">
                Target sesi:{" "}
                {practiceLimit >= 9999
                  ? "Semua soal tersedia"
                  : `${practiceLimit} soal`}
              </span>
            </div>

            {filteredCatalog.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Belum ada soal aktif untuk kategori ini. Tambahkan soal lewat
                  Panel Admin.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCatalog.map((item) => {
                  const stat = subMateriStatMap.get(
                    `${item.kategori}::${item.sub_materi}`,
                  );
                  const targetLimit =
                    practiceLimit >= 9999
                      ? item.total_aktif
                      : Math.min(practiceLimit, item.total_aktif);

                  return (
                    <Card
                      key={`${item.kategori}-${item.sub_materi}`}
                      className="flex flex-col justify-between"
                    >
                      <CardHeader className="pb-3">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <Badge variant="secondary">{item.kategori}</Badge>
                          <span className="text-xs text-muted-foreground">
                            {item.total_aktif} soal
                          </span>
                        </div>
                        <CardTitle className="text-base leading-snug">
                          {item.sub_materi}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {stat ? (
                            <>
                              Akurasi Anda:{" "}
                              <strong className="text-foreground">
                                {stat.akurasi}%
                              </strong>{" "}
                              ({stat.total_soal} soal dikerjakan)
                            </>
                          ) : (
                            "Belum pernah dilatih"
                          )}
                        </CardDescription>
                      </CardHeader>

                      <CardFooter className="pt-0">
                        <form action={practiceFormAction} className="w-full">
                          <input
                            type="hidden"
                            name="kategori"
                            value={item.kategori}
                          />
                          <input
                            type="hidden"
                            name="sub_materi"
                            value={item.sub_materi}
                          />
                          <input
                            type="hidden"
                            name="limit"
                            value={targetLimit}
                          />
                          <Button
                            type="submit"
                            size="sm"
                            className="w-full"
                            disabled={isStartingPractice}
                          >
                            {isStartingPractice
                              ? "Menyiapkan..."
                              : `Mulai Latihan (${targetLimit} Soal)`}
                          </Button>
                        </form>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: STATISTIK, TREN & REKOMENDASI MATERI LEMAH         */}
      {/* ========================================================= */}
      {activeTab === "statistik" && (
        <div className="space-y-6">
          {/* REKOMENDASI FOKUS BERIKUTNYA */}
          {stats.fokus ? (
            <Card className="border-primary/40 bg-primary/5">
              <CardContent className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge>Fokus Berikutnya</Badge>
                    <Badge variant="outline">{stats.fokus.kategori}</Badge>
                  </div>
                  <h3 className="text-lg font-bold">
                    Tingkatkan Sub-Materi: {stats.fokus.sub_materi}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Akurasi saat ini{" "}
                    <strong className="text-foreground">
                      {stats.fokus.akurasi}%
                    </strong>{" "}
                    dari {stats.fokus.total_soal} soal yang pernah dikerjakan.
                    Latihan instan 10 soal dapat mendongkrak skor subtes ini.
                  </p>
                </div>

                <form action={practiceFormAction} className="shrink-0">
                  <input
                    type="hidden"
                    name="kategori"
                    value={stats.fokus.kategori}
                  />
                  <input
                    type="hidden"
                    name="sub_materi"
                    value={stats.fokus.sub_materi}
                  />
                  <input type="hidden" name="limit" value={10} />
                  <Button type="submit" disabled={isStartingPractice}>
                    Latih Materi Ini Sekarang →
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="py-6 text-center text-sm text-muted-foreground">
                Selesaikan minimal 1 sesi Tryout atau Latihan agar sistem dapat
                menganalisis materi terlemah Anda secara otomatis.
              </CardContent>
            </Card>
          )}

          {/* 4 KARTU KPI */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="py-4 text-center">
                <p className="text-xs text-muted-foreground">Total Sesi</p>
                <p className="text-2xl font-bold tabular-nums">
                  {stats.total_sesi}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {stats.total_tryout} Tryout • {stats.total_latihan} Latihan
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-4 text-center">
                <p className="text-xs text-muted-foreground">Soal Dikerjakan</p>
                <p className="text-2xl font-bold tabular-nums">
                  {stats.total_soal_dikerjakan}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Kumulatif seluruh sesi
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-4 text-center">
                <p className="text-xs text-muted-foreground">
                  Akurasi Keseluruhan
                </p>
                <p className="text-2xl font-bold tabular-nums">
                  {stats.akurasi_total}%
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Berdasarkan poin maksimal
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-4 text-center">
                <p className="text-xs text-muted-foreground">Level &amp; XP</p>
                <p className="text-2xl font-bold tabular-nums">
                  Lv. {stats.level}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {stats.xp} XP • Streak {stats.streak_days} hari
                </p>
              </CardContent>
            </Card>
          </section>

          {/* GRAFIK TREN 12 SESI TERAKHIR */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Tren Performa 12 Sesi Terakhir
              </CardTitle>
              <CardDescription>
                Persentase pencapaian skor dari sesi terlama (kiri) hingga
                terbaru (kanan).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {stats.recent_sessions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Belum ada data tren sesi selesai.
                </p>
              ) : (
                <div className="flex h-44 items-end gap-2 overflow-x-auto pb-2 pt-4">
                  {stats.recent_sessions.map((pt, idx) => {
                    const heightPct = Math.max(8, Math.min(100, pt.persen));
                    return (
                      <Link
                        key={pt.id}
                        href={`/exam/${pt.id}/result`}
                        title={`${pt.judul_sesi}: ${pt.total_skor} (${pt.persen}%)`}
                        className="group flex min-w-10 flex-1 flex-col items-center gap-1.5"
                      >
                        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground group-hover:text-foreground">
                          {pt.persen}%
                        </span>
                        <div className="flex h-28 w-full max-w-10 items-end overflow-hidden rounded-t-md bg-muted">
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              pt.mode === "TRYOUT_SKD"
                                ? pt.lulus_pg
                                  ? "bg-emerald-600"
                                  : "bg-primary"
                                : "bg-sky-500"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          #{idx + 1}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                  Tryout (Lulus PG)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-primary" />
                  Tryout (Belum PG)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-xs bg-sky-500" />
                  Latihan Instan
                </span>
              </div>
            </CardContent>
          </Card>

          {/* PERFORMA PER KATEGORI (TWK / TIU / TKP) */}
          {stats.by_kategori.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Penguasaan per Subtes SKD
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                {stats.by_kategori.map((kat) => (
                  <div
                    key={kat.kategori}
                    className="space-y-2 rounded-lg border bg-background p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary">{kat.kategori}</Badge>
                      <span className="text-sm font-bold tabular-nums">
                        {kat.akurasi}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${getAccuracyColor(
                          kat.akurasi,
                        )}`}
                        style={{ width: `${Math.min(100, kat.akurasi)}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {kat.total_poin}/{kat.max_poin} poin • {kat.total_soal}{" "}
                      soal
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* RINCIAN PER SUB-MATERI (URUT TERLEMAH KE TERKUAT) */}
          {stats.by_sub_materi.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Detail Penguasaan per Sub-Materi
                </CardTitle>
                <CardDescription>
                  Diurutkan dari akurasi terendah agar Anda mudah
                  memprioritaskan latihan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {stats.by_sub_materi.map((sub) => (
                  <div
                    key={`${sub.kategori}-${sub.sub_materi}`}
                    className="flex flex-col justify-between gap-3 rounded-lg border p-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {sub.kategori}
                        </Badge>
                        <span className="text-sm font-medium">
                          {sub.sub_materi}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({sub.total_soal} soal)
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full ${getAccuracyColor(
                              sub.akurasi,
                            )}`}
                            style={{ width: `${Math.min(100, sub.akurasi)}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-xs font-semibold tabular-nums">
                          {sub.akurasi}%
                        </span>
                      </div>
                    </div>

                    <form action={practiceFormAction} className="shrink-0">
                      <input
                        type="hidden"
                        name="kategori"
                        value={sub.kategori}
                      />
                      <input
                        type="hidden"
                        name="sub_materi"
                        value={sub.sub_materi}
                      />
                      <input type="hidden" name="limit" value={10} />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        disabled={isStartingPractice}
                      >
                        Latih
                      </Button>
                    </form>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
