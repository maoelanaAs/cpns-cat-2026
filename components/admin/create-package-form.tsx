"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  createPackageAction,
  type AdminActionState,
} from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AdminActionState = {};

export function CreatePackageForm() {
  const [state, formAction, isPending] = useActionState(
    createPackageAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}

      {state.success && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
          {state.success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="judul">Judul Paket Tryout</Label>
          <Input
            id="judul"
            name="judul"
            placeholder="Contoh: Tryout SKD CPNS 2026 — Paket Penuh 01"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="durasi_menit">Durasi (Menit)</Label>
          <Input
            id="durasi_menit"
            name="durasi_menit"
            type="number"
            min={1}
            max={300}
            defaultValue={100}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="deskripsi">Deskripsi Singkat</Label>
        <textarea
          id="deskripsi"
          name="deskripsi"
          rows={2}
          placeholder="Contoh: Paket lengkap 110 soal (30 TWK, 35 TIU, 45 TKP) standar CAT BKN 2026."
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            name="is_published"
            className="h-4 w-4 rounded border-input"
          />
          Langsung publikasikan ke Dashboard Peserta
        </label>

        <Button type="submit" disabled={isPending}>
          {isPending ? "Menyimpan..." : "+ Buat Paket Baru"}
        </Button>
      </div>
    </form>
  );
}
