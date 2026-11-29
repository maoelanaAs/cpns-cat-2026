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

async function syncPackageQuestionCount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  packageId: string
) {
  const { count } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("package_id", packageId);

  await supabase
    .from("packages")
    .update({ jumlah_soal: count ?? 0 })
    .eq("id", packageId);
}

export async function createPackageAction(
  _prevState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { supabase } = await requireAdmin();

  const judul = String(formData.get("judul") ?? "").trim();
  const deskripsi = String(formData.get("deskripsi") ?? "").trim();
  const durasiMenit = Number(formData.get("durasi_menit") ?? 100);
  const isPublished = formData.get("is_published") === "on";

  if (!judul) {
    return { error: "Judul paket tryout wajib diisi." };
  }

  if (!Number.isInteger(durasiMenit) || durasiMenit < 1 || durasiMenit > 300) {
    return { error: "Durasi menit harus berupa angka antara 1 sampai 300." };
  }

  const { error } = await supabase.from("packages").insert({
    judul,
    deskripsi: deskripsi || null,
    durasi_menit: durasiMenit,
    jumlah_soal: 0,
    is_published: isPublished,
  });

  if (error) {
    return { error: `Gagal membuat paket: ${error.message}` };
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return { success: `Paket "${judul}" berhasil dibuat.` };
}

export async function togglePublishPackageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const packageId = String(formData.get("package_id") ?? "");
  const nextStatus = formData.get("next_status") === "true";

  if (!packageId) return;

  await supabase
    .from("packages")
    .update({ is_published: nextStatus })
    .eq("id", packageId);

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

export async function deletePackageAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const packageId = String(formData.get("package_id") ?? "");

  if (!packageId) return;

  await supabase.from("packages").delete().eq("id", packageId);

  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

interface RawImportQuestion {
  nomor_urut?: unknown;
  kategori?: unknown;
  sub_materi?: unknown;
  teks_soal?: unknown;
  gambar_url?: unknown;
  opsi?: unknown;
  kunci_jawaban?: unknown;
  pembahasan?: unknown;
}

export async function importQuestionsAction(
  _prevState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const { supabase } = await requireAdmin();

  const packageId = String(formData.get("package_id") ?? "").trim();
  const rawJson = String(formData.get("json_payload") ?? "").trim();

  if (!packageId) {
    return { error: "ID paket tidak valid." };
  }

  if (!rawJson) {
    return { error: "Data JSON soal tidak boleh kosong." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      error: `Format JSON tidak valid: ${
        err instanceof Error ? err.message : "Periksa tanda koma dan tanda kutip."
      }`,
    };
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return {
      error: "JSON harus berupa array ([ ... ]) yang berisi minimal 1 soal.",
    };
  }

  const rowsToUpsert: {
    package_id: string;
    nomor_urut: number;
    kategori: string;
    sub_materi: string;
    teks_soal: string;
    gambar_url: string | null;
    opsi: { key: string; text: string }[];
    kunci_jawaban: Record<string, unknown>;
    pembahasan: string;
  }[] = [];

  const seenNumbers = new Set<number>();

  for (let i = 0; i < parsed.length; i++) {
    const item = parsed[i] as RawImportQuestion;
    const labelIdx = `Soal urutan ke-${i + 1}`;

    const nomorUrut = Number(item.nomor_urut);
    if (!Number.isInteger(nomorUrut) || nomorUrut < 1) {
      return { error: `${labelIdx}: nomor_urut harus berupa bilangan bulat ≥ 1.` };
    }
    if (seenNumbers.has(nomorUrut)) {
      return {
        error: `${labelIdx}: nomor_urut ${nomorUrut} duplikat di dalam JSON.`,
      };
    }
    seenNumbers.add(nomorUrut);

    const kategori = String(item.kategori ?? "")
      .trim()
      .toUpperCase();
    if (!VALID_KATEGORI.has(kategori)) {
      return {
        error: `${labelIdx} (No. ${nomorUrut}): kategori harus TWK, TIU, atau TKP.`,
      };
    }

    const subMateri = String(item.sub_materi ?? "").trim() || "Umum";
    const teksSoal = String(item.teks_soal ?? "").trim();
    if (!teksSoal) {
      return {
        error: `${labelIdx} (No. ${nomorUrut}): teks_soal tidak boleh kosong.`,
      };
    }

    const gambarUrl = item.gambar_url
      ? String(item.gambar_url).trim()
      : null;

    if (!Array.isArray(item.opsi) || item.opsi.length !== 5) {
      return {
        error: `${labelIdx} (No. ${nomorUrut}): opsi harus berupa array berisi 5 pilihan (A–E).`,
      };
    }

    const cleanedOpsi: { key: string; text: string }[] = [];
    const foundKeys = new Set<string>();
    for (const opt of item.opsi) {
      const optObj = opt as { key?: unknown; text?: unknown };
      const k = String(optObj?.key ?? "")
        .trim()
        .toUpperCase();
      const t = String(optObj?.text ?? "").trim();
      if (!VALID_OPTION_KEYS.includes(k as (typeof VALID_OPTION_KEYS)[number])) {
        return {
          error: `${labelIdx} (No. ${nomorUrut}): key opsi harus A, B, C, D, atau E.`,
        };
      }
      if (!t) {
        return {
          error: `${labelIdx} (No. ${nomorUrut}): teks pada opsi ${k} kosong.`,
        };
      }
      foundKeys.add(k);
      cleanedOpsi.push({ key: k, text: t });
    }

    if (foundKeys.size !== 5) {
      return {
        error: `${labelIdx} (No. ${nomorUrut}): opsi A, B, C, D, dan E harus lengkap tanpa duplikat.`,
      };
    }

    // Validasi kunci_jawaban sesuai kategori
    let normalizedKunci: Record<string, unknown>;
    if (kategori === "TWK" || kategori === "TIU") {
      let correctOpt = "";
      if (typeof item.kunci_jawaban === "string") {
        correctOpt = item.kunci_jawaban.trim().toUpperCase();
      } else if (
        item.kunci_jawaban &&
        typeof item.kunci_jawaban === "object" &&
        "correct_option" in item.kunci_jawaban
      ) {
        correctOpt = String(
          (item.kunci_jawaban as { correct_option?: unknown }).correct_option ??
            ""
        )
          .trim()
          .toUpperCase();
      }

      if (
        !VALID_OPTION_KEYS.includes(
          correctOpt as (typeof VALID_OPTION_KEYS)[number]
        )
      ) {
        return {
          error: `${labelIdx} (No. ${nomorUrut}): untuk ${kategori}, kunci_jawaban harus berisi {"correct_option": "A".."E"} atau huruf "A".."E".`,
        };
      }
      normalizedKunci = { correct_option: correctOpt };
    } else {
      // TKP: wajib punya weights A-E bernilai 1-5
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
          error: `${labelIdx} (No. ${nomorUrut}): untuk TKP, kunci_jawaban harus memiliki objek weights A–E.`,
        };
      }

      const cleanedWeights: Record<string, number> = {};
      for (const k of VALID_OPTION_KEYS) {
        const val = Number(weightSource[k] ?? weightSource[k.toLowerCase()]);
        if (!Number.isInteger(val) || val < 1 || val > 5) {
          return {
            error: `${labelIdx} (No. ${nomorUrut}): bobot TKP untuk opsi ${k} harus angka bulat 1–5.`,
          };
        }
        cleanedWeights[k] = val;
      }
      normalizedKunci = { weights: cleanedWeights };
    }

    const pembahasan =
      String(item.pembahasan ?? "").trim() || "Pembahasan belum ditambahkan.";

    rowsToUpsert.push({
      package_id: packageId,
      nomor_urut: nomorUrut,
      kategori,
      sub_materi: subMateri,
      teks_soal: teksSoal,
      gambar_url: gambarUrl,
      opsi: cleanedOpsi,
      kunci_jawaban: normalizedKunci,
      pembahasan,
    });
  }

  const { error } = await supabase
    .from("questions")
    .upsert(rowsToUpsert, { onConflict: "package_id,nomor_urut" });

  if (error) {
    return { error: `Gagal menyimpan soal ke database: ${error.message}` };
  }

  await syncPackageQuestionCount(supabase, packageId);

  revalidatePath(`/admin/packages/${packageId}`);
  revalidatePath("/admin");
  revalidatePath("/dashboard");

  return {
    success: `Berhasil mengimpor ${rowsToUpsert.length} soal dan memperbarui jumlah soal paket.`,
  };
}

export async function deleteQuestionAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const questionId = String(formData.get("question_id") ?? "");
  const packageId = String(formData.get("package_id") ?? "");

  if (!questionId || !packageId) return;

  await supabase.from("questions").delete().eq("id", questionId);
  await syncPackageQuestionCount(supabase, packageId);

  revalidatePath(`/admin/packages/${packageId}`);
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}