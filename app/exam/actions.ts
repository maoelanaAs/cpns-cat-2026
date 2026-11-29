"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const VALID_FORMASI = new Set([
  "UMUM",
  "CUM_LAUDE",
  "DIASPORA",
  "DISABILITAS",
  "DISABILITAS_NETRA",
  "PAPUA",
  "DAERAH_TERTINGGAL",
]);

export async function startTryoutAction(formData: FormData) {
  const packageId = String(formData.get("package_id") ?? "").trim();
  const rawFormasi = String(formData.get("formasi") ?? "UMUM").trim();
  const formasi = VALID_FORMASI.has(rawFormasi) ? rawFormasi : "UMUM";

  if (!packageId) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: existingSession } = await supabase
    .from("tryout_sessions")
    .select("id")
    .eq("user_id", user.id)
    .eq("package_id", packageId)
    .eq("status", "berlangsung")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingSession?.id) {
    redirect(`/exam/${existingSession.id}`);
  }

  const { data: newSession, error } = await supabase
    .from("tryout_sessions")
    .insert({
      user_id: user.id,
      package_id: packageId,
      formasi,
      status: "berlangsung",
      skor_twk: 0,
      skor_tiu: 0,
      skor_tkp: 0,
      total_skor: 0,
      lulus_pg: false,
    })
    .select("id")
    .single();

  if (error || !newSession) {
    throw new Error(error?.message || "Gagal memulai sesi tryout.");
  }

  redirect(`/exam/${newSession.id}`);
}

export async function finishTryoutAction(
  sessionId: string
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