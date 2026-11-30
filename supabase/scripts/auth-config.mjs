// Cấu hình đăng nhập của máy chủ chung: bật hook "Before User Created" (chỉ email đã được cấp quyền ở 1 siêu thị mới tạo được tài khoản),
// địa chỉ trang: mọi link siêu thị https://dohung712.github.io/sieuthi/<mã>/ (link đặt lại mật khẩu quay về đúng siêu thị). Chỉ in trạng thái.
const REF = process.env.PROJECT_REF, TOKEN = process.env.SUPABASE_ACCESS_TOKEN, BASE = "https://dohung712.github.io/sieuthi/";
import { readFileSync } from "node:fs";
const host = JSON.parse(readFileSync(new URL("../../deploy/host.json", import.meta.url), "utf8"));
const body = { site_url: BASE, uri_allow_list: BASE + "**", hook_before_user_created_enabled: true, hook_before_user_created_uri: "pg-functions://postgres/public/hook_before_user_created" };
// Đăng nhập bằng Google: Client ID (công khai) trong deploy/host.json + secret GOOGLE_CLIENT_SECRET (GitHub). Không in giá trị.
const GSEC = process.env.GOOGLE_CLIENT_SECRET || "";
if (host.google_client_id && GSEC) Object.assign(body, { external_google_enabled: true, external_google_client_id: host.google_client_id, external_google_secret: GSEC });
else console.log("⚠️ Chưa có GOOGLE_CLIENT_SECRET → chưa bật đăng nhập Google.");
const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/config/auth`, { method: "PATCH", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
console.log(r.ok ? "Đã cấu hình đăng nhập + hook chặn email lạ" + (body.external_google_enabled ? " + Google." : ".") : `⚠️ Chưa cấu hình được đăng nhập (HTTP ${r.status}) — bật tay: Dashboard → Authentication → Hooks → Before User Created → public.hook_before_user_created`);