"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface AdminActionState {
  error?: string;
  success?: string;
}

const VALID_KATEGORI = new Set(["TWK", "TIU", "TKP"]);
const VALID_OPTION_KEYS = ["A", "B", "C", "D", "E"] as const;

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    redirect("/dashboard");
  }

  return { supabase, user };
}

interface RawImportQuestion {
  kategori?: unknown;
  sub_materi?: unknown;
  teks_soal?: unknown;
  gambar_url?: unknown;
  opsi?: unknown;
  kunci_jawaban?: unknown;
  pembahasan?: unknown;
  include_in_tryout?: unknown;
  is_active?: unknown;
}

function normalizeQuestionText(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

export async function importBankQuestionsAction(
  _prevState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const { supabase } = await requireAdmin();

  const rawJson = String(formData.get("json_payload") ?? "").trim();
  const defaultKategori = String(formData.get("default_kategori") ?? "")
    .trim()
    .toUpperCase();
  const defaultSubMateri = String(
    formData.get("default_sub_materi") ?? "",
  ).trim();
  const defaultIncludeTryout = formData.get("include_in_tryout") === "on";

  if (!rawJson) {
    return { error: "Data JSON soal tidak boleh kosong." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      error: `Format JSON tidak valid: ${
        err instanceof Error
          ? err.message
          : "Periksa tanda koma dan tanda kutip."
      }`,
    };
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return {
      error: "JSON harus berupa array ([ ... ]) yang berisi minimal 1 soal.",
    };
  }

  const preparedRows: {
    package_id: null;
    nomor_urut: null;
    kategori: string;
    sub_materi: string;
    teks_soal: string;
    gambar_url: string | null;
    opsi: { key: string; text: string }[];
    kunci_jawaban: Record<string, unknown>;
    pembahasan: string;
    is_active: boolean;
    include_in_tryout: boolean;
  }[] = [];

  const seenInBatch = new Set<string>();
  let skippedInBatch = 0;

  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i] as RawImportQuestion;
    const labelIdx = `Soal urutan ke-${i + 1}`;

    const kategori = (
      String(item.kategori ?? "").trim() || defaultKategori
    ).toUpperCase();
    if (!VALID_KATEGORI.has(kategori)) {
      return {
        error: `${labelIdx}: kategori harus TWK, TIU, atau TKP (bisa diisi di JSON atau lewat pilihan Kategori Default).`,
      };
    }

    const subMateri =
      String(item.sub_materi ?? "").trim() || defaultSubMateri || "Umum";

    const teksSoal = String(item.teks_soal ?? "").trim();
    if (!teksSoal) {
      return { error: `${labelIdx}: teks_soal tidak boleh kosong.` };
    }

    const dedupeKey = `${kategori}::${normalizeQuestionText(teksSoal)}`;
    if (seenInBatch.has(dedupeKey)) {
      skippedInBatch++;
      continue;
    }
    seenInBatch.add(dedupeKey);

    const gambarUrl = item.gambar_url
      ? String(item.gambar_url).trim() || null
      : null;

    if (!Array.isArray(item.opsi) || item.opsi.length !== 5) {
      return {
        error: `${labelIdx}: opsi harus berupa array berisi 5 pilihan (A–E).`,
      };
    }

    const cleanedOpsi: { key: string; text: string }[] = [];
    const foundKeys = new Set<string>();
    for (const opt of item.opsi) {
      const optObj = opt as { key?: unknown; text?: unknown; teks?: unknown };
      const k = String(optObj?.key ?? "")
        .trim()
        .toUpperCase();
      const t = String(optObj?.text ?? optObj?.teks ?? "").trim();
      if (
        !VALID_OPTION_KEYS.includes(k as (typeof VALID_OPTION_KEYS)[number])
      ) {
        return {
          error: `${labelIdx}: key opsi harus A, B, C, D, atau E.`,
        };
      }
      if (!t) {
        return {
          error: `${labelIdx}: teks pada opsi ${k} kosong.`,
        };
      }
      foundKeys.add(k);
      cleanedOpsi.push({ key: k, text: t });
    }

    if (foundKeys.size !== 5) {
      return {
        error: `${labelIdx}: opsi A, B, C, D, dan E harus lengkap tanpa duplikat.`,
      };
    }

    let normalizedKunci: Record<string, unknown>;
    if (kategori === "TWK" || kategori === "TIU") {
      let correctOpt = "";
      if (typeof item.kunci_jawaban === "string") {
        correctOpt = item.kunci_jawaban.trim().toUpperCase();
      } else if (item.kunci_jawaban && typeof item.kunci_jawaban === "object") {
        const obj = item.kunci_jawaban as Record<string, unknown>;
        correctOpt = String(
          obj.correct_option ??
            obj.jawaban_benar ??
            obj.answer ??
            obj.kunci ??
            "",
        )
          .trim()
          .toUpperCase();
      }

      if (
        !VALID_OPTION_KEYS.includes(
          correctOpt as (typeof VALID_OPTION_KEYS)[number],
        )
      ) {
        return {
          error: `${labelIdx}: untuk ${kategori}, kunci_jawaban harus berupa {"correct_option": "A".."E"} atau huruf "A".."E".`,
        };
      }
      normalizedKunci = { correct_option: correctOpt };
    } else {
      const rawKunci = item.kunci_jawaban as
        | { weights?: Record<string, unknown> }
        | Record<string, unknown>
        | undefined;
      const weightSource =
        rawKunci &&
        typeof rawKunci === "object" &&
        "weights" in rawKunci &&
        rawKunci.weights &&
        typeof rawKunci.weights === "object"
          ? (rawKunci.weights as Record<string, unknown>)
          : (rawKunci as Record<string, unknown> | undefined);

      if (!weightSource || typeof weightSource !== "object") {
        return {
          error: `${labelIdx}: untuk TKP, kunci_jawaban harus memiliki objek weights A–E (nilai 1–5).`,
        };
      }

      const cleanedWeights: Record<string, number> = {};
      for (const k of VALID_OPTION_KEYS) {
        const val = Number(weightSource[k] ?? weightSource[k.toLowerCase()]);
        if (!Number.isInteger(val) || val < 1 || val > 5) {
          return {
            error: `${labelIdx}: bobot TKP untuk opsi ${k} harus angka bulat 1–5.`,
          };
        }
        cleanedWeights[k] = val;
      }
      normalizedKunci = { weights: cleanedWeights };
    }

    const pembahasan =
      String(item.pembahasan ?? "").trim() || "Pembahasan belum ditambahkan.";

    const includeInTryout =
      typeof item.include_in_tryout === "boolean"
        ? item.include_in_tryout
        : defaultIncludeTryout;

    const isActive =
      typeof item.is_active === "boolean" ? item.is_active : true;

    preparedRows.push({
      package_id: null,
      nomor_urut: null,
      kategori,
      sub_materi: subMateri,
      teks_soal: teksSoal,
      gambar_url: gambarUrl,
      opsi: cleanedOpsi,
      kunci_jawaban: normalizedKunci,
      pembahasan,
      is_active: isActive,
      include_in_tryout: includeInTryout,
    });
  }

  // Cek duplikat terhadap soal yang sudah ada di database (bertahap per 100 teks)
  const existingKeys = new Set<string>();
  const CHUNK_SIZE = 100;
  for (let i = 0; i < preparedRows.length; i += CHUNK_SIZE) {
    const chunkTexts = preparedRows
      .slice(i, i + CHUNK_SIZE)
      .map((r) => r.teks_soal);

    const { data: existingRows, error: checkError } = await supabase
      .from("questions")
      .select("kategori, teks_soal")
      .in("teks_soal", chunkTexts);

    if (checkError) {
      return {
        error: `Gagal memeriksa duplikasi soal: ${checkError.message}`,
      };
    }

    for (const row of existingRows ?? []) {
      existingKeys.add(
        `${String(row.kategori).toUpperCase()}::${normalizeQuestionText(String(row.teks_soal))}`,
      );
    }
  }

  const rowsToInsert = preparedRows.filter(
    (r) =>
      !existingKeys.has(`${r.kategori}::${normalizeQuestionText(r.teks_soal)}`),
  );
  const skippedInDb = preparedRows.length - rowsToInsert.length;
  const totalSkipped = skippedInBatch + skippedInDb;

  if (rowsToInsert.length === 0) {
    return {
      error: `Tidak ada soal baru yang disimpan karena seluruh ${parsed.length} soal sudah ada di Bank Soal.`,
    };
  }

  // Insert bertahap per 100 baris agar stabil untuk file JSON besar
  for (let i = 0; i < rowsToInsert.length; i += CHUNK_SIZE) {
    const batch = rowsToInsert.slice(i, i + CHUNK_SIZE);
    const { error } = await supabase.from("questions").insert(batch);
    if (error) {
      return {
        error: `Gagal menyimpan batch soal ke database: ${error.message}`,
      };
    }
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");

  return {
    success:
      totalSkipped > 0
        ? `Berhasil mengimpor ${rowsToInsert.length} soal baru ke Bank Soal (${totalSkipped} soal duplikat dilewati).`
        : `Berhasil mengimpor ${rowsToInsert.length} soal baru ke Bank Soal.`,
  };
}

export async function toggleQuestionActiveAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const questionId = String(formData.get("question_id") ?? "");
  const nextActive = formData.get("next_active") === "true";

  if (!questionId) return;

  await supabase
    .from("questions")
    .update({ is_active: nextActive })
    .eq("id", questionId);

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function toggleQuestionTryoutAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const questionId = String(formData.get("question_id") ?? "");
  const nextInclude = formData.get("next_include") === "true";

  if (!questionId) return;

  await supabase
    .from("questions")
    .update({ include_in_tryout: nextInclude })
    .eq("id", questionId);

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function bulkToggleSubMateriTryoutAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const kategori = String(formData.get("kategori") ?? "")
    .trim()
    .toUpperCase();
  const subMateri = String(formData.get("sub_materi") ?? "").trim();
  const nextInclude = formData.get("next_include") === "true";

  if (!VALID_KATEGORI.has(kategori) || !subMateri) return;

  await supabase
    .from("questions")
    .update({ include_in_tryout: nextInclude })
    .eq("kategori", kategori)
    .eq("sub_materi", subMateri);

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function deleteBankQuestionAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const questionId = String(formData.get("question_id") ?? "");

  if (!questionId) return;

  await supabase.from("questions").delete().eq("id", questionId);

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}
