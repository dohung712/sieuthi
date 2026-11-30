// ST 🛠️ Quản trị hệ thống (chỉ tài khoản is_super — người cài & cập nhật cho các siêu thị):
//   • Đặt Admin của siêu thị (super_set_admin) · • Bật / tắt chức năng cho siêu thị này (FEATURES.off — Admin siêu thị không tự bật được)
//   • Phiên bản đang chạy (7de0178cedca9850648dfeeb6c1968a3c824d8bd) — cập nhật bằng GitHub Actions "Cài / cập nhật siêu thị", chọn đúng siêu thị
import { $, esc, toast } from "../ui.js";
import { sb, S, rpc, setting, loadSettings, errMsg } from "../store.js";

export const FEATURES = [
  ["report", "📝 Báo cáo ngày"], ["jobs", "📋 Giao việc (+ Lịch ca, Xếp ca, Việc lặp lại)"], ["duyet", "📥 Duyệt"], ["advisor", "🧠 Cố vấn AI"],
  ["score", "🏅 Xếp hạng"], ["store", "🏢 Siêu thị (doanh thu, thi đua, BI)"], ["cv", "🗂️ CV (TikTok, Vệ sinh, Lịch bận, Roadshow, Tờ rơi, Quỹ…)"],
  ["history", "🕒 Báo cáo đã nộp"], ["assistant", "🤖 Trợ lý hỏi đáp"], ["commit", "🎯 Cam kết T2 – T5"], ["ai", "🤖 Trang Trợ lý AI"],
  ["top1", "🏆 Trợ Lý top 1"], ["guide", "📖 Hướng dẫn"], ["rules", "📜 Rule"],
];

export async function render(view) {
  if (!S.realMe?.is_super && !S.me?.is_super) { view.innerHTML = `<div class="empty">Chỉ quản trị hệ thống.</div>`; return; }
  const off = new Set(setting("FEATURES", {})?.off || []);
  const { data: admins } = await sb.from("memberships").select("email").eq("is_admin", true).eq("active", true);
  view.innerHTML = `<div class="page-h"><div><h1>🛠️ Quản trị hệ thống</h1><p>${esc(setting("STORE_NAME", "ĐMM_DNA_NHS - 312 Trần Đại Nghĩa"))} · mã 5411 · bản <code>${esc("7de0178cedca9850648dfeeb6c1968a3c824d8bd".slice(0, 7))}</code></p></div></div>
    <div class="card" style="margin-bottom:12px"><div class="card-h"><h3>👑 Admin của siêu thị</h3></div>
      <p class="small">Đang là Admin: <b>${esc((admins || []).map((a) => a.email).join(", ") || "chưa có")}</b></p>
      <p class="small muted">Admin siêu thị: cài link riêng (Sheet, Drive, Telegram, khoá AI), tạo tài khoản QL / NV, quản lý dữ liệu siêu thị mình. Mỗi siêu thị đúng 1 Admin.</p>
      <div class="row" style="flex-wrap:nowrap"><input id="spEmail" class="grow" style="width:auto" type="email" placeholder="Email Admin siêu thị"><button class="btn primary" type="button" id="spAdmin">👑 Đặt làm Admin</button></div>
      <p class="tiny muted">Sau khi đặt: gửi link siêu thị này cho người đó → bấm <b>Đăng nhập bằng Google</b>, chọn đúng Gmail vừa đặt là vào được với quyền Admin.</p>
      <p class="small" style="margin-top:8px">🏬 Sang siêu thị khác: <a href="https://dohung712.github.io/sieuthi/" target="_blank" rel="noopener">danh sách siêu thị</a> (tài khoản quản trị hệ thống vào được mọi siêu thị).</p></div>
    <div class="card"><div class="card-h"><h3>🧩 Chức năng của siêu thị này</h3><button class="btn primary small" type="button" id="spSave">💾 Lưu</button></div>
      <p class="small muted">Bỏ tick = tắt chức năng cho siêu thị này (ẩn khỏi menu của mọi người). Admin siêu thị không tự bật lại được. Chức năng mới chỉ có ở siêu thị được chọn khi chạy "Cài / cập nhật siêu thị".</p>
      ${FEATURES.map(([k, l]) => `<label class="chk" style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" data-ft="${k}" ${off.has(k) ? "" : "checked"}> ${esc(l)}</label>`).join("")}</div>`;
  view.onclick = async (e) => {
    if (e.target.closest("#spAdmin")) {
      const em = $("#spEmail").value.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+$/.test(em)) return toast("Nhập email hợp lệ");
      try { const r = await rpc("super_set_admin", { p_email: em }); toast(r.message, 6000); render(view); } catch (x) { toast(errMsg(x), 5000); }
    }
    if (e.target.closest("#spSave")) {
      const offs = [...view.querySelectorAll("[data-ft]")].filter((i) => !i.checked).map((i) => i.dataset.ft);
      try { const r = await rpc("features_set", { p_off: offs }); await loadSettings(); toast(r.message + " — tải lại trang để thấy menu mới", 4000); } catch (x) { toast(errMsg(x), 5000); }
    }
  };
}