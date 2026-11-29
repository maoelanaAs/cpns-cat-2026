import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 text-center">
      <div className="max-w-xl space-y-6">
        <Badge variant="secondary" className="px-3 py-1">
          Standar SKD CPNS 2026 • TWK, TIU &amp; TKP
        </Badge>

        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Simulasi CAT CPNS 2026
        </h1>

        <p className="text-base text-muted-foreground sm:text-lg">
          Latihan ujian Computer Assisted Test dengan timer otomatis, navigasi
          soal ala BKN, penilaian bobot TKP 1–5 di server, dan evaluasi ambang
          batas resmi.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button asChild size="lg">
            <Link href="/register">Daftar Gratis</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/login">Masuk Akun</Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/dashboard">Ke Dashboard</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}