-- D37 OFF có điều kiện + xếp ca học theo lịch cũ (29/11/2026, chủ quản chốt):
--   • NV đăng ký OFF phải tick "Đã gửi báo cáo nội bộ (BCNB) xin OFF". Chưa gửi BCNB → có đăng ký cũng KHÔNG xếp OFF.
--   • Đã gửi BCNB + đang top thi đua (🏅 Điểm) HOẶC top doanh thu trong siêu thị (TGDĐ 933 top 2, Topzone 10341 top 3;
--     tính lũy kế từ ngày 1 của tháng HOẶC theo tuần hiện tại T2–T5) → tool tự xếp OFF.
--   • Đã gửi BCNB nhưng chưa top → QL duyệt từng trường hợp (busy.off_ok: null = chờ, true = cho OFF, false = không).
--   Xét top làm ở trang 🤖 Xếp ca (QL, score_board); số top lưu ở XEPCA_CFG.stores[].off_top.
alter table public.busy add column if not exists bcnb boolean not null default false;
alter table public.busy add column if not exists off_ok boolean;
alter table public.busy add column if not exists off_by text;
alter table public.busy add column if not exists off_at timestamptz;

-- Đổi loại đăng ký (OFF ↔ bận / xoá) thì bỏ trạng thái BCNB / duyệt cũ
create or replace function public._busy_reset_off() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.type is distinct from old.type then new.bcnb := false; new.off_ok := null; new.off_by := null; new.off_at := null; end if;
  return new;
end $$;
drop trigger if exists busy_reset_off on public.busy;
create trigger busy_reset_off before update on public.busy for each row execute function public._busy_reset_off();

-- NV tick / bỏ tick "Đã gửi BCNB xin OFF" cho ngày OFF của mình (QL làm hộ được). Đổi BCNB thì QL xét lại.
create or replace function public.busy_bcnb(p_staff text, p_date date, p_bcnb boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.memberships; b public.busy;
begin
  m := public._member_for_staff(p_staff);
  if m.role = 'employee' and p_date < public.vn_today() then raise exception 'Không sửa được ngày đã qua.'; end if;
  select * into b from public.busy where staff_id = p_staff and busy_date = p_date;
  if b.id is null or b.type <> 'OFF' then raise exception 'Ngày này chưa đăng ký OFF.'; end if;
  update public.busy set bcnb = coalesce(p_bcnb, false), off_ok = case when m.role = 'employee' then null else off_ok end
   where id = b.id;
  return jsonb_build_object('status', 'success', 'message',
    case when p_bcnb then 'Đã ghi nhận đã gửi BCNB xin OFF ngày ' else 'Đã bỏ đánh dấu BCNB ngày ' end || to_char(p_date, 'DD/MM'));
end $$;

-- QL duyệt OFF cho NV đã gửi BCNB nhưng chưa top: p_ok = true (cho OFF) / false (không) / null (xét lại)
create or replace function public.busy_off_decide(p_staff text, p_date date, p_ok boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare m public.memberships; b public.busy;
begin
  m := public._job_mgr();
  if not public.can_see_staff(p_staff) then raise exception 'Không có quyền với nhân viên này.'; end if;
  select * into b from public.busy where staff_id = p_staff and busy_date = p_date;
  if b.id is null or b.type <> 'OFF' then raise exception 'Ngày này NV chưa đăng ký OFF.'; end if;
  update public.busy set off_ok = p_ok, off_by = m.email, off_at = now() where id = b.id;
  insert into public.audit_log(actor, action, target, details)
  values (m.email, 'OFF_DECIDE', p_staff, jsonb_build_object('date', p_date, 'ok', p_ok));
  return jsonb_build_object('status', 'success', 'message',
    case when p_ok then '✅ Đã cho OFF ' when p_ok = false then '⛔ Không cho OFF ' else 'Đã chuyển về chờ xét ' end || to_char(p_date, 'DD/MM'));
end $$;

revoke execute on function public._busy_reset_off() from public, anon, authenticated;
revoke execute on function public.busy_bcnb(text, date, boolean), public.busy_off_decide(text, date, boolean) from public, anon;
grant execute on function public.busy_bcnb(text, date, boolean), public.busy_off_decide(text, date, boolean) to authenticated;

-- Số top được tự xếp OFF: 933 top 2 · 10341 top 3 (chỉ đặt khi chưa có)
update public.settings s set value = jsonb_set(s.value, '{stores}', (
    select coalesce(jsonb_agg(case when st ? 'off_top' then st
             else st || jsonb_build_object('off_top', 2) end order by i), '[]'::jsonb)
      from jsonb_array_elements(s.value -> 'stores') with ordinality t(st, i))), updated_at = now()
 where s.key = 'XEPCA_CFG' and jsonb_typeof(s.value -> 'stores') = 'array';

