"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface AuthActionState {
  error?: string;
  message?: string;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email dan kata sandi wajib diisi." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      return { error: "Email atau kata sandi salah. Silakan periksa kembali." };
    }
    if (error.message.toLowerCase().includes("email not confirmed")) {
      return {
        error:
          "Email Anda belum dikonfirmasi. Cek kotak masuk email atau matikan opsi Confirm email di Supabase.",
      };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const namaLengkap = String(formData.get("nama_lengkap") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!namaLengkap || !email || !password) {
    return { error: "Nama lengkap, email, dan kata sandi wajib diisi." };
  }

  if (password.length < 6) {
    return { error: "Kata sandi minimal terdiri dari 6 karakter." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        nama_lengkap: namaLengkap,
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes("already registered")) {
      return { error: "Email ini sudah terdaftar. Silakan langsung masuk." };
    }
    return { error: error.message };
  }

  // Jika Confirm email di Supabase sedang aktif, session belum langsung terbuat
  if (!data.session) {
    return {
      message:
        "Pendaftaran berhasil! Silakan buka email Anda untuk konfirmasi sebelum masuk.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
