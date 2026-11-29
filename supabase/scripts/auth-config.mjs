// Cấu hình đăng nhập của dự án siêu thị: bật hook "Before User Created" (chỉ email đã được cấp quyền mới tạo được tài khoản),
// địa chỉ trang (đặt lại mật khẩu quay về đúng link siêu thị). Chỉ in trạng thái.
const REF = process.env.PROJECT_REF, TOKEN = process.env.SUPABASE_ACCESS_TOKEN, APP = process.env.APP_URL;
const body = { site_url: APP, uri_allow_list: APP + "**", hook_before_user_created_enabled: true, hook_before_user_created_uri: "pg-functions://postgres/public/hook_before_user_created" };
const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/config/auth`, { method: "PATCH", headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
console.log(r.ok ? "Đã cấu hình đăng nhập + hook chặn email lạ." : `⚠️ Chưa cấu hình được đăng nhập (HTTP ${r.status}) — bật tay: Dashboard → Authentication → Hooks → Before User Created → public.hook_before_user_created`);