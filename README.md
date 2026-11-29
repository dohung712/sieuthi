# sieuthi — tool công việc / báo cáo / xếp hạng cho nhiều siêu thị

Mỗi siêu thị: **1 dự án Supabase miễn phí riêng** (dữ liệu tách hẳn) + **1 link riêng** `https://dohung712.github.io/sieuthi/<mã>/`.
Code dùng chung ở kho này; cập nhật **chỉ cho siêu thị được chọn**.

## Cấp quyền mỗi siêu thị
- 🛠️ **Quản trị hệ thống** (secret `SUPER_EMAIL`): cài / cập nhật, đặt Admin siêu thị, bật / tắt chức năng (trang ☰ Thêm → 🛠️ Quản trị hệ thống)
- 👑 **Admin siêu thị** (1 người): cài link riêng (Sheet, Drive, Telegram, khoá AI), tạo tài khoản QL / NV
- **Quản lý**, **Nhân viên**

## Thêm 1 siêu thị
1. Admin siêu thị: tạo Gmail → đăng ký supabase.com (miễn phí) → tạo dự án (vùng Singapore) → Organization → Team → mời email Supabase của quản trị hệ thống (Owner).
2. Tạo file `stores/<mã>.json` (xem `stores/5411.json`), điền `project_ref` (Project ID của dự án).
3. Actions → **Cài / cập nhật siêu thị** → Run workflow → gõ mã siêu thị.
4. Mở `https://dohung712.github.io/sieuthi/<mã>/`, đăng nhập bằng email quản trị hệ thống → 🛠️ Quản trị hệ thống → đặt Admin siêu thị.

## Secret cần có (Settings → Secrets and variables → Actions)
- `SUPABASE_ACCESS_TOKEN` — khoá truy cập Supabase của quản trị hệ thống (đã được mời vào dự án của các siêu thị)
- `SUPER_EMAIL` — email quản trị hệ thống (đăng nhập tool); nhiều người thì cách nhau dấu phẩy, vd `a@gmail.com, b@gmail.com`

## Cập nhật
Actions → **Cài / cập nhật siêu thị** → gõ mã (vd `5411` hoặc `5411,5412`, `all` = tất cả) → chọn phần (all / server / app).
Siêu thị không được chọn giữ nguyên bản cũ.

Danh sách chức năng chi tiết: `TOOL.md` (kế thừa từ bản gốc).