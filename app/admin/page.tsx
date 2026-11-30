import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  bulkToggleSubMateriTryoutAction,
  deleteBankQuestionAction,
  toggleQuestionActiveAction,
  toggleQuestionTryoutAction,
} from "@/app/admin/actions";
import {
  BankSoalFilter,
  type CatalogItem,
} from "@/components/admin/bank-soal-filter";
import { JsonImporter } from "@/components/admin/json-importer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AdminQuestionRow {
  id: string;
  kategori: string;
  sub_materi: string;
  teks_soal: string;
  kunci_jawaban: Record<string, unknown>;
  is_active: boolean;
  include_in_tryout: boolean;
  created_at: string;
}

interface AdminSearchParams {
  kategori?: string;
  sub_materi?: string;
  status?: string;
  q?: string;
  page?: string;
}

const PAGE_SIZE = 25;

function formatKunciRingkas(
  kategori: string,
  kunci: Record<string, unknown>,
): string {
  if (kategori === "TKP") {
    const weights = (kunci?.weights ?? kunci) as Record<string, unknown>;
    return ["A", "B", "C", "D", "E"]
      .map((k) => `${k}:${weights?.[k] ?? 0}`)
      .join(" ");
  }
  return `Kunci: ${String(kunci?.correct_option ?? "-")}`;
}

function buildAdminUrl(
  base: AdminSearchParams,
  overrides: Partial<AdminSearchParams>,
): string {
  const merged = { ...base, ...overrides };
  const params = new URLSearchParams();
  if (merged.kategori) params.set("kategori", merged.kategori);
  if (merged.sub_materi) params.set("sub_materi", merged.sub_materi);
  if (merged.status && merged.status !== "semua")
    params.set("status", merged.status);
  if (merged.q) params.set("q", merged.q);
  if (merged.page && merged.page !== "1") params.set("page", merged.page);
  const qs = params.toString();
  return qs ? `/admin?${qs}` : "/admin";
}

