import type { FormasiType, QuestionCategory } from "@/types/exam";

export const SKD_2026_CONFIG = {
  totalSoal: 110,
  nilaiMaksimal: 550,
  poinBenarTwkTiu: 5,
  poinSalahAtauKosong: 0,
  durasiMenit: {
    UMUM: 100,
    DISABILITAS_NETRA: 130,
  } satisfies Record<FormasiType, number>,
  subtes: {
    TWK: {
      nama: "Tes Wawasan Kebangsaan",
      jumlahSoal: 30,
      nilaiMaksimal: 150,
      passingGradeUmum: 65,
      materi: [
        "Nasionalisme",
        "Integritas",
        "Bela Negara",
        "Empat Konsensus Kebangsaan",
        "Bahasa Indonesia",
      ],
    },
    TIU: {
      nama: "Tes Intelegensia Umum",
      jumlahSoal: 35,
      nilaiMaksimal: 175,
      passingGradeUmum: 80,
      materi: [
        "Verbal - Silogisme",
        "Verbal - Penalaran Induktif",
        "Verbal - Penalaran Analitis",
        "Numerik - Berhitung",
        "Numerik - Deret Angka",
        "Numerik - Perbandingan Kuantitatif",
        "Numerik - Soal Cerita",
        "Figural - Serial",
        "Figural - Analogi",
        "Figural - Penalaran Matriks",
      ],
    },
    TKP: {
      nama: "Tes Karakteristik Pribadi",
      jumlahSoal: 45,
      nilaiMaksimal: 225,
      passingGradeUmum: 166,
      materi: [
        "Pelayanan Publik",
        "Jejaring Kerja",
        "Sosial Budaya",
        "Adaptasi Terhadap Perkembangan TIK",
        "Profesionalisme",
        "Antiradikalisme",
      ],
    },
  } satisfies Record<
    QuestionCategory,
    {
      nama: string;
      jumlahSoal: number;
      nilaiMaksimal: number;
      passingGradeUmum: number;
      materi: string[];
    }
  >,
} as const;