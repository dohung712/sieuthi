-- ST3 Nhiều siêu thị chung 1 máy chủ (30/11/2026): ảnh của mỗi siêu thị tách thư mục.
--   Siêu thị mặc định (schema public): ảnh ở gốc bucket, KHÔNG đọc / xoá được thư mục st_* của siêu thị khác.
--   Siêu thị khác (schema st_<mã>): chỉ thư mục st_<mã>/ — tên quyền có đuôi schema (trình cài tự đổi), không đè quyền siêu thị khác.
drop policy if exists thidua_v2_insert on storage.objects;
create policy thidua_v2_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'thidua-v2' and public.is_member() and __PATH_OK__);
drop policy if exists thidua_v2_select on storage.objects;
create policy thidua_v2_select on storage.objects for select to authenticated
  using (bucket_id in ('thidua-v2', 'thi-dua-media') and public.is_member() and __PATH_OK__);
drop policy if exists thidua_v2_delete on storage.objects;
create policy thidua_v2_delete on storage.objects for delete to authenticated
  using (bucket_id = 'thidua-v2' and public.is_manager() and __PATH_OK__);