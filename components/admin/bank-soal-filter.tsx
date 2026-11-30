"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface CatalogItem {
  kategori: string;
  sub_materi: string;
  total_aktif: number;
  total_tryout: number;
}

interface BankSoalFilterProps {
  catalog: CatalogItem[];
  currentKategori: string;
  currentSubMateri: string;
  currentStatus: string;
  currentQuery: string;
}

export function BankSoalFilter({
  catalog,
  currentKategori,
  currentSubMateri,
  currentStatus,
  currentQuery,
}: BankSoalFilterProps) {
  const router = useRouter();
  const [kategori, setKategori] = useState(currentKategori);
  const [subMateri, setSubMateri] = useState(currentSubMateri);
  const [status, setStatus] = useState(currentStatus);
  const [query, setQuery] = useState(currentQuery);

  const subMateriOptions = Array.from(
    new Set(
      catalog
        .filter((c) => !kategori || c.kategori === kategori)
        .map((c) => c.sub_materi)
    )
  ).sort((a, b) => a.localeCompare(b));

  function applyFilters(next: {
    kategori?: string;
    subMateri?: string;
    status?: string;
    query?: string;
  }) {
    const k = next.kategori ?? kategori;
    const s = next.subMateri ?? subMateri;
    const st = next.status ?? status;
    const q = next.query ?? query;

    const params = new URLSearchParams();
    if (k) params.set("kategori", k);
    if (s) params.set("sub_materi", s);
    if (st && st !== "semua") params.set("status", st);
    if (q.trim()) params.set("q", q.trim());

    const qs = params.toString();
    router.push(qs ? `/admin?${qs}` : "/admin");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    applyFilters({});
  }

  function handleReset() {
    setKategori("");
    setSubMateri("");
    setStatus("semua");
    setQuery("");
    router.push("/admin");
  }

  const hasActiveFilter =
    Boolean(currentKategori) ||
    Boolean(currentSubMateri) ||
    (currentStatus && currentStatus !== "semua") ||
    Boolean(currentQuery);

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-2.5 rounded-lg border bg-background p-3 sm:grid-cols-12"
    >
      <div className="sm:col-span-2">
        <select
          aria-label="Filter kategori"
          value={kategori}
          onChange={(e) => {
            const val = e.target.value;
            setKategori(val);
            setSubMateri("");
            applyFilters({ kategori: val, subMateri: "" });
          }}
          className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">Semua Kategori</option>
          <option value="TWK">TWK</option>
          <option value="TIU">TIU</option>
          <option value="TKP">TKP</option>
        </select>
      </div>

      <div className="sm:col-span-3">
        <select
          aria-label="Filter sub-materi"
          value={subMateri}
          onChange={(e) => {
            const val = e.target.value;
            setSubMateri(val);
            applyFilters({ subMateri: val });
          }}
          className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">Semua Sub-Materi</option>
          {subMateriOptions.map((sm) => (
            <option key={sm} value={sm}>
              {sm}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-3">
        <select
          aria-label="Filter status soal"
          value={status}
          onChange={(e) => {
            const val = e.target.value;
            setStatus(val);
            applyFilters({ status: val });
          }}
          className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="semua">Semua Status</option>
          <option value="tryout">Aktif + Masuk Tryout</option>
          <option value="latihan_only">Aktif (Khusus Latihan)</option>
          <option value="nonaktif">Nonaktif</option>
        </select>
      </div>

      <div className="flex gap-2 sm:col-span-4">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari teks soal..."
          className="h-9 text-sm"
        />
        <Button type="submit" size="sm" className="h-9 shrink-0">
          Cari
        </Button>
        {hasActiveFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 shrink-0"
            onClick={handleReset}
          >
            Reset
          </Button>
        )}
      </div>
    </form>
  );
}