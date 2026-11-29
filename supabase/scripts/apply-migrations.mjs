// Áp các file SQL trong supabase/migrations lên dự án Supabase của 1 siêu thị (qua Management API, chạy trong GitHub Actions).
// Mỗi file chỉ chạy 1 lần / siêu thị (bảng public.v2_migrations). Không in dữ liệu ra log.
// Thay chỗ giữ: __PROJECT_REF__, __SUPABASE_URL__, __SUPER_EMAIL__ (secret), __STORE_CODE__, __STORE_NAME__, __BI_STORES__ (stores/<mã>.json).
import { readdirSync, readFileSync } from "node:fs";
const REF = process.env.PROJECT_REF, TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
export async function sql(query) {
  if (!REF || !TOKEN) throw new Error("Thiếu PROJECT_REF hoặc SUPABASE_ACCESS_TOKEN");
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: "POST", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query, read_only: false }),   // dự án mới: API mặc định chỉ đọc
  });
  const text = await r.text(); let out; try { out = JSON.parse(text); } catch { out = text; }
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${typeof out === "object" ? (out.message || JSON.stringify(out)) : out}`.slice(0, 2000));
  return out;
}
const q = (s) => String(s ?? "").replace(/'/g, "''");
// SUPER_EMAIL: 1 hoặc nhiều email quản trị hệ thống, cách nhau dấu phẩy / chấm phẩy / xuống dòng
export function superEmails() {
  const list = String(process.env.SUPER_EMAIL || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!list.length || list.some((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error("Secret SUPER_EMAIL chưa đúng (1 hoặc nhiều email, cách nhau dấu phẩy)");
  return [...new Set(list)];
}
export function fill(body) {
  const st = JSON.parse(readFileSync(process.env.STORE_JSON, "utf8"));
  const email = superEmails()[0];
  return body.replaceAll("__PROJECT_REF__", REF).replaceAll("__SUPABASE_URL__", `https://${REF}.supabase.co`)
    .replaceAll("__SUPER_EMAIL__", q(email)).replaceAll("__STORE_CODE__", q(st.code)).replaceAll("__STORE_NAME__", q(st.name))
    .replaceAll("__BI_STORES__", q(JSON.stringify(st.bi_stores || {})));
}
if (import.meta.url === `file://${process.argv[1]}`) {
  await sql(`create table if not exists public.v2_migrations(name text primary key, applied_at timestamptz not null default now());
             alter table public.v2_migrations enable row level security;
             revoke all on public.v2_migrations from anon, authenticated;`);
  const done = new Set((await sql("select name from public.v2_migrations")).map((r) => r.name));
  const dir = new URL("../migrations/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  let n = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    const body = fill(readFileSync(new URL(f, dir), "utf8"));
    process.stdout.write("→ áp " + f + " ... ");
    await sql(`begin;\n${body}\n;insert into public.v2_migrations(name) values ('${q(f)}');\ncommit;`);
    console.log("xong"); n++;
  }
  console.log(`Đã áp ${n} file mới (${files.length} file tổng).`);
  // Quản trị hệ thống = email trong secret SUPER_EMAIL (mỗi lần cài / cập nhật đều đảm bảo; đổi secret là đổi người quản trị)
  const supers = superEmails();
  for (const e of supers) await sql(`insert into public.memberships(email, role, active, is_super) values ('${q(e)}', 'owner', true, true)
    on conflict (email) do update set role = 'owner', active = true, is_super = true;`);
  console.log(`Đã đảm bảo ${supers.length} tài khoản quản trị hệ thống (email trong SUPER_EMAIL).`);
}
