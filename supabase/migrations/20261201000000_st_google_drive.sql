-- ST5 Nối Google Drive bằng Gmail (OAuth): trạng thái cho trang Cài đặt — DRIVE = đã nối (Gmail hoặc Apps Script cũ), GOOGLE = đã nối bằng Gmail.
-- Token Google chỉ máy chủ đọc (private_settings GOOGLE_REFRESH_TOKEN, không nằm trong danh sách set_private_setting).
create or replace function public.private_setting_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when public.is_owner() then
    jsonb_build_object('TELEGRAM_BOT_TOKEN', exists (select 1 from public.private_settings where key = 'TELEGRAM_BOT_TOKEN'),
                       'GEMINI_API_KEY', exists (select 1 from public.private_settings where key = 'GEMINI_API_KEY'),
                       'GOOGLE', exists (select 1 from public.private_settings where key = 'GOOGLE_REFRESH_TOKEN'),
                       'LEGACY_DRIVE', exists (select 1 from public.private_settings where key = 'DRIVE_UPLOAD_URL'),
                       'DRIVE', exists (select 1 from public.private_settings where key in ('DRIVE_UPLOAD_URL', 'GOOGLE_REFRESH_TOKEN')))
  else jsonb_build_object('AI', exists (select 1 from public.private_settings where key = 'GEMINI_API_KEY'),
                          'DRIVE', exists (select 1 from public.private_settings where key in ('DRIVE_UPLOAD_URL', 'GOOGLE_REFRESH_TOKEN'))) end
$$;