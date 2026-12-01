// ST5 Google Drive / Sheets nối bằng Gmail (OAuth) — thay Apps Script. Admin bấm "Nối Google Drive" → chọn Gmail → Cho phép;
// máy chủ giữ refresh token của siêu thị (private_settings GOOGLE_REFRESH_TOKEN) và tự lấy access token khi cần.
// Hàm gdrive(payload) nhận ĐÚNG các lệnh của Apps Script cũ (upload, latest, list, get, delete, sheet_read, sheet_col, sheet_row, sheet)
// và trả lời cùng dạng → mọi chỗ đang gọi drive() giữ nguyên.
import { rest, storeCode } from "./common.ts";

export const G_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/drive", "https://www.googleapis.com/auth/spreadsheets"];
export const G_CLIENT_ID = () => Deno.env.get("GOOGLE_CLIENT_ID") || "";
export const G_CLIENT_SECRET = () => Deno.env.get("GOOGLE_CLIENT_SECRET") || "";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const DAPI = "https://www.googleapis.com/drive/v3", UAPI = "https://www.googleapis.com/upload/drive/v3", SAPI = "https://sheets.googleapis.com/v4/spreadsheets";

const priv = async (k: string) => (await rest("private_settings?select=value&key=eq." + k))[0]?.value as string | undefined;
export async function privSet(k: string, v: string) {
  await rest("private_settings?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ key: k, value: v, updated_at: new Date().toISOString() }) });
}
export async function privDel(k: string) { await rest("private_settings?key=eq." + k, { method: "DELETE" }); }
export const googleReady = async () => !!(await priv("GOOGLE_REFRESH_TOKEN"));

// access token theo siêu thị (nhớ tới gần hết hạn)
const tokBy = new Map<string, { t: string; exp: number }>();
async function token() {
  const c = tokBy.get(storeCode()); if (c && c.exp > Date.now() + 60_000) return c.t;
  const rt = await priv("GOOGLE_REFRESH_TOKEN"); if (!rt) throw new Error("Chưa nối Google Drive (Admin: Quản lý → Cài đặt → Nối Google Drive).");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: G_CLIENT_ID(), client_secret: G_CLIENT_SECRET(), refresh_token: rt, grant_type: "refresh_token" }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(j.error === "invalid_grant" ? "Google Drive đã bị ngắt (Gmail đổi mật khẩu / gỡ quyền) — Admin bấm Nối Google Drive lại." : "Google từ chối: " + (j.error_description || j.error || r.status));
  tokBy.set(storeCode(), { t: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3000) * 1000 });
  return j.access_token as string;
}
export function forgetToken() { tokBy.delete(storeCode()); folderBy.delete(storeCode()); }
async function g(url: string, init: RequestInit = {}, raw = false): Promise<any> {
  const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + (await token()), ...(init.headers || {}) } });
  if (raw) { if (!r.ok) throw new Error("Google lỗi HTTP " + r.status); return r; }
  const t = await r.text(); let j: any; try { j = t ? JSON.parse(t) : {}; } catch { j = { raw: t }; }
  if (!r.ok) throw new Error("Google: " + (j.error?.message || r.status));
  return j;
}
const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const folderUrl = (id: string) => `https://drive.google.com/drive/folders/${id}`;

