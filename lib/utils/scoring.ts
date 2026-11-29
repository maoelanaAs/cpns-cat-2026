import { SKD_2026_CONFIG } from "@/lib/constants/skd-2026";
import type {
  OptionKey,
  QuestionAnswerKey,
  QuestionCategory,
  ScoreBreakdown,
} from "@/types/exam";

/**
 * Menghitung poin untuk 1 butir soal sesuai aturan SKD CPNS 2026:
 * - TWK & TIU: benar = 5, salah/kosong = 0
 * - TKP: sesuai bobot opsi (1-5), kosong = 0
 */
export function calculateQuestionPoints(
  kategori: QuestionCategory,
  answerKey: QuestionAnswerKey,
  selectedOption: OptionKey | null | undefined
): number {
  if (!selectedOption) {
    return SKD_2026_CONFIG.poinSalahAtauKosong;
  }

  if (kategori === "TKP") {
    return answerKey.weights?.[selectedOption] ?? 0;
  }

  return selectedOption === answerKey.correct_option
    ? SKD_2026_CONFIG.poinBenarTwkTiu
    : SKD_2026_CONFIG.poinSalahAtauKosong;
}

/**
 * Mengevaluasi total skor dan status kelulusan Passing Grade (PG) Umum SKD 2026.
 * Ketiga subtes wajib memenuhi ambang batas masing-masing.
 */
export function evaluateSkdScore(
  skorTwk: number,
  skorTiu: number,
  skorTkp: number
): ScoreBreakdown {
  const lulusTwk = skorTwk >= SKD_2026_CONFIG.subtes.TWK.passingGradeUmum;
  const lulusTiu = skorTiu >= SKD_2026_CONFIG.subtes.TIU.passingGradeUmum;
  const lulusTkp = skorTkp >= SKD_2026_CONFIG.subtes.TKP.passingGradeUmum;

  return {
    skorTwk,
    skorTiu,
    skorTkp,
    totalSkor: skorTwk + skorTiu + skorTkp,
    lulusTwk,
    lulusTiu,
    lulusTkp,
    lulusPg: lulusTwk && lulusTiu && lulusTkp,
  };
}