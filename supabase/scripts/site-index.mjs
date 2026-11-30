// Trang chọn siêu thị ở gốc link (https://dohung712.github.io/sieuthi/): liệt kê các siêu thị đã cài (thư mục trong gh-pages).
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
const site = process.argv[2];
const stores = readdirSync("stores").filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync("stores/" + f, "utf8")))
  .filter((s) => existsSync(`${site}/${s.code}/index.html`));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
writeFileSync(`${site}/index.html`, `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Chọn siêu thị</title><style>body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f4f6fa;color:#111}main{max-width:520px;margin:0 auto;padding:24px 16px}
a{display:block;background:#fff;border-radius:14px;padding:14px 16px;margin:10px 0;color:inherit;text-decoration:none;box-shadow:0 2px 10px rgba(0,0,0,.06)}b{color:#1d56a6}
@media (prefers-color-scheme:dark){body{background:#0f1420;color:#e8ecf3}a{background:#1a2130}b{color:#7fb0ff}}</style></head>
<body><main><h1>⚡ Chọn siêu thị</h1><p>Bấm vào siêu thị của bạn, rồi đăng nhập.</p>
${stores.map((s) => `<a href="./${esc(s.code)}/"><b>${esc(s.code)}</b> · ${esc(s.name)}</a>`).join("\n")}
</main></body></html>`);
// Trang chính sách quyền riêng tư + điều khoản (Google OAuth yêu cầu khi công khai ứng dụng)
const page = (title, body) => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font:16px/1.6 system-ui,sans-serif;margin:0;background:#f4f6fa;color:#111}main{max-width:720px;margin:0 auto;padding:24px 16px}h1{font-size:22px}
@media (prefers-color-scheme:dark){body{background:#0f1420;color:#e8ecf3}}</style></head><body><main>${body}<p><a href="./">← Về trang chọn siêu thị</a></p></main></body></html>`;
writeFileSync(`${site}/privacy.html`, page("Chính sách quyền riêng tư", `<h1>Chính sách quyền riêng tư — Tool siêu thị</h1>
<p>Tool siêu thị là công cụ nội bộ giúp các siêu thị quản lý công việc, báo cáo và xếp hạng nhân viên. Chỉ tài khoản được Admin của siêu thị cấp quyền mới đăng nhập được.</p>
<h2>Dữ liệu thu thập</h2><p>Họ tên, mã nhân viên, email đăng nhập, lịch ca, báo cáo công việc và ảnh minh chứng do nhân viên nộp. Dữ liệu của mỗi siêu thị được lưu tách riêng và chỉ người trong siêu thị đó (theo quyền) xem được.</p>
<h2>Quyền Google</h2><p>Khi Admin bấm "Cho phép Google Drive", tool chỉ dùng quyền đó để tạo thư mục, lưu ảnh báo cáo và đọc / ghi trang tính công việc của chính siêu thị trên Google Drive của Admin. Tool không đọc các file khác, không chia sẻ dữ liệu cho bên thứ ba và không dùng cho quảng cáo. Admin có thể thu hồi quyền bất cứ lúc nào tại myaccount.google.com/permissions.</p>
<h2>Lưu trữ và xoá</h2><p>Dữ liệu lưu trên máy chủ Supabase. Admin siêu thị có thể yêu cầu xoá toàn bộ dữ liệu của siêu thị qua quản trị hệ thống.</p>
<h2>Liên hệ</h2><p>Liên hệ Admin siêu thị của bạn; Admin liên hệ quản trị hệ thống qua kênh đã được cung cấp khi bàn giao.</p>`));
writeFileSync(`${site}/terms.html`, page("Điều khoản sử dụng", `<h1>Điều khoản sử dụng — Tool siêu thị</h1>
<p>Tool dùng nội bộ cho nhân viên và quản lý các siêu thị được cấp quyền. Người dùng chịu trách nhiệm về tính trung thực của báo cáo, ảnh và thông tin mình nộp, không chia sẻ tài khoản cho người khác.</p>
<p>Tool được cung cấp miễn phí, "như hiện có"; quản trị hệ thống có thể cập nhật, tạm dừng hoặc thay đổi chức năng. Thắc mắc liên hệ Admin siêu thị của bạn.</p>`));console.log("Trang chọn siêu thị:", stores.length, "siêu thị");