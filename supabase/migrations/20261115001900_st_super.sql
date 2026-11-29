-- ST1 Quản trị hệ thống (nhiều siêu thị, 29/11/2026): __SUPER_EMAIL__ = người cài & cập nhật cho mọi siêu thị (memberships.is_super).
--   • Bật / tắt chức năng cho từng siêu thị: setting FEATURES = {"off": [mã chức năng…]} — CHỈ quản trị hệ thống ghi được (Admin siêu thị không tự bật)
--   • Đặt Admin cho siêu thị (super_set_admin): mỗi siêu thị đúng 1 Admin, Admin tạo QL / NV và quản lý dữ liệu riêng
alter table public.memberships add column if not exists is_super boolean not null default false;
select set_config('app.claim_admin', '1', true);   -- lệnh cài (không phải tài khoản Admin) được qua bộ chặn sửa quyền
update public.memberships set is_super = true, role = 'owner', active = true where email = '__SUPER_EMAIL__';

create or replace function public.is_super() returns boolean
language sql stable security definer set search_path = '' as $$ select coalesce((public.app_member()).is_super, false) $$;

-- Quản trị hệ thống được cấp / sửa quyền như Admin (để tạo tài khoản Admin siêu thị lúc bàn giao)
create or replace function public._memberships_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or coalesce(current_setting('app.claim_admin', true), '') = '1' or public.is_super() then
    if tg_op <> 'DELETE' and new.is_super and (tg_op = 'INSERT' or not old.is_super) and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Không cấp quyền quản trị hệ thống từ tool.'; end if;
    return coalesce(new, old);
  end if;
  if tg_op <> 'DELETE' and new.is_super is distinct from (case when tg_op = 'UPDATE' then old.is_super else false end) then raise exception 'Không sửa quyền quản trị hệ thống.'; end if;
  if tg_op = 'DELETE' and old.is_super then raise exception 'Không xoá tài khoản quản trị hệ thống.'; end if;
  if public.is_admin() then
    if tg_op = 'UPDATE' and old.is_admin and (not new.is_admin or not new.active or new.role <> 'owner') then raise exception 'Không tự gỡ quyền Admin được.'; end if;
    if tg_op = 'DELETE' and old.is_admin then raise exception 'Không xoá tài khoản Admin được.'; end if;
    if tg_op <> 'DELETE' and new.is_admin and (tg_op = 'INSERT' or not old.is_admin) then raise exception 'Chỉ có 1 Admin.'; end if;
    if tg_op <> 'DELETE' and new.is_super then raise exception 'Không sửa quyền quản trị hệ thống.'; end if;
    return coalesce(new, old);
  end if;
  if (tg_op <> 'INSERT' and (old.role in ('owner', 'manager') or old.is_admin))
     or (tg_op <> 'DELETE' and (new.role in ('owner', 'manager') or new.is_admin)) then
    raise exception 'Chỉ Admin được cấp / sửa quyền Quản lý.';
  end if;
  return coalesce(new, old);
end $$;

-- Đặt Admin siêu thị (chuyển quyền Admin sang email khác — tài khoản phải có sẵn trong danh sách, quyền chủ quản)
create or replace function public.super_set_admin(p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.is_super() then raise exception 'Chỉ quản trị hệ thống.'; end if;
  if not exists (select 1 from public.memberships where email = v) then
    insert into public.memberships(email, role, active) values (v, 'owner', true);
  end if;
  update public.memberships set is_admin = false where is_admin and email <> v;
  update public.memberships set role = 'owner', active = true, is_admin = true where email = v;
  insert into public.audit_log(actor, action, target, details) values ((public.app_member()).email, 'SET_ADMIN', v, '{}'::jsonb);
  return jsonb_build_object('status', 'success', 'message', 'Đã đặt Admin siêu thị: ' || v || ' — người này đăng nhập (hoặc đặt mật khẩu qua email) là quản lý được siêu thị.');
end $$;

-- Bật / tắt chức năng
insert into public.settings(key, value) values ('FEATURES', '{"off": []}'::jsonb) on conflict (key) do nothing;
create or replace function public._settings_super_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or public.is_super() then return coalesce(new, old); end if;
  if coalesce(new.key, old.key) in ('FEATURES', 'ST_INFO') then raise exception 'Chỉ quản trị hệ thống được đổi mục này.'; end if;
  return coalesce(new, old);
end $$;
drop trigger if exists settings_super_guard on public.settings;
create trigger settings_super_guard before insert or update or delete on public.settings for each row execute function public._settings_super_guard();

create or replace function public.features_set(p_off text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super() then raise exception 'Chỉ quản trị hệ thống.'; end if;
  insert into public.settings(key, value, updated_by) values ('FEATURES', jsonb_build_object('off', to_jsonb(coalesce(p_off, '{}'))), (public.app_member()).email)
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  return jsonb_build_object('status', 'success', 'message', 'Đã lưu chức năng cho siêu thị');
end $$;

revoke execute on function public.is_super(), public.super_set_admin(text), public.features_set(text[]), public._settings_super_guard() from public, anon;
grant execute on function public.is_super(), public.super_set_admin(text), public.features_set(text[]) to authenticated;