// Thư mục gốc của siêu thị (tạo lúc nối). Nhớ id thư mục con theo đường dẫn để khỏi hỏi lại.
const folderBy = new Map<string, Map<string, string>>();
async function rootId() {
  const id = await priv("GOOGLE_FOLDER_ID"); if (id) return id;
  throw new Error("Chưa có thư mục gốc Google Drive — Admin bấm Nối Google Drive lại.");
}
export async function ensureRoot(name: string) {
  const old = await priv("GOOGLE_FOLDER_ID");
  if (old) { try { const f = await g(`${DAPI}/files/${old}?fields=id,trashed`); if (!f.trashed) return old; } catch { /* thư mục cũ mất → tạo mới */ } }
  const f = await g(`${DAPI}/files?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER_MIME }) });
  await privSet("GOOGLE_FOLDER_ID", f.id);
  return f.id as string;
}
async function walk(path: unknown[]) {
  let id = await rootId(); const folders: { name: string; id: string; url: string }[] = [];
  const cache = folderBy.get(storeCode()) || new Map<string, string>(); folderBy.set(storeCode(), cache);
  for (const p of path || []) {
    const name = String(p ?? "").trim(); if (!name) continue;
    const key = id + "/" + name; let sub = cache.get(key);
    if (!sub) {
      const l = await g(`${DAPI}/files?fields=files(id)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true&q=${encodeURIComponent(`'${id}' in parents and name = '${q(name)}' and mimeType = '${FOLDER_MIME}' and trashed = false`)}`);
      sub = l.files?.[0]?.id || (await g(`${DAPI}/files?fields=id&supportsAllDrives=true`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [id] }) })).id;
      cache.set(key, sub!);
    }
    id = sub!; folders.push({ name, id, url: folderUrl(id) });
  }
  return { id, folders };
}
const b64 = (buf: ArrayBuffer) => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const FILE_F = "id,name,mimeType,modifiedTime,size,webViewLink,parents";
const meta = (f: any) => ({ id: f.id, name: f.name, mime: f.mimeType, updated: f.modifiedTime, size: Number(f.size) || 0, url: f.webViewLink });
async function download(f: any) {
  // File Google (Sheets / Docs) không tải thẳng được → xuất ra xlsx / pdf
  const url = /^application\/vnd\.google-apps\.spreadsheet$/.test(f.mimeType) ? `${DAPI}/files/${f.id}/export?mimeType=${encodeURIComponent("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}`
    : /^application\/vnd\.google-apps\./.test(f.mimeType) ? `${DAPI}/files/${f.id}/export?mimeType=application/pdf` : `${DAPI}/files/${f.id}?alt=media&supportsAllDrives=true`;
  return b64(await (await g(url, {}, true)).arrayBuffer());
}
async function listIn(folder: string, limit = 300) {
  const l = await g(`${DAPI}/files?orderBy=modifiedTime desc&pageSize=${Math.min(1000, limit)}&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(${FILE_F})&q=${encodeURIComponent(`'${folder}' in parents and trashed = false and mimeType != '${FOLDER_MIME}'`)}`);
  return (l.files || []) as any[];
}
const A1 = (n: number) => { let s = ""; for (n = Math.floor(n); n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const tabRef = (t: string) => `'${String(t).replace(/'/g, "''")}'`;
async function sheetMeta(id: string) { return await g(`${SAPI}/${encodeURIComponent(id)}?fields=properties.title,sheets.properties(sheetId,title)`); }

export async function gdrive(d: Record<string, any>): Promise<any> {
  const V = { ok: true, version: 99 };
  switch (d.action) {
    case "delete":
      for (const id of (d.ids || []) as string[]) { try { await g(`${DAPI}/files/${encodeURIComponent(id)}?supportsAllDrives=true`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) }); } catch { /* bỏ qua */ } }
      return V;
    case "latest": {
      const w = await walk(d.path || []), files = (await listIn(w.id, 200)).filter((f) => /\.(xlsx|xls|csv)$/i.test(f.name || ""));
      const folder = { id: w.id, url: folderUrl(w.id) };
      if (!files.length) return { ...V, file: null, folder };
      const best = files[0], m = meta(best), fresh = !d.since || m.updated > d.since || m.id !== d.since_id;
      return { ...V, file: { id: m.id, name: m.name, mime: m.mime, updated: m.updated }, folder, data: fresh ? await download(best) : "" };
    }
    case "list": {
      const w = await walk(d.path || []);
      return { ...V, folder: { id: w.id, url: folderUrl(w.id) }, files: (await listIn(w.id, d.limit || 300)).map(meta) };
    }
    case "get": {
      const w = await walk(d.path || []), f = await g(`${DAPI}/files/${encodeURIComponent(d.id)}?supportsAllDrives=true&fields=${FILE_F}`);
      if (!(f.parents || []).includes(w.id)) return { ok: false, error: "file không nằm trong thư mục được phép" };
      return { ...V, file: meta(f), data: await download(f) };
    }
    case "sheet_read": {
      const m = await sheetMeta(d.sheet), tabs = (m.sheets || []).map((s: any) => s.properties.title);
      const tab = d.tab ? tabs.find((t: string) => t === d.tab) : tabs[0];
      if (!tab) return { ok: false, error: "không thấy tab " + d.tab };
      const v = await g(`${SAPI}/${encodeURIComponent(d.sheet)}/values/${encodeURIComponent(tabRef(tab))}?valueRenderOption=FORMATTED_VALUE`);
      const rows: string[][] = (v.values || []).slice(0, 500).map((r: unknown[]) => r.map((x) => String(x ?? "")));
      const w = rows.reduce((a, r) => Math.max(a, r.length), 0);   // Apps Script trả bảng đủ cột → đệm ô trống
      return { ...V, title: m.properties?.title, tab, values: rows.map((r) => r.concat(Array(w - r.length).fill(""))) };
    }
    case "sheet_col": {
      const vals = ((d.values || []) as unknown[]).slice(0, 500).map((v) => [String(v ?? "").slice(0, 500)]);
      if (vals.length) {
        const c = A1(Number(d.col)), r0 = Number(d.row) || 2;
        await g(`${SAPI}/${encodeURIComponent(d.sheet)}/values/${encodeURIComponent(`${tabRef(d.tab)}!${c}${r0}:${c}${r0 + vals.length - 1}`)}?valueInputOption=RAW`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: vals }) });
      }
      return { ...V, n: vals.length };
    }
    case "sheet_row": {
      let row = Number(d.row) || 0;
      if (!row) {
        const c = A1(Number(d.key) || 2), v = await g(`${SAPI}/${encodeURIComponent(d.sheet)}/values/${encodeURIComponent(`${tabRef(d.tab)}!${c}:${c}`)}`);
        let last = 1; (v.values || []).forEach((r: unknown[], i: number) => { if (String(r?.[0] ?? "").trim()) last = i + 1; });
        row = last + 1;
      }
      const data = ((d.cells || []) as [number, unknown][]).slice(0, 40).map(([c, val]) => ({ range: `${tabRef(d.tab)}!${A1(Number(c))}${row}`, values: [[val]] }));
      if (data.length) await g(`${SAPI}/${encodeURIComponent(d.sheet)}/values:batchUpdate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ valueInputOption: "USER_ENTERED", data }) });
      return { ...V, row };
    }
    case "sheet": {
      const m = await sheetMeta(d.sheet), have = new Map<string, number>((m.sheets || []).map((s: any) => [s.properties.title, s.properties.sheetId]));
      const add = ((d.tabs || []) as any[]).filter((t) => !have.has(t.name)).map((t) => ({ addSheet: { properties: { title: t.name } } }));
      if (add.length) { const r = await g(`${SAPI}/${encodeURIComponent(d.sheet)}:batchUpdate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requests: add }) }); (r.replies || []).forEach((x: any) => have.set(x.addSheet.properties.title, x.addSheet.properties.sheetId)); }
      for (const t of (d.tabs || []) as any[]) {
        await g(`${SAPI}/${encodeURIComponent(d.sheet)}/values/${encodeURIComponent(tabRef(t.name))}:clear`, { method: "POST" });
        const rows: unknown[][] = t.rows || []; if (!rows.length) continue;
        const w = rows.reduce((a, r) => Math.max(a, r.length), 1);
        await g(`${SAPI}/${encodeURIComponent(d.sheet)}/values/${encodeURIComponent(`${tabRef(t.name)}!A1`)}?valueInputOption=RAW`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values: rows.map((r) => r.concat(Array(w - r.length).fill(""))) }) });
        await g(`${SAPI}/${encodeURIComponent(d.sheet)}:batchUpdate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requests: [{ updateSheetProperties: { properties: { sheetId: have.get(t.name), gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } }] }) }).catch(() => {});
      }
      return V;
    }
    default: {   // upload (không có action) — giống Apps Script: path nhiều cấp, hoặc sub = 1 thư mục con
      const w = await walk(Array.isArray(d.path) ? d.path : (d.sub ? [d.sub] : []));
      const bytes = unb64(String(d.data || "")), mime = d.mime || "application/octet-stream", bnd = "st" + crypto.randomUUID().replace(/-/g, "");
      const head = new TextEncoder().encode(`--${bnd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: d.name || "file", parents: [w.id] })}\r\n--${bnd}\r\nContent-Type: ${mime}\r\n\r\n`);
      const tail = new TextEncoder().encode(`\r\n--${bnd}--`), body = new Uint8Array(head.length + bytes.length + tail.length);
      body.set(head, 0); body.set(bytes, head.length); body.set(tail, head.length + bytes.length);
      const f = await g(`${UAPI}/files?uploadType=multipart&supportsAllDrives=true&fields=${FILE_F}`, { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${bnd}` }, body });
      try { await g(`${DAPI}/files/${f.id}/permissions?supportsAllDrives=true`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "reader", type: "anyone" }) }); } catch { /* bỏ qua */ }
      return { ...V, id: f.id, url: f.webViewLink, name: f.name, size: Number(f.size) || bytes.length, folders: w.folders };
    }
  }
}
