"use client";

import { useActionState, useState } from "react";
import {
  importQuestionsAction,
  type AdminActionState,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const initialState: AdminActionState = {};

const SAMPLE_JSON = JSON.stringify(
  [
    {
      nomor_urut: 1,
      kategori: "TWK",
      sub_materi: "Nasionalisme",
      teks_soal:
        "Semangat persatuan dalam Sumpah Pemuda 28 Oktober 1928 terutama menegaskan komitmen bangsa Indonesia terhadap...",
      gambar_url: null,
      opsi: [
        { key: "A", text: "Kemerdekaan ekonomi daerah masing-masing" },
        { key: "B", text: "Satu tanah air, satu bangsa, dan satu bahasa persatuan" },
        { key: "C", text: "Pembentukan parlemen kolonial baru" },
        { key: "D", text: "Penghapusan seluruh bahasa daerah di Nusantara" },
        { key: "E", text: "Kerja sama militer dengan negara Eropa" },
      ],
      kunci_jawaban: { correct_option: "B" },
      pembahasan:
        "Sumpah Pemuda 28 Oktober 1928 berisi ikrar bertumpah darah satu (Indonesia), berbangsa satu (Indonesia), dan menjunjung bahasa persatuan (Bahasa Indonesia).",
    },
    {
      nomor_urut: 2,
      kategori: "TIU",
      sub_materi: "Numerik - Deret Angka",
      teks_soal: "Angka berikutnya dari deret 2, 5, 10, 17, 26, ... adalah...",
      gambar_url: null,
      opsi: [
        { key: "A", text: "35" },
        { key: "B", text: "36" },
        { key: "C", text: "37" },
        { key: "D", text: "38" },
        { key: "E", text: "39" },
      ],
      kunci_jawaban: { correct_option: "C" },
      pembahasan:
        "Pola selisih bertambah +3, +5, +7, +9, maka berikutnya +11. Jadi 26 + 11 = 37.",
    },
    {
      nomor_urut: 3,
      kategori: "TKP",
      sub_materi: "Profesionalisme",
      teks_soal:
        "Atasan memberikan tugas mendadak dengan tenggat singkat saat Anda sedang menyelesaikan laporan rutin. Sikap Anda adalah...",
      gambar_url: null,
      opsi: [
        { key: "A", text: "Menolak karena di luar jadwal kerja harian." },
        { key: "B", text: "Mengerjakannya namun meninggalkan laporan rutin begitu saja." },
        {
          key: "C",
          text: "Menyusun ulang skala prioritas, berkoordinasi dengan atasan soal estimasi waktu, dan menuntaskan keduanya.",
        },
        { key: "D", text: "Meminta rekan kerja lain menggantikan seluruh tugas Anda." },
        { key: "E", text: "Menunda tugas mendadak hingga laporan rutin selesai besok." },
      ],
      kunci_jawaban: {
        weights: { A: 1, B: 3, C: 5, D: 2, E: 4 },
      },
      pembahasan:
        "Profesionalisme ASN ditunjukkan dengan kemampuan manajemen prioritas, komunikasi terbuka kepada pimpinan, dan tanggung jawab menuntaskan pekerjaan.",
    },
  ],
  null,
  2
);

export function JsonImporter({ packageId }: { packageId: string }) {
  const [jsonText, setJsonText] = useState("");
  const [state, formAction, isPending] = useActionState(
    importQuestionsAction,
    initialState
  );

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setJsonText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="package_id" value={packageId} />

      {state.error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}

      {state.success && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
          {state.success}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor="json_payload">Tempel JSON Soal atau Pilih File .json</Label>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setJsonText(SAMPLE_JSON)}
          >
            Muat Contoh Format JSON
          </Button>
          <label className="cursor-pointer">
            <span className="inline-flex h-8 items-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted">
              Pilih File .json
            </span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
        </div>
      </div>

      <textarea
        id="json_payload"
        name="json_payload"
        rows={12}
        value={jsonText}
        onChange={(e) => setJsonText(e.target.value)}
        placeholder='Tempel array JSON soal di sini, misal: [{"nomor_urut": 1, "kategori": "TWK", ...}]'
        className="flex w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        required
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Tip: Nomor urut yang sudah ada di paket ini akan otomatis diperbarui
          (upsert).
        </p>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Mengimpor Soal..." : "Impor & Simpan Soal"}
        </Button>
      </div>
    </form>
  );
}