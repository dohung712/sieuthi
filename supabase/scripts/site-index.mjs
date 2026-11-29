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
console.log("Trang chọn siêu thị:", stores.length, "siêu thị");