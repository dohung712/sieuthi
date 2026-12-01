# Tool Siêu Thị (nhiều siêu thị): tài liệu bàn giao để làm tiếp với AI (Claude / ChatGPT)

> Cách dùng: mở cuộc trò chuyện mới với Claude (Claude Code) hoặc ChatGPT, dán toàn bộ file này vào và nói việc cần làm.
> AI cần đọc mục **Quy tắc bắt buộc** trước khi sửa bất cứ thứ gì.

Cập nhật: 01/12/2026

---

## 1. Tool này là gì

Web app quản lý vận hành siêu thị (TGDĐ / ĐMX / Topzone): báo cáo ngày, thi đua và xếp hạng (sao), giao việc + việc lặp lại, lịch ca + xếp ca tự động, duyệt, Cố vấn AI, Trợ lý AI, BI, cam kết T2–T5, thông báo Telegram và thông báo đẩy.

- **Link mỗi siêu thị:** `https://dohung712.github.io/sieuthi/<mã siêu thị>/`, ví dụ `/sieuthi/5411/`
- **Danh sách siêu thị:** https://dohung712.github.io/sieuthi/
- **Mã nguồn:** GitHub `dohung712/sieuthi`. Repo **công khai**, nên không được ghi email cá nhân, mật khẩu hay khoá bí mật vào repo.
- **Hoàn toàn miễn phí:** GitHub Pages, Supabase Free, Google Cloud (OAuth chưa xác minh, tối đa 100 người dùng Google).

Đang chạy:

| Mã | Tên | Schema dữ liệu |
|---|---|---|
| 5411 | ĐMM_DNA_NHS - 312 Trần Đại Nghĩa | `public` (siêu thị mặc định) |
| 9999 | Siêu thị thử (demo) | `st_9999` |

Chờ thêm: TGD_DNA_STR - 735 Ngô Quyền (cần mã số + Gmail Admin), và các siêu thị khác (dự kiến 5 siêu thị).

> Tool gốc của siêu thị 351 (`dohung712/baocao`, link `/baocao/v2/`, Supabase `iauxgnnybhzqeirnqaen`) là **hệ thống khác**. **Không bao giờ được sửa** khi làm cho tool nhiều siêu thị.

---

## 2. Phân quyền

| Cấp | Ai | Làm được gì |
|---|---|---|
| Quản trị hệ thống (super) | Email trong GitHub secret `SUPER_EMAIL` (chủ dự án) | Vào **mọi** siêu thị, trang 🛠️ Quản trị hệ thống: đặt Admin siêu thị, bật/tắt chức năng từng siêu thị |
| Admin siêu thị | 1 Gmail / siêu thị, do super đặt | Nối Google Drive, Telegram, khoá AI; tạo QL / NV; quản lý dữ liệu siêu thị mình |
| Quản lý (QL) | Gmail do Admin cấp | Duyệt, giao việc, xếp ca… theo bộ phận |
| Nhân viên (NV) | Đăng nhập bằng **mã NV** + mật khẩu | Báo cáo, nhận việc, xem ca… |

**Bàn giao 1 siêu thị mới (không cần kỹ thuật):**
1. Super mở link siêu thị → **Đăng nhập bằng Google** → 🛠️ Quản trị hệ thống → nhập Gmail Admin → 👑 Đặt làm Admin.
2. Gửi link cho Admin. Admin bấm **Đăng nhập bằng Google**, chọn đúng Gmail đó.
3. Admin vào Quản lý → Cài đặt → **🔗 Nối Google Drive bằng Gmail** → chọn Gmail siêu thị → tick hết quyền → Tiếp tục.
4. Admin tạo tài khoản QL / NV và nhập dữ liệu nhân viên.

Google sẽ báo "ứng dụng chưa được xác minh". Bấm **Nâng cao → Đi tới Tool sieu thi** (bình thường, vì app miễn phí chưa xin Google xác minh).

---

## 3. Kiến trúc

```
Trình duyệt (GitHub Pages, mỗi siêu thị 1 thư mục trên nhánh gh-pages)
   │  supabase-js (db.schema = schema của siêu thị) + header x-store: <mã>
   ▼
Supabase CHUNG (project ref ktbtifnnkbuzaenedfjg, tên "sieuthi-5411", miễn phí)
   ├─ Postgres: mỗi siêu thị 1 schema (5411 = public, siêu thị khác = st_<mã>)
   │     RLS + hàm security definer (search_path = ''), pg_cron + pg_net (lịch chạy riêng từng siêu thị)
   ├─ Auth: dùng chung; hook "Before User Created" chỉ cho tạo tài khoản khi email có quyền ở ít nhất 1 siêu thị
   │     Đăng nhập: Google (Gmail) cho QL/Admin · mã NV (nv<mã>@thidua351.vn + mật khẩu) cho NV
   ├─ Storage bucket thidua-v2: ảnh siêu thị mặc định ở gốc, siêu thị khác ở thư mục st_<mã>/
   └─ Edge Functions (Deno) DÙNG CHUNG mọi siêu thị: accounts, advisor, assistant, bi, google, hrm, imgproxy, notify, push, tasks, tgbot
         mã siêu thị lấy từ header x-store / ?store= / body.store → AsyncLocalStorage → rest() tự gửi Accept-Profile/Content-Profile
Google Cloud project "sieuthi-516301": OAuth client "sieuthi-web" (đăng nhập Google + Drive/Sheets của từng siêu thị)
Gemini API (khoá AI riêng từng siêu thị, nhập trong Cài đặt)
Telegram bot (token riêng từng siêu thị)
```

