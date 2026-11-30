"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface ExamActionState {
  error?: string;
}

const VALID_FORMASI = new Set([
  "UMUM",
  "CUM_LAUDE",
  "DIASPORA",
  "DISABILITAS",
  "DISABILITAS_NETRA",
  "PAPUA",
  "DAERAH_TERTINGGAL",
]);

const VALID_KATEGORI = new Set(["TWK", "TIU", "TKP"]);

export async function startTryoutSkdAction(
  _prevState: ExamActionState,
  formData: FormData,
): Promise<ExamActionState> {
  const rawFormasi = String(formData.get("formasi") ?? "UMUM")
    .trim()
    .toUpperCase();
  const formasi = VALID_FORMASI.has(rawFormasi) ? rawFormasi : "UMUM";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase.rpc("create_tryout_skd_session", {
    p_formasi: formasi,
  });

  if (error) {
    return { error: error.message };
  }

  const sessionId =
    data && typeof data === "object" && "session_id" in data
      ? String((data as { session_id: string }).session_id)
      : "";

  if (!sessionId) {
    return { error: "Gagal membuat sesi Tryout SKD. Silakan coba lagi." };
  }

  revalidatePath("/dashboard");
  redirect(`/exam/${sessionId}`);
}

export async function startPracticeAction(
  _prevState: ExamActionState,
  formData: FormData,
): Promise<ExamActionState> {
  const rawKategori = String(formData.get("kategori") ?? "")
    .trim()
    .toUpperCase();
  const rawSubMateri = String(formData.get("sub_materi") ?? "").trim();
  const rawLimit = Number.parseInt(String(formData.get("limit") ?? "10"), 10);

  if (!VALID_KATEGORI.has(rawKategori)) {
    return { error: "Kategori soal tidak valid." };
  }

  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 10;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase.rpc("create_practice_session", {
    p_kategori: rawKategori,
    p_sub_materi: rawSubMateri || null,
    p_limit: limit,
  });

  if (error) {
    return { error: error.message };
  }

  const sessionId =
    data && typeof data === "object" && "session_id" in data
      ? String((data as { session_id: string }).session_id)
      : "";

  if (!sessionId) {
    return { error: "Gagal membuat sesi latihan. Silakan coba lagi." };
  }

  revalidatePath("/dashboard");
  redirect(`/exam/${sessionId}`);
}

export async function finishTryoutAction(
  sessionId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase.rpc("submit_tryout_session", {
    p_session_id: sessionId,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard");
  redirect(`/exam/${sessionId}/result`);
}
