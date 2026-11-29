-- ST2 Bộ cài tự cấp quyền quản trị hệ thống cho email trong secret SUPER_EMAIL (đổi email → chạy lại Cài / cập nhật là xong).
-- Chỉ phiên SQL của bộ cài (session_user postgres, không có JWT) được qua; mọi tài khoản đăng nhập vẫn không tự cấp is_super được.
create or replace function public._memberships_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Bộ cài (chạy SQL trực tiếp bằng tài khoản postgres qua khoá quản trị của kho) được cấp quyền quản trị hệ thống cho email trong SUPER_EMAIL
  if session_user in ('postgres', 'supabase_admin') and coalesce(auth.role(), '') = '' then return coalesce(new, old); end if;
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
