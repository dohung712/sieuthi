// Lấy khoá công khai (publishable / anon) của dự án Supabase → ghi ra $GITHUB_ENV (SUPABASE_KEY) cho bước dựng app. Không in khoá.
import { appendFileSync } from "node:fs";
const REF = process.env.PROJECT_REF, TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${TOKEN}` } });
if (!r.ok) throw new Error(`Không đọc được khoá dự án ${REF} (HTTP ${r.status}) — tài khoản quản trị đã được mời vào dự án chưa?`);
const keys = await r.json();
const k = keys.find((x) => x.type === "publishable") || keys.find((x) => x.name === "anon");
if (!k?.api_key) throw new Error("Dự án chưa có khoá publishable / anon.");
appendFileSync(process.env.GITHUB_ENV, `SUPABASE_KEY=${k.api_key}\n`);
console.log("Đã lấy khoá công khai:", k.type || k.name);