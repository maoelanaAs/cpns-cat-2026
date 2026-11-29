-- ============================================================================
-- 04_ADMIN_RLS.SQL — Izin CRUD Panel Admin pada tabel packages & questions
-- ============================================================================

-- 1. Admin boleh mengelola penuh tabel packages (termasuk paket draft)
drop policy if exists "Admin dapat mengelola semua paket" on public.packages;
create policy "Admin dapat mengelola semua paket"
  on public.packages
  for all
  to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

-- 2. Admin boleh mengelola penuh tabel questions (insert, update, delete)
drop policy if exists "Admin dapat mengelola semua soal" on public.questions;
create policy "Admin dapat mengelola semua soal"
  on public.questions
  for all
  to authenticated
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');