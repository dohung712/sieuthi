-- @only-public
-- ST3 Hook "Before User Created" dùng chung mọi siêu thị (1 máy chủ, nhiều schema): cho tạo tài khoản khi email có quyền
-- ở BẤT KỲ siêu thị nào (public + st_*), hoặc tài khoản NV nv<mã>@thidua351.vn có trong danh sách NV của 1 siêu thị.
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  v_email text := lower(trim(coalesce(event->'user'->>'email', '')));
  v_code  text := substring(lower(trim(coalesce(event->'user'->>'email', ''))) from '^nv(.+)@thidua351\.vn$');
  s text; ok boolean;
begin
  if v_email = '__SUPER_EMAIL__' then return '{}'::jsonb; end if;
  for s in select n.nspname::text from pg_namespace n
           where (n.nspname = 'public' or n.nspname like 'st\_%') and to_regclass(quote_ident(n.nspname) || '.memberships') is not null loop
    execute format('select exists (select 1 from %I.memberships m where lower(m.email) = $1 and m.active)', s) into ok using v_email;
    if ok then return '{}'::jsonb; end if;
    if v_code is not null and to_regclass(quote_ident(s) || '.staff') is not null then
      execute format('select exists (select 1 from %I.staff x where lower(x.id) = $1)', s) into ok using v_code;
      if ok then return '{}'::jsonb; end if;
    end if;
  end loop;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403,
    'message', 'Email này chưa được cấp quyền ở siêu thị nào. Liên hệ Admin siêu thị để được thêm vào danh sách.'));
end;
$fn$;
revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant  execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;