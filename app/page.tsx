import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const V2_FEATURES = [
  {
    badge: "Standar BKN",
    title: "Tryout SKD 110 Soal Acak",
    description:
      "Komposisi proporsional 30 TWK, 35 TIU, dan 45 TKP dari seluruh sub-materi bank soal lengkap dengan timer CAT dan evaluasi passing grade.",
  },
  {
    badge: "Belajar Cepat",
    title: "Latihan per Sub-Materi",
    description:
      "Pilih sub-materi spesifik (5, 10, 20, atau semua soal) dengan koreksi langsung, rincian bobot TKP 1–5, dan pembahasan instan tiap nomor.",
  },
  {
    badge: "Analitik Skor",
    title: "Statistik & Fokus Materi Lemah",
    description:
      "Pantau grafik tren 12 sesi terakhir, akurasi tiap subtes, serta rekomendasi otomatis sub-materi dengan persentase terendah untuk dilatih.",
  },
  {
    badge: "Gamifikasi",
    title: "Level, XP & Streak Harian",
    description:
      "Kumpulkan XP dari setiap sesi Tryout maupun Latihan, naikkan level penguasaan, dan jaga konsistensi belajar harian (WIB).",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-muted/30 px-4 py-12">
      <div className="mx-auto flex max-w-5xl flex-col items-center space-y-12">
        {/* HERO SECTION */}
        <section className="max-w-2xl space-y-5 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant="secondary" className="px-3 py-1">
              Simulasi CAT CPNS 2026 • v2.0
            </Badge>
            <Badge variant="outline" className="px-3 py-1">
              TWK • TIU • TKP
            </Badge>
          </div>

          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Latihan &amp; Simulasi CAT SKD CPNS 2026
          </h1>

          <p className="text-base text-muted-foreground sm:text-lg">
            Persiapkan seleksi ASN dengan simulasi ujian berbasis waktu standar
            BKN, latihan fokus per sub-materi dengan pembahasan instan, serta
            pelacakan progres otomatis.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/register">
              <Button size="lg">Daftar Gratis</Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg">
                Masuk Akun
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="ghost" size="lg">
                Ke Dashboard →
              </Button>
            </Link>
          </div>
        </section>

        {/* GRID 4 FITUR UTAMA v2.0 */}
        <section className="grid w-full gap-4 sm:grid-cols-2">
          {V2_FEATURES.map((item) => (
            <Card key={item.title}>
              <CardHeader className="pb-2">
                <div className="mb-1">
                  <Badge variant="outline" className="text-[11px]">
                    {item.badge}
                  </Badge>
                </div>
                <CardTitle className="text-lg">{item.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm leading-relaxed">
                  {item.description}
                </CardDescription>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </main>
  );
}
