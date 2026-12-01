// ST5 Nối Google Drive bằng Gmail (OAuth) — Admin siêu thị bấm 1 nút, không cần Apps Script / mã bí mật.
//  POST {action:"start"}      (Admin / quản trị hệ thống, header x-store) → {url} trang chọn Gmail của Google
//  GET  /google/callback       Google quay về (code + state đã ký) → lưu refresh token của siêu thị, tạo thư mục gốc → về lại app
//  POST {action:"status"}     → {connected, email, folder}
//  POST {action:"test"}       → thử đọc thư mục gốc (+ trang tính việc lặp lại nếu đã khai báo)
//  POST {action:"disconnect"} → gỡ quyền, xoá token
import { json, CORS, rest, member, URL_BASE, KEY, appUrl, withStore, storeCode } from "../_shared/common.ts";
import { G_SCOPES, G_CLIENT_ID, G_CLIENT_SECRET, privSet, privDel, ensureRoot, forgetToken, gdrive } from "../_shared/gdrive.ts";

const REDIRECT = URL_BASE + "/functions/v1/google/callback";
const enc = new TextEncoder();
const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function hmac(data: string) {
  const k = await crypto.subtle.importKey("raw", enc.encode(KEY + ":google-state"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data))));
}
async function sign(o: Record<string, unknown>) { const p = b64u(enc.encode(JSON.stringify(o))); return p + "." + (await hmac(p)); }
async function verify(s: string) {
  const [p, sig] = String(s || "").split(".");
  if (!p || !sig || sig !== (await hmac(p))) throw new Error("Liên kết không hợp lệ.");
  const o = JSON.parse(new TextDecoder().decode(unb64u(p)));
  if (!o.t || Date.now() > o.t) throw new Error("Liên kết đã hết hạn — bấm Nối Google Drive lại.");
  return o as { s: string; e: string; t: number };
}
async function canManage(email: string) {
  const r = (await rest(`memberships?select=is_admin,is_super,role&active=eq.true&email=eq.${encodeURIComponent(email)}`))[0];
  return !!r && (r.is_admin || r.is_super || r.role === "owner");
}
const page = (to: string) => new Response(null, { status: 302, headers: { Location: to } });
const audit = (actor: string, action: string, details: Record<string, unknown> = {}) =>
  rest("audit_log", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ actor, action, target: "google", details }) }).catch(() => {});

async function callback(u: URL) {
  let st: { s: string; e: string; t: number };
  try { st = await verify(u.searchParams.get("state") || ""); } catch (e) { return new Response(String((e as Error).message), { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
  return await withStore(st.s, async () => {
    const back = (msg: string) => page(appUrl() + "?google=" + encodeURIComponent(msg) + "#admin");
    try {
      if (u.searchParams.get("error")) return back("huy");
      if (!(await canManage(st.e))) return back("Tài khoản không còn quyền Admin");
      const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ code: u.searchParams.get("code") || "", client_id: G_CLIENT_ID(), client_secret: G_CLIENT_SECRET(), redirect_uri: REDIRECT, grant_type: "authorization_code" }) });
      const tk = await r.json().catch(() => ({}));
      if (!r.ok || !tk.access_token) return back("Google từ chối: " + (tk.error_description || tk.error || r.status));
      const scopes = String(tk.scope || "");
      if (!scopes.includes("auth/drive") || !scopes.includes("auth/spreadsheets")) return back("Chưa tick đủ quyền Drive + Trang tính — bấm Nối lại và tick hết các ô");
      if (!tk.refresh_token) return back("Google không cấp quyền lâu dài — vào myaccount.google.com/permissions gỡ 'Tool sieu thi' rồi nối lại");
      const ui = await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: "Bearer " + tk.access_token } })).json().catch(() => ({}));
      await privSet("GOOGLE_REFRESH_TOKEN", tk.refresh_token);
      await privSet("GOOGLE_EMAIL", String(ui.email || ""));
      forgetToken();
      const name = String((await rest("settings?select=value&key=eq.STORE_NAME"))[0]?.value || storeCode());
      await ensureRoot(`Tool siêu thị ${storeCode()} - ${name}`.slice(0, 120));
      await audit(st.e, "GOOGLE_CONNECT", { google: ui.email || "" });
      return back("ok");
    } catch (e) { return back(String((e as Error).message).slice(0, 160)); }
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url);
  if (req.method === "GET" && u.pathname.endsWith("/callback")) return await callback(u);
  try {
    if (!G_CLIENT_ID() || !G_CLIENT_SECRET()) throw new Error("Máy chủ chưa cài Google (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).");
    const m = await member(req), body = await req.json().catch(() => ({}));
    if (!(await canManage(m.email))) throw new Error("Chỉ Admin siêu thị được nối Google Drive.");
    const get = async (k: string) => (await rest("private_settings?select=value&key=eq." + k))[0]?.value || "";
    if (body.action === "start") {
      const state = await sign({ s: storeCode(), e: m.email, t: Date.now() + 15 * 60_000 });
      const q = new URLSearchParams({ client_id: G_CLIENT_ID(), redirect_uri: REDIRECT, response_type: "code", scope: G_SCOPES.join(" "),
        access_type: "offline", prompt: "consent select_account", include_granted_scopes: "true", state });
      return json({ status: "success", url: "https://accounts.google.com/o/oauth2/v2/auth?" + q });
    }
    if (body.action === "status") {
      const [rt, email, folder] = await Promise.all([get("GOOGLE_REFRESH_TOKEN"), get("GOOGLE_EMAIL"), get("GOOGLE_FOLDER_ID")]);
      return json({ status: "success", connected: !!rt, email, folder: folder ? `https://drive.google.com/drive/folders/${folder}` : "", legacy: !!(await get("DRIVE_UPLOAD_URL")) });
    }
    if (body.action === "test") {
      const out: string[] = [];
      const l = await gdrive({ action: "list", path: [], limit: 5 }); out.push("✅ Đọc được thư mục gốc (" + (l.files || []).length + " file)");
      const sheet = (await rest("settings?select=value&key=eq.RT_SHEET_ID"))[0]?.value;
      if (sheet) {
        try { const s = await gdrive({ action: "sheet_read", sheet: String(sheet) }); out.push(s.ok ? `✅ Đọc được trang tính việc lặp lại "${s.title}" (${(s.values || []).length} dòng)` : "⚠️ Trang tính: " + s.error); }
        catch (e) { out.push("⚠️ Trang tính việc lặp lại: " + String((e as Error).message).slice(0, 120) + " — Gmail vừa nối phải có quyền mở trang tính đó"); }
      }
      return json({ status: "success", message: out.join("\n") });
    }
    if (body.action === "disconnect") {
      const rt = await get("GOOGLE_REFRESH_TOKEN");
      if (rt) await fetch("https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(rt), { method: "POST" }).catch(() => {});
      await privDel("GOOGLE_REFRESH_TOKEN"); await privDel("GOOGLE_EMAIL"); forgetToken();
      await audit(m.email, "GOOGLE_DISCONNECT");
      return json({ status: "success", message: "Đã ngắt Google Drive (thư mục và file trên Drive giữ nguyên)." });
    }
    throw new Error("Lệnh không hợp lệ.");
  } catch (e) { return json({ status: "error", message: String((e as Error).message) }); }
});
