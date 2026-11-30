"use client";

import { useActionState, useState } from "react";
import {
  importBankQuestionsAction,
  type AdminActionState,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AdminActionState = {};

const SAMPLE_BANK_JSON = JSON.stringify(
  [
    {
      kategori: "TWK",
      sub_materi: "Empat Konsensus Kebangsaan",
      teks_soal:
        "Kedudukan Pancasila sebagai dasar negara Republik Indonesia tercantum secara resmi dalam...",
      gambar_url: null,
      opsi: [
        { key: "A", text: "Batang Tubuh UUD NRI Tahun 1945 Pasal 1" },
        { key: "B", text: "Pembukaan UUD NRI Tahun 1945 Alinea Keempat" },
        { key: "C", text: "Ketetapan MPR Nomor XVIII/MPR/1998" },
        { key: "D", text: "Teks Proklamasi Kemerdekaan 17 Agustus 1945" },
        { key: "E", text: "Piagam Jakarta 22 Juni 1945" },
      ],
      kunci_jawaban: { correct_option: "B" },
      pembahasan:
        "Rumusan resmi Pancasila sebagai dasar negara Republik Indonesia tercantum pada Alinea Keempat Pembukaan UUD NRI Tahun 1945.",
    },
    {
      kategori: "TWK",
      sub_materi: "Integritas",
      teks_soal:
        "Seorang ASN mengetahui rekan kerjanya menerima gratifikasi dari vendor pengadaan barang agar memenangkan tender. Sikap yang paling mencerminkan nilai integritas adalah...",
      gambar_url: null,
      opsi: [
        {
          key: "A",
          text: "Membiarkannya karena bukan merupakan tanggung jawab bidang kerjanya",
        },
        {
          key: "B",
          text: "Menegur secara halus namun tidak melaporkan demi menjaga keharmonisan tim",
        },
        {
          key: "C",
          text: "Melaporkan dugaan pelanggaran melalui saluran pengaduan resmi instansi disertai bukti objektif",
        },
        {
          key: "D",
          text: "Mengumumkan kasus tersebut di media sosial agar cepat viral dan ditindak",
        },
        {
          key: "E",
          text: "Meminta bagian agar bersedia merahasiakan tindakan tersebut",
        },
      ],
      kunci_jawaban: { correct_option: "C" },
      pembahasan:
        "Integritas ASN menuntut keberanian bersikap jujur, menolak korupsi/gratifikasi, dan menempuh mekanisme pelaporan resmi (whistleblowing system) secara profesional.",
    },
    {
      kategori: "TWK",
      sub_materi: "Bahasa Indonesia",
      teks_soal:
        "Penulisan kalimat berikut yang sesuai dengan kaidah Ejaan Bahasa Indonesia yang Disempurnakan (EYD V) adalah...",
      gambar_url: null,
      opsi: [
        {
          key: "A",
          text: "Para peserta ujian diharap membawa kartu identitas, alat tulis, dan materai.",
        },
        {
          key: "B",
          text: "Aktivitas pendaftaran CPNS dilakukan secara daring di portal resmi pemerintah.",
        },
        {
          key: "C",
          text: "Jadwal pelaksanaan seleksi sudah di rubah menjadi minggu depan.",
        },
        {
          key: "D",
          text: "Seluruh dokumen persyaratan harus diupload sebelum pukul 23.59 WIB.",
        },
        {
          key: "E",
          text: "Panitia menghimbau agar peserta datang lebih awal ke lokasi tes.",
        },
      ],
      kunci_jawaban: { correct_option: "B" },
      pembahasan:
        "Opsi B memakai kata baku (aktivitas, daring) dan kata depan yang tepat (di portal). Pada opsi lain terdapat bentuk tidak baku: materai (meterai), di rubah (diubah), diupload (diunggah), dan menghimbau (mengimbau).",
    },
    {
      kategori: "TIU",
      sub_materi: "Baris dan Deret",
      teks_soal:
        "Tentukan angka selanjutnya dari deret berikut: 3, 6, 11, 18, 27, ...",
      gambar_url: null,
      opsi: [
        { key: "A", text: "34" },
        { key: "B", text: "36" },
        { key: "C", text: "38" },
        { key: "D", text: "40" },
        { key: "E", text: "42" },
      ],
      kunci_jawaban: { correct_option: "C" },
      pembahasan:
        "Pola selisih antarangka bertambah dengan bilangan ganjil berurutan: +3, +5, +7, +9, sehingga langkah berikutnya +11. Maka 27 + 11 = 38.",
    },
    {
      kategori: "TIU",
      sub_materi: "Penalaran Logis",
      teks_soal:
        "Semua peserta yang lulus SKD memenuhi nilai ambang batas. Sebagian pelamar formasi Analis Kebijakan tidak memenuhi nilai ambang batas. Kesimpulan yang paling tepat adalah...",
      gambar_url: null,
      opsi: [
        {
          key: "A",
          text: "Semua pelamar formasi Analis Kebijakan tidak lulus SKD.",
        },
        {
          key: "B",
          text: "Sebagian pelamar formasi Analis Kebijakan tidak lulus SKD.",
        },
        {
          key: "C",
          text: "Semua peserta yang memenuhi nilai ambang batas adalah pelamar Analis Kebijakan.",
        },
        {
          key: "D",
          text: "Tidak ada pelamar formasi Analis Kebijakan yang lulus SKD.",
        },
        {
          key: "E",
          text: "Sebagian peserta yang lulus SKD tidak memenuhi nilai ambang batas.",
        },
      ],
      kunci_jawaban: { correct_option: "B" },
      pembahasan:
        "Berdasarkan modus tollens: jika lulus SKD maka memenuhi ambang batas. Karena sebagian pelamar tidak memenuhi ambang batas, maka sebagian pelamar tersebut tidak lulus SKD.",
    },
    {
      kategori: "TIU",
      sub_materi: "Matematika Dasar",
      teks_soal:
        "Jika x = 25% dari 80 dan y = 1/3 dari 66, maka hubungan antara x dan y yang tepat adalah...",
      gambar_url: null,
      opsi: [
        { key: "A", text: "x > y" },
        { key: "B", text: "x < y" },
        { key: "C", text: "x = y" },
        { key: "D", text: "x = 2y" },
        { key: "E", text: "Hubungan x dan y tidak dapat ditentukan" },
      ],
      kunci_jawaban: { correct_option: "B" },
      pembahasan:
        "Nilai x = (25/100) × 80 = 20, sedangkan y = (1/3) × 66 = 22. Karena 20 lebih kecil dari 22, maka x < y.",
    },
    {
      kategori: "TKP",
      sub_materi: "Pelayanan Publik",
      teks_soal:
        "Saat jam istirahat baru dimulai, datang seorang warga lanjut usia dari daerah terpencil yang kesulitan mengurus berkas layanan karena belum memahami alur antrean. Tindakan yang paling tepat Anda lakukan adalah...",
      gambar_url: null,
      opsi: [
        {
          key: "A",
          text: "Menjelaskan dengan ramah bahwa loket sedang istirahat dan memintanya menunggu hingga jam buka kembali.",
        },
        {
          key: "B",
          text: "Membantu mengarahkan alur dan memeriksa kelengkapan berkasnya dengan ramah agar prosesnya cepat, atau melayaninya jika memungkinkan.",
        },
        {
          key: "C",
          text: "Meminta petugas keamanan untuk membantunya sementara Anda tetap beristirahat.",
        },
        {
          key: "D",
          text: "Menunjukkan papan informasi alur pelayanan agar ia membacanya sendiri.",
        },
        {
          key: "E",
          text: "Meminta rekan kerja lain yang masih di ruangan untuk segera melayani warga tersebut.",
        },
      ],
      kunci_jawaban: { weights: { A: 3, B: 5, C: 2, D: 1, E: 4 } },
      pembahasan:
        "Pelayanan publik tertinggi ditunjukkan oleh empati, responsif, dan solusi nyata bagi kelompok rentan (lansia) dengan tetap ramah. Opsi B bernilai 5 poin.",
    },
    {
      kategori: "TKP",
      sub_materi: "Adaptasi Terhadap Perkembangan TIK",
      teks_soal:
        "Instansi Anda baru meluncurkan aplikasi persuratan digital untuk menggantikan sistem manual, namun sebagian pegawai senior mengeluh kesulitan menggunakannya. Sebagai pegawai yang lebih cepat memahami sistem tersebut, sikap Anda adalah...",
      gambar_url: null,
      opsi: [
        {
          key: "A",
          text: "Fokus menyelesaikan pekerjaan sendiri dengan aplikasi baru agar target pribadi tercapai.",
        },
        {
          key: "B",
          text: "Menunggu bagian IT mengadakan pelatihan resmi untuk para pegawai senior.",
        },
        {
          key: "C",
          text: "Mengusulkan agar sistem manual tetap dipertahankan berdampingan dengan sistem digital.",
        },
        {
          key: "D",
          text: "Berinisiatif membuat panduan singkat bergambar dan meluangkan waktu mendampingi rekan senior berlatih.",
        },
        {
          key: "E",
          text: "Membantu menginputkan dokumen milik rekan senior setiap kali mereka meminta tolong.",
        },
      ],
      kunci_jawaban: { weights: { A: 2, B: 3, C: 1, D: 5, E: 4 } },
      pembahasan:
        "Adaptasi TIK yang unggul mendorong transfer pengetahuan dan kemandirian tim, bukan sekadar mengerjakan sendiri. Opsi D bernilai 5 poin.",
    },
    {
      kategori: "TKP",
      sub_materi: "Antiradikalisme",
      teks_soal:
        "Di grup pesan singkat lingkungan tempat tinggal, seseorang membagikan artikel provokatif yang mengajak menolak aturan negara dan memicu kebencian terhadap kelompok tertentu. Sikap yang paling tepat Anda tunjukkan adalah...",
      gambar_url: null,
      opsi: [
        {
          key: "A",
          text: "Langsung keluar dari grup tanpa memberikan tanggapan apa pun.",
        },
        {
          key: "B",
          text: "Membalas dengan nada keras agar pengirim merasa jera di depan anggota grup lain.",
        },
        {
          key: "C",
          text: "Mengklarifikasi dengan data objektif secara santun, mengingatkan pentingnya persatuan, dan berkoordinasi dengan admin grup menjaga kondusivitas.",
        },
        {
          key: "D",
          text: "Mendiamkan pesan tersebut agar tidak memperpanjang perdebatan di grup.",
        },
        {
          key: "E",
          text: "Menghubungi admin grup secara pribadi untuk meminta pesan tersebut dihapus tanpa berkomentar.",
        },
      ],
      kunci_jawaban: { weights: { A: 2, B: 1, C: 5, D: 3, E: 4 } },
      pembahasan:
        "Sikap antiradikalisme ideal adalah aktif meluruskan narasi kebencian secara tenang, objektif, dan solutif sambil menjaga kerukunan sosial. Opsi C bernilai 5 poin.",
    },
  ],
  null,
  2,
);

export function JsonImporter() {
  const [jsonText, setJsonText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [state, formAction, isPending] = useActionState(
    importBankQuestionsAction,
    initialState,
  );

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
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

      {/* Opsi Default Batch Impor */}
      <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="default_kategori" className="text-xs">
            Kategori Default (Opsional)
          </Label>
          <select
            id="default_kategori"
            name="default_kategori"
            defaultValue=""
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Ikuti isi JSON</option>
            <option value="TWK">TWK</option>
            <option value="TIU">TIU</option>
            <option value="TKP">TKP</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="default_sub_materi" className="text-xs">
            Sub-Materi Default (Opsional)
          </Label>
          <Input
            id="default_sub_materi"
            name="default_sub_materi"
            placeholder="Misal: Baris dan Deret"
            className="h-9 text-sm"
          />
        </div>

        <div className="flex items-end pb-1.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              name="include_in_tryout"
              defaultChecked
              className="h-4 w-4 rounded border-input accent-primary"
            />
            <span>Ikutkan ke Tryout SKD Acak</span>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor="json_payload">
          Tempel Array JSON Soal atau Pilih File .json
          {fileName && (
            <span className="ml-2 font-normal text-muted-foreground">
              ({fileName})
            </span>
          )}
        </Label>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setJsonText(SAMPLE_BANK_JSON);
              setFileName("contoh-9-soal-skd.json");
            }}
          >
            Muat Contoh 9 Soal Uji Coba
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
        rows={11}
        value={jsonText}
        onChange={(e) => setJsonText(e.target.value)}
        placeholder='Tempel array JSON soal di sini (tanpa nomor_urut), misal: [{"kategori":"TIU","sub_materi":"Baris dan Deret","teks_soal":"...","opsi":[...],"kunci_jawaban":{"correct_option":"C"},"pembahasan":"..."}]'
        className="flex w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        required
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Format v2.0 tidak memerlukan <code>nomor_urut</code>. Soal dengan teks
          identik akan dilewati otomatis.
        </p>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Mengimpor ke Bank Soal..." : "Impor ke Bank Soal"}
        </Button>
      </div>
    </form>
  );
}