**Hệ quả quan trọng:**
- Cập nhật **Edge Functions** là áp cho **mọi siêu thị cùng lúc**. Chỉ **SQL (migrations)** và **giao diện (app)** là cập nhật được riêng cho từng siêu thị.
- Free Supabase: 500 MB DB, 500k lượt gọi Edge Function / tháng, chung cho cả hệ thống.

---

## 4. Cấu trúc repo `dohung712/sieuthi`

```
app/                      Giao diện (JS thuần, ES modules). Chỗ giữ được thay khi dựng:
                          __SUPABASE_URL__ __SUPABASE_KEY__ __APP_URL__ __STORE_NAME__ __STORE_CODE__ __DB_SCHEMA__ __BUILD_ID__
  js/store.js             supabase client (db.schema), callFn (gửi x-store), realtime
  js/app.js               khung app, đăng nhập (Google / mã NV), router #trang
  js/pages/*.js           từng trang (admin.js = Quản lý + Cài đặt; super.js = Quản trị hệ thống; jobs*.js = giao việc…)
supabase/
  migrations/*.sql        SQL chạy theo thứ tự tên file, mỗi file 1 lần / siêu thị (bảng <schema>.v2_migrations)
                          Viết theo schema public, trình cài tự đổi public. → st_<mã>. cho siêu thị khác
                          File có dòng "-- @only-public" chỉ chạy ở schema public (vd hook đăng nhập chung)
                          Chỗ giữ: __PROJECT_REF__ __SUPABASE_URL__ __SUPER_EMAIL__ __STORE_CODE__ __STORE_NAME__ __BI_STORES__ __PATH_OK__
  functions/<tên>/index.ts   Edge Functions; dùng chung _shared/common.ts (rest, rpc, member, appUrl, storeCode, gemini…)
  functions/_shared/drive.ts  drive(): Google Drive qua Gmail đã nối (gdrive.ts), nếu chưa nối thì Apps Script cũ
  functions/_shared/gdrive.ts Google Drive / Sheets API (upload, latest, list, get, delete, sheet_read, sheet_col, sheet_row, sheet)
  functions/google/index.ts   Nối Google Drive bằng OAuth (start / callback / status / test / disconnect)
  scripts/apply-migrations.mjs  trình cài SQL (tạo schema, đổi public., lịch chạy riêng, mở schema cho API, đảm bảo super)
  scripts/build-app.mjs         dựng app 1 siêu thị
  scripts/auth-config.mjs       cấu hình Auth (hook, site_url, Google provider)
  scripts/verify.mjs, project-info.mjs, site-index.mjs (trang danh sách + privacy/terms)
  apps-script/drive-upload.gs   cách nối Drive cũ (dự phòng)
stores/<mã>.json          cấu hình siêu thị: {"code","name","bi_stores"}  (project_ref bỏ trống = dùng máy chủ chung)
deploy/host.json          {"project_ref","default_store":"5411","google_client_id"}
deploy/queue.txt          dòng 1: mã siêu thị (cách nhau dấu phẩy, hoặc all) · dòng 2: all | server | app
.github/workflows/deploy.yml  "Cài / cập nhật siêu thị"
```

---

## 5. Cài / cập nhật (GitHub Actions)

Workflow **"Cài / cập nhật siêu thị"** chạy theo 2 cách:
- **Actions → Run workflow**: nhập mã siêu thị (vd `5411,9999` hoặc `all`), chọn phần `all` / `server` / `app`.
- **Sửa `deploy/queue.txt` rồi push lên main.** File phải **khác nội dung cũ** thì mới chạy, nên có thể thêm dòng 3 `# <thời gian>`.

Các bước workflow: áp SQL → cấu hình Auth → `supabase secrets set` + `supabase functions deploy` → verify (chỉ in số lượng) → dựng app → đẩy lên nhánh `gh-pages/<mã>/`.

**GitHub secrets cần có** (Settings → Secrets → Actions):
- `SUPABASE_ACCESS_TOKEN`: token Supabase, quyền **Full access** (token mặc định chỉ đọc sẽ lỗi).
- `SUPER_EMAIL`: email quản trị hệ thống (1 hoặc nhiều, cách nhau dấu phẩy). Email bị xoá khỏi đây sẽ tự mất quyền super ở lần cài sau.
- `GOOGLE_CLIENT_SECRET`: secret của OAuth client Google.

