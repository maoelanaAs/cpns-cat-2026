export type QuestionCategory = "TWK" | "TIU" | "TKP";

export type OptionKey = "A" | "B" | "C" | "D" | "E";

export type FormasiType = "UMUM" | "DISABILITAS_NETRA";

export type SessionStatus = "berlangsung" | "selesai";

export interface QuestionOption {
  key: OptionKey;
  text: string;
  image_url?: string | null;
}

/**
 * Data soal yang aman dikirim ke browser saat ujian berlangsung.
 * Sengaja TIDAK memuat kunci jawaban, bobot TKP, maupun pembahasan.
 */
export interface QuestionPublic {
  id: string;
  package_id: string;
  nomor_urut: number;
  kategori: QuestionCategory;
  sub_materi: string;
  teks_soal: string;
  gambar_url?: string | null;
  opsi: QuestionOption[];
}

/**
 * Struktur kunci jawaban (hanya diakses di sisi server atau saat review).
 * - TWK & TIU memakai `correct_option` (benar = 5, salah/kosong = 0)
 * - TKP memakai `weights` (setiap opsi A-E bernilai 1 s.d. 5)
 */
export interface QuestionAnswerKey {
  correct_option?: OptionKey;
  weights?: Record<OptionKey, number>;
}

/**
 * Data soal lengkap yang hanya dibuka setelah sesi ujian berstatus "selesai".
 */
export interface QuestionWithReview extends QuestionPublic {
  kunci_jawaban: QuestionAnswerKey;
  pembahasan: string;
}

export interface TryoutPackage {
  id: string;
  judul: string;
  deskripsi: string | null;
  durasi_menit: number;
  jumlah_soal: number;
  is_published: boolean;
  created_at: string;
}

export interface TryoutSessionSummary {
  id: string;
  user_id: string;
  package_id: string;
  formasi: FormasiType;
  waktu_mulai: string;
  waktu_selesai: string | null;
  status: SessionStatus;
  skor_twk: number;
  skor_tiu: number;
  skor_tkp: number;
  total_skor: number;
  lulus_pg: boolean;
}

export interface ScoreBreakdown {
  skorTwk: number;
  skorTiu: number;
  skorTkp: number;
  totalSkor: number;
  lulusTwk: boolean;
  lulusTiu: boolean;
  lulusTkp: boolean;
  lulusPg: boolean;
}