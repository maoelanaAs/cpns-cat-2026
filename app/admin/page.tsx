import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  deletePackageAction,
  togglePublishPackageAction,
} from "@/app/admin/actions";
import { CreatePackageForm } from "@/components/admin/create-package-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

async function AdminContent() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("nama_lengkap, role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    redirect("/dashboard");
  }

  const { data: packages } = await supabase
    .from("packages")
    .select(
      "id, judul, deskripsi, durasi_menit, jumlah_soal, is_published, created_at"
    )
    .order("created_at", { ascending: false });

  const daftarPaket = packages ?? [];

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Panel Administrator
            </p>
            <h1 className="text-lg font-bold">Manajemen Bank Soal SKD 2026</h1>
          </div>

          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              ← Kembali ke Dashboard Peserta
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8">
        {/* FORM BUAT PAKET BARU */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Buat Paket Tryout Baru</CardTitle>
            <CardDescription>
              Buat wadah paket terlebih dahulu, lalu impor soal (hingga 110 soal)
              di halaman Kelola Soal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreatePackageForm />
          </CardContent>
        </Card>

        {/* DAFTAR SEMUA PAKET */}
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              Daftar Paket Tryout ({daftarPaket.length})
            </h2>
            <p className="text-sm text-muted-foreground">
              Paket berstatus <strong>Draft</strong> hanya terlihat oleh admin.
              Klik <strong>Publikasikan</strong> agar tampil di Dashboard
              Peserta.
            </p>
          </div>

          {daftarPaket.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Belum ada paket tryout. Buat paket pertama Anda di atas.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {daftarPaket.map((paket) => (
                <Card key={paket.id}>
                  <CardContent className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{paket.judul}</span>
                        <Badge
                          className={
                            paket.is_published
                              ? "bg-emerald-600 text-[11px] text-white"
                              : "bg-muted text-[11px] text-muted-foreground"
                          }
                        >
                          {paket.is_published ? "Publik" : "Draft"}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          {paket.jumlah_soal} Soal • {paket.durasi_menit} Menit
                        </Badge>
                      </div>
                      {paket.deskripsi && (
                        <p className="text-xs text-muted-foreground">
                          {paket.deskripsi}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/packages/${paket.id}`}>
                        <Button size="sm">Kelola Soal</Button>
                      </Link>

                      <form action={togglePublishPackageAction}>
                        <input
                          type="hidden"
                          name="package_id"
                          value={paket.id}
                        />
                        <input
                          type="hidden"
                          name="next_status"
                          value={String(!paket.is_published)}
                        />
                        <Button type="submit" variant="outline" size="sm">
                          {paket.is_published
                            ? "Jadikan Draft"
                            : "Publikasikan"}
                        </Button>
                      </form>

                      <form action={deletePackageAction}>
                        <input
                          type="hidden"
                          name="package_id"
                          value={paket.id}
                        />
                        <Button type="submit" variant="destructive" size="sm">
                          Hapus
                        </Button>
                      </form>
                    </div>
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

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat panel admin...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}