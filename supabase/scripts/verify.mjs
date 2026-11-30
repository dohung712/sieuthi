// Kiểm tra sau cài / cập nhật 1 siêu thị — chỉ in số lượng (log GitHub Actions là công khai, không in dữ liệu cá nhân).
import { sql, store, schemaOf } from "./apply-migrations.mjs";
const st = store(), S = schemaOf(st.code), cron = S === "public" ? "thidua-%" : `thidua-%-${st.code}`;
const c = await sql(`select (select count(*) from ${S}.staff) staff, (select count(*) from ${S}.memberships where active) members,
  (select count(*) from ${S}.memberships where is_admin) admins, (select count(*) from ${S}.memberships where is_super) supers,
  (select count(*) from cron.job where jobname like '${cron}'${S === "public" ? " and jobname !~ '-[0-9A-Za-z_]+-'" : ""}) crons`);
console.log("Siêu thị", st.code, "(" + S + ") — số dòng:", JSON.stringify(c[0]));