"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export interface ReviewQuestionItem {
  question_id: string;
  nomor_urut: number;
  kategori: "TWK" | "TIU" | "TKP";
  sub_materi: string;
  teks_soal: string;
  gambar_url: string | null;
  opsi: { key: string; text: string }[];
  jawaban_dipilih: string | null;
  ragu_ragu: boolean;
  poin_diperoleh: number;
  kunci_jawaban: string | null;
  bobot_opsi: Record<string, number>;
  pembahasan: string;
}

type FilterTab = "SEMUA" | "TWK" | "TIU" | "TKP" | "BELUM_MAKSIMAL";

export function ReviewList({ items }: { items: ReviewQuestionItem[] }) {
  const [activeFilter, setActiveFilter] = useState<FilterTab>("SEMUA");

  const filteredItems = useMemo(() => {
    switch (activeFilter) {
      case "TWK":
      case "TIU":
      case "TKP":
        return items.filter((item) => item.kategori === activeFilter);
      case "BELUM_MAKSIMAL":
        return items.filter((item) => item.poin_diperoleh < 5);
      default:
        return items;
    }
  }, [items, activeFilter]);

  const counts = useMemo(
    () => ({
      SEMUA: items.length,
      TWK: items.filter((i) => i.kategori === "TWK").length,
      TIU: items.filter((i) => i.kategori === "TIU").length,
      TKP: items.filter((i) => i.kategori === "TKP").length,
      BELUM_MAKSIMAL: items.filter((i) => i.poin_diperoleh < 5).length,
    }),
    [items]
  );

  const tabs: { key: FilterTab; label: string }[] = [
    { key: "SEMUA", label: `Semua (${counts.SEMUA})` },
    { key: "TWK", label: `TWK (${counts.TWK})` },
    { key: "TIU", label: `TIU (${counts.TIU})` },
    { key: "TKP", label: `TKP (${counts.TKP})` },
    {
      key: "BELUM_MAKSIMAL",
      label: `Salah / Belum Poin 5 (${counts.BELUM_MAKSIMAL})`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.key}
            type="button"
            size="sm"
            variant={activeFilter === tab.key ? "default" : "outline"}
            onClick={() => setActiveFilter(tab.key)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Tidak ada soal pada filter ini.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const isTkp = item.kategori === "TKP";
            const isMaxScore = item.poin_diperoleh === 5;
            const isUnanswered = !item.jawaban_dipilih;

            return (
              <Card key={item.question_id}>
                <CardHeader className="border-b pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>No. {item.nomor_urut}</Badge>
                      <Badge variant="secondary">{item.kategori}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {item.sub_materi}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {isUnanswered ? (
                        <Badge variant="outline">Tidak Dijawab (0 Poin)</Badge>
                      ) : isMaxScore ? (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-700">
                          +{item.poin_diperoleh} Poin{" "}
                          {isTkp ? "(Tertinggi)" : "(Benar)"}
                        </Badge>
                      ) : isTkp ? (
                        <Badge className="bg-amber-500 text-white hover:bg-amber-600">
                          +{item.poin_diperoleh} Poin (TKP)
                        </Badge>
                      ) : (
                        <Badge variant="destructive">0 Poin (Salah)</Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <p className="whitespace-pre-line text-sm leading-relaxed sm:text-base">
                    {item.teks_soal}
                  </p>

                  {item.gambar_url && (
                    <div className="overflow-hidden rounded-md border bg-background p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.gambar_url}
                        alt={`Gambar soal nomor ${item.nomor_urut}`}
                        className="mx-auto max-h-64 object-contain"
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    {item.opsi.map((opt) => {
                      const optPoin = item.bobot_opsi?.[opt.key] ?? 0;
                      const isBest =
                        item.kunci_jawaban === opt.key || optPoin === 5;
                      const isUserChoice = item.jawaban_dipilih === opt.key;

                      let boxClass = "border-border bg-background";
                      if (isBest) {
                        boxClass =
                          "border-emerald-600/60 bg-emerald-500/10 dark:border-emerald-500/50";
                      } else if (isUserChoice && !isTkp) {
                        boxClass =
                          "border-destructive/60 bg-destructive/10";
                      } else if (isUserChoice && isTkp) {
                        boxClass =
                          "border-amber-500/60 bg-amber-500/10";
                      }

                      return (
                        <div
                          key={opt.key}
                          className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm ${boxClass}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                isBest
                                  ? "bg-emerald-600 text-white"
                                  : isUserChoice
                                    ? isTkp
                                      ? "bg-amber-500 text-white"
                                      : "bg-destructive text-destructive-foreground"
                                    : "border border-border bg-muted text-foreground"
                              }`}
                            >
                              {opt.key}
                            </span>
                            <span className="leading-relaxed">{opt.text}</span>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                            {isUserChoice && (
                              <Badge variant="outline" className="text-[11px]">
                                Pilihan Anda
                              </Badge>
                            )}
                            {isTkp ? (
                              <Badge
                                variant={isBest ? "default" : "secondary"}
                                className={
                                  isBest
                                    ? "bg-emerald-600 text-[11px] text-white"
                                    : "text-[11px]"
                                }
                              >
                                {optPoin} Poin
                              </Badge>
                            ) : isBest ? (
                              <Badge className="bg-emerald-600 text-[11px] text-white">
                                Kunci (+5)
                              </Badge>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Kotak Pembahasan */}
                  <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">
                      Pembahasan
                    </p>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                      {item.pembahasan}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}