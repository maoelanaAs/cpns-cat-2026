export interface PassingGradeRule {
  label: string;
  twkMin: number | null;
  tiuMin: number | null;
  tkpMin: number | null;
  totalMin: number | null;
  ringkasan: string;
}

export const PASSING_GRADE_RULES: Record<string, PassingGradeRule> = {
  UMUM: {
    label: "Formasi Umum",
    twkMin: 65,
    tiuMin: 80,
    tkpMin: 166,
    totalMin: null,
    ringkasan: "TWK ≥ 65, TIU ≥ 80, TKP ≥ 166",
  },
  CUM_LAUDE: {
    label: "Cum Laude (Lulusan Terbaik)",
    twkMin: null,
    tiuMin: 85,
    tkpMin: null,
    totalMin: 311,
    ringkasan: "Total ≥ 311 dan TIU ≥ 85",
  },
  DIASPORA: {
    label: "Diaspora",
    twkMin: null,
    tiuMin: 85,
    tkpMin: null,
    totalMin: 311,
    ringkasan: "Total ≥ 311 dan TIU ≥ 85",
  },
  DISABILITAS: {
    label: "Penyandang Disabilitas",
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    ringkasan: "Total ≥ 286 dan TIU ≥ 60",
  },
  DISABILITAS_NETRA: {
    label: "Penyandang Disabilitas Netra",
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    ringkasan: "Total ≥ 286 dan TIU ≥ 60",
  },
  PAPUA: {
    label: "Putra/Putri Papua",
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    ringkasan: "Total ≥ 286 dan TIU ≥ 60",
  },
  DAERAH_TERTINGGAL: {
    label: "Putra/Putri Daerah Tertinggal",
    twkMin: null,
    tiuMin: 60,
    tkpMin: null,
    totalMin: 286,
    ringkasan: "Total ≥ 286 dan TIU ≥ 60",
  },
};

export function getPassingGradeRule(formasi: string): PassingGradeRule {
  return PASSING_GRADE_RULES[formasi] ?? PASSING_GRADE_RULES.UMUM;
}