**Thêm siêu thị mới:**
1. Tạo `stores/<mã>.json`: `{"code":"<mã>","name":"<tên siêu thị>","bi_stores":{}}`
2. Sửa `deploy/queue.txt`: dòng 1 = `<mã>`, dòng 2 = `all` → push.
3. Trình cài tự tạo schema `st_<mã>`, 3 lịch chạy (`thidua-notify-<mã>`, `-advisor-`, `-watchdog-`), mở schema cho API, dựng link `/sieuthi/<mã>/`.
4. Làm theo mục 2 "Bàn giao 1 siêu thị mới".

**Cập nhật tính năng chỉ cho siêu thị được chọn:** chạy workflow với đúng mã siêu thị đó. Riêng Edge Functions luôn áp cho mọi siêu thị. Có thể tắt chức năng từng siêu thị ở 🛠️ Quản trị hệ thống (setting `FEATURES.off`).

---

## 6. Quy tắc bắt buộc (AI phải tuân thủ)

1. **Không đụng tool 351** (`dohung712/baocao`, `/baocao/v2/`, Supabase `iauxgnnybhzqeirnqaen`).
2. **Không ghi email cá nhân, mật khẩu, token, khoá** vào repo hay trang công khai. Log GitHub Actions là công khai: chỉ in số lượng, không in tên NV hay số liệu.
3. AI **không tự nhập mật khẩu / secret**. Người dùng tự dán secret vào GitHub và tự đặt mật khẩu tài khoản.
4. RPC mới: `security definer set search_path = ''`, tên bảng đầy đủ `public.<bảng>` (trình cài tự đổi schema), `revoke … from public, anon`, `grant execute … to authenticated`.
5. Edge Function **phải** dùng `rest` / `rpc` từ `_shared/common.ts`, **không tự `fetch` /rest/v1**. Tự fetch sẽ đọc nhầm dữ liệu của siêu thị mặc định (đã từng gây lỗi). Link app dùng `appUrl()`, không dùng biến môi trường APP_URL.
6. Gọi Edge Function từ trình duyệt phải gửi header `x-store` (`callFn` trong store.js đã làm sẵn). Function tự khai báo CORS phải có `x-store` trong `Access-Control-Allow-Headers`.
7. Thông báo / hướng dẫn cho NV chỉ nói về quyền của NV. Công cụ và quy định của QL chỉ hiện cho QL.
8. Mọi thao tác **ghi vào HRM TGDĐ** phải hỏi và được đồng ý từng lần.
9. Thay đổi xong là đưa thẳng lên link thật (không cần link thử), trừ khi được yêu cầu.

---

## 7. Đang dở / việc tiếp theo

- [ ] **Thử nối Google Drive bằng Gmail** ở 5411 (vừa làm 01/12/2026, chưa có người bấm thử thật). Admin: Quản lý → Cài đặt → 🔗 Nối Google Drive → 🧪 Kiểm tra. Nếu trang tính việc lặp lại nằm ở Drive khác, chia sẻ quyền Chỉnh sửa cho Gmail đã nối.
- [ ] Đổi `SUPER_EMAIL` chỉ còn email chủ dự án (email Admin 5411 đang tạm có quyền super). Sau đó chạy lại workflow.
- [ ] Đặt Admin 5411 qua 🛠️ Quản trị hệ thống.
- [ ] **Nhập nhân viên bằng Excel mẫu:** Mã NV | Họ tên | Bộ phận | Chức vụ | SĐT. Tạo hàng loạt tài khoản NV với mật khẩu ban đầu = mã NV, bắt đổi ở lần đăng nhập đầu (`user_metadata.must_change`).
- [ ] **Trình cài đặt siêu thị** ("🚀" từng bước cho Admin mới: nối Drive → nhập NV → Telegram → khoá AI).
- [ ] Nút 🛠️ "Thêm siêu thị" ngay trong app (hiện phải sửa `stores/<mã>.json` + `queue.txt`).
- [ ] Thêm siêu thị 735 Ngô Quyền và các siêu thị còn lại.
- [ ] (Tuỳ chọn) Xoá siêu thị thử 9999 khi không cần: xoá schema `st_9999`, 3 cron `thidua-*-9999`, bỏ `st_9999` khỏi PostgREST db_schema, xoá `stores/9999.json` và thư mục `9999/` trên gh-pages.

---

## 8. Mẹo kiểm tra / gỡ lỗi

- **Kết quả lịch chạy** (SQL Editor của Supabase): `select created, status_code, left(content, 300) from net._http_response order by created desc limit 10;`
- **403 "forbidden"** ở lịch chạy: function đọc `CRON_SECRET` sai schema (xem quy tắc 5).
- **"Invalid schema: st_x"**: schema chưa được mở cho API. Chạy lại workflow cho siêu thị đó, hoặc Supabase → Settings → API → Exposed schemas.
- **Drive "sai mã bí mật"**: chỉ xảy ra với cách cũ (Apps Script). Chuyển sang nối bằng Gmail.
- **Đăng nhập Google báo chưa được cấp quyền**: Gmail chưa có trong `memberships` của siêu thị nào. Admin thêm ở Quản lý → Phân quyền, hoặc super đặt làm Admin.
- **Kiểm tra TypeScript các Edge Function**: tự viết script chạy `deno check`, hoặc dùng `node:module` `stripTypeScriptTypes` để kiểm cú pháp.
