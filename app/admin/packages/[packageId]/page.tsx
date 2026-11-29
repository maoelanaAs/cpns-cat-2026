import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deleteQuestionAction } from "@/app/admin/actions";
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
  nomor_urut: number;
  kategori: string;
  sub_materi: string;
  teks_soal: string;
  kunci_jawaban: Record<string, unknown>;
}

function formatKunciRingkas(
  kategori: string,
  kunci: Record<string, unknown>
): string {
  if (kategori === "TKP") {
    const weights = (kunci?.weights ?? kunci) as Record<string, unknown>;
    return ["A", "B", "C", "D", "E"]
      .map((k) => `${k}:${weights?.[k] ?? 0}`)
      .join(" ");
  }
  return `Kunci: ${String(kunci?.correct_option ?? "-")}`;
}

async function PackageQuestionsContent({
  params,
}: {
  params: Promise<{ packageId: string }>;
}) {
  await connection();
  const { packageId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    redirect("/dashboard");
  }

  const [{ data: pkg }, { data: questionsRaw }] = await Promise.all([
    supabase
      .from("packages")
      .select("id, judul, deskripsi, durasi_menit, jumlah_soal, is_published")
      .eq("id", packageId)
      .single(),
    supabase
      .from("questions")
      .select("id, nomor_urut, kategori, sub_materi, teks_soal, kunci_jawaban")
      .eq("package_id", packageId)
      .order("nomor_urut", { ascending: true }),
  ]);

  if (!pkg) {
    redirect("/admin");
  }

  const questions = (questionsRaw ?? []) as AdminQuestionRow[];
  const countTwk = questions.filter((q) => q.kategori === "TWK").length;
  const countTiu = questions.filter((q) => q.kategori === "TIU").length;
  const countTkp = questions.filter((q) => q.kategori === "TKP").length;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Kelola Soal Paket
            </p>
            <h1 className="text-lg font-bold">{pkg.judul}</h1>
          </div>

          <Link href="/admin">
            <Button variant="outline" size="sm">
              ← Daftar Paket
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        {/* RINGKASAN KOMPOSISI SOAL */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">Total Soal</p>
              <p className="text-2xl font-bold">{questions.length}</p>
              <p className="text-[11px] text-muted-foreground">Target penuh: 110</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">TWK</p>
              <p className="text-2xl font-bold">{countTwk}</p>
              <p className="text-[11px] text-muted-foreground">Target penuh: 30</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">TIU</p>
              <p className="text-2xl font-bold">{countTiu}</p>
              <p className="text-[11px] text-muted-foreground">Target penuh: 35</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-muted-foreground">TKP</p>
              <p className="text-2xl font-bold">{countTkp}</p>
              <p className="text-[11px] text-muted-foreground">Target penuh: 45</p>
            </CardContent>
          </Card>
        </section>

        {/* IMPOR MASSAL JSON */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Impor Soal Massal (JSON)</CardTitle>
            <CardDescription>
              Anda bisa mengimpor 10, 50, atau langsung 110 soal sekaligus.
              Klik <strong>Muat Contoh Format JSON</strong> untuk melihat struktur
              resminya.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <JsonImporter packageId={pkg.id} />
          </CardContent>
        </Card>

        {/* DAFTAR SOAL TERDAFTAR */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold tracking-tight">
            Daftar Soal di Paket Ini ({questions.length})
          </h2>

          {questions.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Belum ada soal di paket ini. Gunakan form Impor JSON di atas.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {questions.map((q) => (
                <Card key={q.id}>
                  <CardContent className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge>No. {q.nomor_urut}</Badge>
                        <Badge variant="secondary">{q.kategori}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {q.sub_materi}
                        </span>
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {formatKunciRingkas(q.kategori, q.kunci_jawaban)}
                        </Badge>
                      </div>
                      <p className="line-clamp-2 text-sm text-foreground">
                        {q.teks_soal}
                      </p>
                    </div>

                    <form action={deleteQuestionAction} className="shrink-0">
                      <input type="hidden" name="question_id" value={q.id} />
                      <input type="hidden" name="package_id" value={pkg.id} />
                      <Button type="submit" variant="outline" size="sm">
                        Hapus
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function AdminPackageDetailPage({
  params,
}: {
  params: Promise<{ packageId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat daftar soal paket...
        </div>
      }
    >
      <PackageQuestionsContent params={params} />
    </Suspense>
  );
}