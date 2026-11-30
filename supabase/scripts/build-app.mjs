// Dựng app cho 1 siêu thị: chép app/ → <out>/ và thay chỗ giữ __SUPABASE_URL__ __SUPABASE_KEY__ __APP_URL__ __STORE_NAME__ __STORE_CODE__.
// Dùng: node supabase/scripts/build-app.mjs <thư mục ra>   (env: PROJECT_REF, SUPABASE_KEY, APP_URL, STORE_JSON, BUILD_ID)
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2], src = new URL("../../app/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const st = JSON.parse(readFileSync(process.env.STORE_JSON, "utf8"));
const host = JSON.parse(readFileSync(new URL("../../deploy/host.json", import.meta.url), "utf8"));
const schema = st.code === host.default_store ? "public" : "st_" + String(st.code).toLowerCase().replace(/[^0-9a-z_]/g, "");
const map = { __SUPABASE_URL__: `https://${process.env.PROJECT_REF}.supabase.co`, __SUPABASE_KEY__: process.env.SUPABASE_KEY, __APP_URL__: process.env.APP_URL,
  __STORE_NAME__: st.name, __STORE_CODE__: st.code, __DB_SCHEMA__: schema, __BUILD_ID__: process.env.BUILD_ID || "" };
for (const [k, v] of Object.entries(map)) if (!v && k !== "__BUILD_ID__") throw new Error("Thiếu " + k);
if (existsSync(out)) rmSync(out, { recursive: true, force: true });
const walk = (d, o) => { mkdirSync(o, { recursive: true }); for (const e of readdirSync(d)) { const p = join(d, e), q = join(o, e);
  if (statSync(p).isDirectory()) walk(p, q);
  else if (/\.(html|js|css|webmanifest|json|txt)$/.test(e)) { let t = readFileSync(p, "utf8"); for (const [k, v] of Object.entries(map)) t = t.split(k).join(v); writeFileSync(q, t); }
  else copyFileSync(p, q); } };
walk(src, out);
console.log("Đã dựng app siêu thị", st.code, "→", out);