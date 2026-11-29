// Kiểm tra sau cài / cập nhật 1 siêu thị — chỉ in số lượng (log GitHub Actions là công khai, không in dữ liệu cá nhân).
import { sql } from "./apply-migrations.mjs";
const c = await sql(`select (select count(*) from public.staff) staff, (select count(*) from public.memberships where active) members,
  (select count(*) from public.memberships where is_admin) admins, (select count(*) from public.memberships where is_super) supers,
  (select count(*) from cron.job where jobname like 'thidua-%') crons`);
console.log("Số dòng:", JSON.stringify(c[0]));