async function AdminBankSoalContent({
  searchParams,
}: {
  searchParams: Promise<AdminSearchParams>;
}) {
  await connection();
  const sp = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, nama_lengkap")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    redirect("/dashboard");
  }

  const filterKategori =
    sp.kategori && ["TWK", "TIU", "TKP"].includes(sp.kategori.toUpperCase())
      ? sp.kategori.toUpperCase()
      : "";
  const filterSubMateri = (sp.sub_materi ?? "").trim();
  const filterStatus = (sp.status ?? "semua").trim();
  const filterQuery = (sp.q ?? "").trim();
  const currentPage = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  // 1. Katalog stok aktif per sub-materi & jumlah soal nonaktif
  const [{ data: catalogRaw }, { count: inactiveCount }] = await Promise.all([
    supabase.rpc("get_bank_soal_catalog"),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("is_active", false),
  ]);

  const catalog = (catalogRaw ?? []) as CatalogItem[];

  const totalAktif = catalog.reduce((acc, c) => acc + c.total_aktif, 0);
  const totalTryout = catalog.reduce((acc, c) => acc + c.total_tryout, 0);

  const stokByKat = (kat: string) => {
    const items = catalog.filter((c) => c.kategori === kat);
    return {
      aktif: items.reduce((a, b) => a + b.total_aktif, 0),
      tryout: items.reduce((a, b) => a + b.total_tryout, 0),
    };
  };

  const twk = stokByKat("TWK");
  const tiu = stokByKat("TIU");
  const tkp = stokByKat("TKP");

  // 2. Query daftar soal dengan filter & paginasi server
  let listQuery = supabase
    .from("questions")
    .select(
      "id, kategori, sub_materi, teks_soal, kunci_jawaban, is_active, include_in_tryout, created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (filterKategori) {
    listQuery = listQuery.eq("kategori", filterKategori);
  }
  if (filterSubMateri) {
    listQuery = listQuery.eq("sub_materi", filterSubMateri);
  }
  if (filterStatus === "tryout") {
    listQuery = listQuery.eq("is_active", true).eq("include_in_tryout", true);
  } else if (filterStatus === "latihan_only") {
    listQuery = listQuery.eq("is_active", true).eq("include_in_tryout", false);
  } else if (filterStatus === "nonaktif") {
    listQuery = listQuery.eq("is_active", false);
  }
  if (filterQuery) {
    listQuery = listQuery.ilike("teks_soal", `%${filterQuery}%`);
  }

  const { data: questionsRaw, count: filteredCount } = await listQuery;
  const questions = (questionsRaw ?? []) as AdminQuestionRow[];
  const totalFiltered = filteredCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));

  const currentParams: AdminSearchParams = {
    kategori: filterKategori || undefined,
    sub_materi: filterSubMateri || undefined,
    status: filterStatus,
    q: filterQuery || undefined,
    page: String(currentPage),
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Panel Admin — v2.0
            </p>
            <h1 className="text-lg font-bold">Bank Soal Terpusat CPNS 2026</h1>
          </div>

          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              ← Kembali ke Dashboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {/* RINGKASAN STOK BANK SOAL */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">Total Soal Aktif</p>
              <p className="text-2xl font-bold">{totalAktif}</p>
              <p className="text-[11px] text-muted-foreground">
                Siap Tryout: {totalTryout}
                {(inactiveCount ?? 0) > 0
                  ? ` • Nonaktif: ${inactiveCount}`
                  : ""}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">TWK</p>
              <p className="text-2xl font-bold">{twk.aktif}</p>
              <p className="text-[11px] text-muted-foreground">
                Tryout: {twk.tryout} / target 30+
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">TIU</p>
              <p className="text-2xl font-bold">{tiu.aktif}</p>
              <p className="text-[11px] text-muted-foreground">
                Tryout: {tiu.tryout} / target 35+
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">TKP</p>
              <p className="text-2xl font-bold">{tkp.aktif}</p>
              <p className="text-[11px] text-muted-foreground">
                Tryout: {tkp.tryout} / target 45+
              </p>
            </CardContent>
          </Card>
        </section>

        {/* IMPOR SOAL MASSAL JSON v2.0 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Impor Soal Massal ke Bank Soal (JSON v2.0)
            </CardTitle>
            <CardDescription>
              Impor puluhan hingga ratusan soal sekaligus tanpa perlu mengisi{" "}
              <code>nomor_urut</code>. Soal otomatis masuk ke daftar Latihan per
              Sub-Materi dan generator Tryout SKD acak.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <JsonImporter />
          </CardContent>
        </Card>

        {/* RINGKASAN STOK PER SUB-MATERI */}
        {catalog.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Sebaran Stok per Sub-Materi ({catalog.length} Sub-Materi)
              </CardTitle>
              <CardDescription>
                Klik nama sub-materi untuk memfilter daftar soal, atau atur
                apakah sub-materi ikut diacak ke Tryout SKD.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Kategori</th>
                      <th className="py-2 pr-3 font-medium">Sub-Materi</th>
                      <th className="py-2 pr-3 text-right font-medium">
                        Soal Aktif
                      </th>
                      <th className="py-2 pr-3 text-right font-medium">
                        Ikut Tryout
                      </th>
                      <th className="py-2 text-right font-medium">
                        Aksi Massal
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {catalog.map((item) => {
                      const allInTryout =
                        item.total_tryout === item.total_aktif;
                      return (
                        <tr
                          key={`${item.kategori}-${item.sub_materi}`}
                          className="hover:bg-muted/40"
                        >
                          <td className="py-2 pr-3">
                            <Badge variant="secondary">{item.kategori}</Badge>
                          </td>
                          <td className="py-2 pr-3 font-medium">
                            <Link
                              href={buildAdminUrl(
                                {},
                                {
                                  kategori: item.kategori,
                                  sub_materi: item.sub_materi,
                                },
                              )}
                              className="hover:text-primary hover:underline"
                            >
                              {item.sub_materi}
                            </Link>
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {item.total_aktif}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {item.total_tryout}
                          </td>
                          <td className="py-2 text-right">
                            <form
                              action={bulkToggleSubMateriTryoutAction}
                              className="inline"
                            >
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
                                name="next_include"
                                value={allInTryout ? "false" : "true"}
                              />
                              <Button
                                type="submit"
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs"
                              >
                                {allInTryout
                                  ? "Jadikan Khusus Latihan"
                                  : "Ikutkan Tryout"}
                              </Button>
                            </form>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* DAFTAR & FILTER BANK SOAL */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight">
              Daftar Soal ({totalFiltered})
            </h2>
            <p className="text-xs text-muted-foreground">
              Halaman {currentPage} dari {totalPages}
            </p>
          </div>

          <BankSoalFilter
            catalog={catalog}
            currentKategori={filterKategori}
            currentSubMateri={filterSubMateri}
            currentStatus={filterStatus}
            currentQuery={filterQuery}
          />

          {questions.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {totalAktif === 0
                  ? 'Bank soal masih kosong. Klik "Muat Contoh 9 Soal Uji Coba" di atas lalu klik Impor untuk mulai mengisi.'
                  : "Tidak ada soal yang cocok dengan filter pencarian saat ini."}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {questions.map((q) => (
                <Card
                  key={q.id}
                  className={!q.is_active ? "opacity-65" : undefined}
                >
                  <CardContent className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge>{q.kategori}</Badge>
                        <Badge variant="secondary">{q.sub_materi}</Badge>
                        <Badge
                          variant="outline"
                          className="font-mono text-[11px]"
                        >
                          {formatKunciRingkas(q.kategori, q.kunci_jawaban)}
                        </Badge>
                        {!q.is_active && (
                          <Badge variant="destructive" className="text-[11px]">
                            Nonaktif
                          </Badge>
                        )}
                        {q.is_active && !q.include_in_tryout && (
                          <Badge variant="outline" className="text-[11px]">
                            Khusus Latihan
                          </Badge>
                        )}
                      </div>
                      <p className="line-clamp-2 text-sm text-foreground">
                        {q.teks_soal}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <form action={toggleQuestionTryoutAction}>
                        <input type="hidden" name="question_id" value={q.id} />
                        <input
                          type="hidden"
                          name="next_include"
                          value={q.include_in_tryout ? "false" : "true"}
                        />
                        <Button type="submit" variant="outline" size="sm">
                          {q.include_in_tryout ? "Khusus Latihan" : "+ Tryout"}
                        </Button>
                      </form>

                      <form action={toggleQuestionActiveAction}>
                        <input type="hidden" name="question_id" value={q.id} />
                        <input
                          type="hidden"
                          name="next_active"
                          value={q.is_active ? "false" : "true"}
                        />
                        <Button type="submit" variant="outline" size="sm">
                          {q.is_active ? "Nonaktifkan" : "Aktifkan"}
                        </Button>
                      </form>

                      <form action={deleteBankQuestionAction}>
                        <input type="hidden" name="question_id" value={q.id} />
                        <Button
                          type="submit"
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                        >
                          Hapus
                        </Button>
                      </form>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* PAGINASI */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              {currentPage > 1 ? (
                <Link
                  href={buildAdminUrl(currentParams, {
                    page: String(currentPage - 1),
                  })}
                >
                  <Button variant="outline" size="sm">
                    ← Sebelumnya
                  </Button>
                </Link>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  ← Sebelumnya
                </Button>
              )}

              <span className="text-xs text-muted-foreground">
                Menampilkan {from + 1}–{Math.min(to + 1, totalFiltered)} dari{" "}
                {totalFiltered} soal
              </span>

              {currentPage < totalPages ? (
                <Link
                  href={buildAdminUrl(currentParams, {
                    page: String(currentPage + 1),
                  })}
                >
                  <Button variant="outline" size="sm">
                    Berikutnya →
                  </Button>
                </Link>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Berikutnya →
                </Button>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<AdminSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat Bank Soal Admin...
        </div>
      }
    >
      <AdminBankSoalContent searchParams={searchParams} />
    </Suspense>
  );
}
