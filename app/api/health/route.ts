import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      {
        status: "error",
        message:
          "Variabel .env.local belum terbaca. Pastikan nama variabel benar dan restart server.",
      },
      { status: 500 },
    );
  }

  try {
    // 1. Uji inisialisasi Supabase Server Client (@supabase/ssr + cookies)
    const supabase = await createClient();
    const { error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      return NextResponse.json(
        { status: "error", message: sessionError.message },
        { status: 500 },
      );
    }

    // 2. Uji koneksi jaringan & validitas Publishable Key ke Supabase Auth
    const pingResponse = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: {
        apikey: supabaseKey,
      },
      cache: "no-store",
    });

    if (!pingResponse.ok) {
      const detail = await pingResponse.text();
      return NextResponse.json(
        {
          status: "error",
          message: `Supabase menolak koneksi (HTTP ${pingResponse.status}): ${detail}`,
        },
        { status: pingResponse.status },
      );
    }

    return NextResponse.json({
      status: "ok",
      message: "Koneksi Next.js <-> Supabase berhasil!",
      projectUrl: supabaseUrl,
      sdkReady: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Gagal menghubungi server Supabase.",
      },
      { status: 500 },
    );
  }
}
