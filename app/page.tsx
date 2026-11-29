import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Header Proyek */}
        <header className="space-y-2 text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Fondasi Proyek — Fase 1
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Simulasi CAT SKD CPNS 2026
          </h1>
          <p className="text-slate-600">
            Pengujian integrasi Next.js App Router, Tailwind CSS, dan komponen
            shadcn/ui.
          </p>
        </header>

        {/* Pengujian Card & Progress */}
        <Card>
          <CardHeader>
            <CardTitle>Status Progres Fondasi Proyek</CardTitle>
            <CardDescription>
              Tahap 3 dari 8 pada Fase 1: Konfigurasi shadcn/ui selesai
              dipasang.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">
                Kemajuan Fase 1 (Setup &amp; Infrastruktur)
              </span>
              <span className="font-semibold text-slate-900">38%</span>
            </div>
            <Progress
              value={38}
              aria-label="Kemajuan Fase 1 sebesar 38 persen"
            />
          </CardContent>
          <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
            <p className="text-sm text-slate-500">
              Berikutnya: Membuat proyek Supabase (Tahap 4).
            </p>

            {/* Pengujian Dialog & Button */}
            <Dialog>
              <DialogTrigger asChild>
                <Button>Uji Modal Konfirmasi</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Komponen Dialog Berfungsi!</DialogTitle>
                  <DialogDescription>
                    Jendela konfirmasi ini nantinya akan digunakan saat peserta
                    memilih jenis formasi sebelum ujian atau saat mengonfirmasi
                    pengumpulan jawaban CAT.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Tutup</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardFooter>
        </Card>

        {/* Pengujian Tabs */}
        <Card>
          <CardHeader>
            <CardTitle>Pratinjau Struktur Subtes SKD 2026</CardTitle>
            <CardDescription>
              Klik tiap tab di bawah untuk memastikan komponen Tabs bekerja
              dengan lancar.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="twk" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="twk">TWK (30 Soal)</TabsTrigger>
                <TabsTrigger value="tiu">TIU (35 Soal)</TabsTrigger>
                <TabsTrigger value="tkp">TKP (45 Soal)</TabsTrigger>
              </TabsList>

              <TabsContent value="twk" className="mt-4 rounded-md border p-4">
                <h2 className="font-semibold">Tes Wawasan Kebangsaan (TWK)</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Terdiri dari 30 soal. Benar bernilai 5 poin, salah atau tidak
                  dijawab bernilai 0 poin (nilai maksimal 150).
                </p>
              </TabsContent>

              <TabsContent value="tiu" className="mt-4 rounded-md border p-4">
                <h2 className="font-semibold">Tes Intelegensia Umum (TIU)</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Terdiri dari 35 soal mencakup kemampuan verbal, numerik, dan
                  figural. Benar bernilai 5 poin, salah/kosong 0 poin (maksimal
                  175).
                </p>
              </TabsContent>

              <TabsContent value="tkp" className="mt-4 rounded-md border p-4">
                <h2 className="font-semibold">
                  Tes Karakteristik Pribadi (TKP)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Terdiri dari 45 soal dengan skala bobot nilai 1 hingga 5 pada
                  tiap opsi jawaban, dan 0 poin jika tidak dijawab (maksimal
                  225).
                </p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
