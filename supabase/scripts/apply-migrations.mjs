// Áp các file SQL trong supabase/migrations cho 1 siêu thị (qua Management API, chạy trong GitHub Actions). Không in dữ liệu ra log.
// Nhiều siêu thị chung 1 dự án Supabase (deploy/host.json): siêu thị mặc định dùng schema public, siêu thị khác dùng schema riêng st_<mã>
//   → file SQL được đổi public.<x> → st_<mã>.<x>, tên lịch chạy / quyền ảnh có đuôi mã siêu thị, lịch gọi máy chủ kèm ?store=<mã>.
//   File có dòng "-- @only-public" chỉ chạy ở schema public (vd hook đăng nhập dùng chung).
// Mỗi file chỉ chạy 1 lần / siêu thị (bảng <schema>.v2_migrations).
// Thay chỗ giữ: __PROJECT_REF__ __SUPABASE_URL__ __SUPER_EMAIL__ __STORE_CODE__ __STORE_NAME__ __BI_STORES__ __PATH_OK__.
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
export const host = () => JSON.parse(readFileSync(new URL("../../deploy/host.json", import.meta.url), "utf8"));
export const store = () => JSON.parse(readFileSync(process.env.STORE_JSON, "utf8"));
export const schemaOf = (code) => (code === host().default_store ? "public" : "st_" + String(code).toLowerCase().replace(/[^0-9a-z_]/g, ""));
// SUPER_EMAIL: 1 hoặc nhiều email quản trị hệ thống, cách nhau dấu phẩy / chấm phẩy / xuống dòng
export function superEmails() {
  const list = String(process.env.SUPER_EMAIL || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!list.length || list.some((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error("Secret SUPER_EMAIL chưa đúng (1 hoặc nhiều email, cách nhau dấu phẩy)");
  return [...new Set(list)];
}
export function fill(body) {
  const st = store(), S = schemaOf(st.code), code = String(st.code);
  let t = body.replaceAll("__PROJECT_REF__", REF).replaceAll("__SUPABASE_URL__", `https://${REF}.supabase.co`)
    .replaceAll("__SUPER_EMAIL__", q(superEmails()[0])).replaceAll("__STORE_CODE__", q(st.code)).replaceAll("__STORE_NAME__", q(st.name))
    .replaceAll("__BI_STORES__", q(JSON.stringify(st.bi_stores || {})))
    // Ảnh: siêu thị mặc định không được đọc thư mục st_*; siêu thị khác chỉ thư mục st_<mã>/ của mình
    .replaceAll("__PATH_OK__", S === "public" ? "coalesce((storage.foldername(name))[1], '') not like 'st\\_%'" : `(storage.foldername(name))[1] = '${S}'`);
  if (S === "public") return t;
  return t
    .replace(/\bpublic\./g, S + ".")
    .replace(/\b(schemaname|nspname)\s*=\s*'public'/g, `$1 = '${S}'`)
    .replace(/\b(in|on) schema public\b/g, `$1 schema ${S}`)
    .replace(/'thidua-(notify|advisor|watchdog)'/g, `'thidua-$1-${code}'`)
    .replace(/\bthidua_v2_(insert|select|delete)\b/g, `thidua_v2_$1_${S}`)
    .replace(/(\/functions\/v1\/[a-z_-]+)'/g, `$1?store=${code}'`);
}
// Mở schema riêng cho PostgREST (app gọi được bảng / hàm của siêu thị)
async function exposeSchema(S) {
  const u = `https://api.supabase.com/v1/projects/${REF}/postgrest`, h = { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" };
  const cur = await (await fetch(u, { headers: h })).json();
  const list = String(cur.db_schema || "public").split(",").map((x) => x.trim()).filter(Boolean);
  if (list.includes(S)) return console.log("Schema đã mở cho API.");
  const r = await fetch(u, { method: "PATCH", headers: h, body: JSON.stringify({ db_schema: [...list, S].join(", ") }) });
  if (!r.ok) throw new Error(`Không mở được schema cho API (HTTP ${r.status})`);
  console.log("Đã mở schema cho API.");
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const st = store(), S = schemaOf(st.code);
  console.log("Siêu thị", st.code, "→ schema", S);
  if (S !== "public") {
    await sql(`create schema if not exists ${S};
      grant usage on schema ${S} to anon, authenticated, service_role;
      alter default privileges for role postgres in schema ${S} grant all on tables to anon, authenticated, service_role;
      alter default privileges for role postgres in schema ${S} grant all on sequences to anon, authenticated, service_role;
      alter default privileges for role postgres in schema ${S} grant all on functions to anon, authenticated, service_role;`);
  }
  await sql(`create table if not exists ${S}.v2_migrations(name text primary key, applied_at timestamptz not null default now());
             alter table ${S}.v2_migrations enable row level security;
             revoke all on ${S}.v2_migrations from anon, authenticated;`);
  const done = new Set((await sql(`select name from ${S}.v2_migrations`)).map((r) => r.name));
  const dir = new URL("../migrations/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  let n = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    const raw = readFileSync(new URL(f, dir), "utf8");
    const skip = S !== "public" && /^--\s*@only-public\b/m.test(raw);
    process.stdout.write("→ " + (skip ? "bỏ qua (chỉ schema public) " : "áp ") + f + " ... ");
    await sql(`begin;\n${skip ? "" : fill(raw)}\n;insert into ${S}.v2_migrations(name) values ('${q(f)}');\ncommit;`);
    console.log("xong"); n++;
  }
  console.log(`Đã áp ${n} file mới (${files.length} file tổng).`);
  // Quản trị hệ thống = email trong secret SUPER_EMAIL (mỗi lần cài / cập nhật đều đảm bảo; đổi secret là đổi người quản trị)
  const supers = superEmails();
  for (const e of supers) await sql(`insert into ${S}.memberships(email, role, active, is_super) values ('${q(e)}', 'owner', true, true)
    on conflict (email) do update set role = 'owner', active = true, is_super = true;`);
  // Email không còn trong SUPER_EMAIL → bỏ quyền quản trị hệ thống (vẫn giữ tài khoản + quyền Admin / QL ở siêu thị nếu có)
  const gone = await sql(`update ${S}.memberships set is_super = false where is_super and email <> all(array[${supers.map((e) => `'${q(e)}'`).join(",")}]::text[]) returning 1`);
  console.log(`Đã đảm bảo ${supers.length} tài khoản quản trị hệ thống (email trong SUPER_EMAIL)` + (gone.length ? `, bỏ quyền ${gone.length} tài khoản cũ.` : "."));
  if (S !== "public") await exposeSchema(S);
}
