// Google Drive của siêu thị: ưu tiên nối bằng Gmail (OAuth — gdrive.ts); chưa nối thì dùng Apps Script cũ (địa chỉ + mã bí mật ở private_settings)
import { rest, storeCode } from "./common.ts";
import { gdrive, googleReady } from "./gdrive.ts";

const secret = async (k: string) => (await rest("private_settings?select=value&key=eq." + k))[0]?.value as string | undefined;
export async function driveReady() { return (await googleReady()) || (!!(await secret("DRIVE_UPLOAD_URL")) && !!(await secret("DRIVE_UPLOAD_SECRET"))); }
// Phiên bản: nối Gmail = 99 (đủ mọi lệnh); Apps Script hỏi GET → {version}, bản 1 không có version. Nhớ 5 phút để khỏi hỏi mỗi lần.
const verBy = new Map<string, { v: number; at: number }>();   // ST3: theo từng siêu thị
export async function driveVersion() {
  if (await googleReady()) return 99;
  const ver = verBy.get(storeCode());
  if (ver && Date.now() - ver.at < 300_000) return ver.v;
  const url = await secret("DRIVE_UPLOAD_URL");
  if (!url) return 0;
  let v = 1;
  try { const r = await fetch(url, { redirect: "follow" }); const j = JSON.parse(await r.text()); v = Number(j.version) || 1; } catch { v = 1; }
  verBy.set(storeCode(), { v, at: Date.now() });
  return v;
}
export async function drive(payload: Record<string, unknown>) {
  if (await googleReady()) {
    const j = await gdrive(payload as Record<string, any>);
    if (!j.ok) throw new Error("Drive lỗi: " + (j.error || "không rõ"));
    return j;
  }
  const [url, sec] = await Promise.all([secret("DRIVE_UPLOAD_URL"), secret("DRIVE_UPLOAD_SECRET")]);
  if (!url || !sec) throw new Error("Chưa nối Google Drive — Admin vào Quản lý → Cài đặt → bấm 🔗 Nối Google Drive.");
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...payload, secret: sec }), redirect: "follow" });
  const t = await r.text(); let j: any; try { j = JSON.parse(t); } catch { throw new Error("Drive trả lời không hợp lệ (HTTP " + r.status + ")"); }
  if (!j.ok) throw new Error("Drive lỗi: " + (j.error || "không rõ"));
  return j;
}
