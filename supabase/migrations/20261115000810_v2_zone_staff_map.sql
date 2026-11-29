-- D8: bộ phận đúng tên trong danh sách NV (TGDĐ), gắn đúng NV phụ trách từng khu vực (Hiếu + Linh, Trinh + Trang, Quỳnh Anh…),
-- QL đổi người trực vệ sinh trong lịch (clean_reassign).
do $$ begin
  if exists (select 1 from public.staff where dept = 'TGDĐ') and not exists (select 1 from public.staff where dept = 'Thế Giới Di Động') then
    update public.clean_zones set dept = 'TGDĐ' where dept = 'Thế Giới Di Động';
  end if;
end $$;

-- (Bản nhiều siêu thị: bỏ phần gắn NV phụ trách khu vực của siêu thị gốc — Admin siêu thị tự gán trong tool)

-- QL đổi người trực vệ sinh của 1 ngày (giữ ảnh đã nộp nếu có)
create or replace function public.clean_reassign(p_date date, p_staff text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.memberships; n int;
begin
  m := public._require_member();
  if m.role not in ('owner', 'manager') then raise exception 'Chỉ quản lý đổi được người trực vệ sinh.'; end if;
  if not exists (select 1 from public.staff where id = p_staff and not hidden) then raise exception 'Không tìm thấy nhân viên.'; end if;
  update public.cleaning set staff_id = p_staff, created_by = m.email where clean_date = p_date;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Ngày % chưa có ai đăng ký.', to_char(p_date, 'DD/MM'); end if;
  insert into public.audit_log(actor, action, target, details) values (m.email, 'CLEAN_REASSIGN', p_staff, jsonb_build_object('date', p_date));
  return jsonb_build_object('status', 'success', 'message', 'Đã đổi người trực vệ sinh ngày ' || to_char(p_date, 'DD/MM'));
end $$;
grant execute on function public.clean_reassign(date, text) to authenticated;
