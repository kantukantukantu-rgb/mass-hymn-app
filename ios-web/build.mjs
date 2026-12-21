// 아이폰용 웹 버전 만들기 (GitHub Actions에서 하루 두 번 + 파일을 올릴 때마다 실행)
// - 원본 www/index.html 은 읽기만 하고 바꾸지 않음. site/ 폴더에 사본을 만들어 아이폰용 부분만 덧붙임.
// - 굿뉴스 매일미사 페이지를 앱이 요청하는 주소 그대로 받아, 필요한 부분만 남겨 pages.json 에 저장.
import { DOMParser } from "linkedom";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const html = fs.readFileSync(path.join(root, "www", "index.html"), "utf8");

// 원본 화면의 파서를 그대로 가져와, 줄인 페이지를 앱이 똑같이 읽는지 확인하는 데 씀
class SafeDOMParser extends DOMParser {   // linkedom 은 <html> 없는 조각을 못 읽어서 감싸 줌
  parseFromString(str, type){ const s = String(str ?? ""); return super.parseFromString(/<html[\s>]/i.test(s) ? s : `<html><head></head><body>${s}</body></html>`, type); }
}
globalThis.DOMParser = SafeDOMParser;
const a = html.indexOf("function parseGoodnews(html, k){");
const b = a >= 0 ? html.indexOf("\n/*", a + 10) : -1;
const parseGoodnews = (a >= 0 && b > a) ? new Function(html.slice(a, b) + "\nreturn parseGoodnews;")() : null;

const GN = "https://maria.catholic.or.kr";
const FAKE = process.env.GN_FAKE_DIR;   // 시험용
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function getHtml(url){
  if (FAKE){
    const id = (url.match(/missaid=(\d+)/) || [])[1], d = (url.match(/gomonth=([\d-]+)/) || [])[1], t = /missatype=MO/.test(url) ? "MO" : "DA";
    for (const f of [`${t}_${d}_${id}.html`, `${t}_${d}.html`]){ const p = path.join(FAKE, f); if (fs.existsSync(p)) return fs.readFileSync(p, "utf8"); }
    return "<html><body>not found</body></html>";
  }
  await sleep(300);   // 굿뉴스에 부담 주지 않게 천천히
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (bitgaram-liturgy ios web; parish use)" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return await r.text();
}
// 페이지에서 앱이 쓰는 부분만 남김: 날짜 목록, 전례일 줄, 추천 성가 표, 입당송·영성체송
function trim(full){
  const d = new SafeDOMParser().parseFromString(full, "text/html");
  const parts = [];
  const ed = d.querySelector("ul.eday"); if (ed) parts.push(ed.outerHTML);
  const t = d.querySelector("p.m_t_today01"); if (t) parts.push(t.outerHTML);
  const tb = d.querySelector("table.rcmd"); if (tb) parts.push(tb.outerHTML);
  for (const h of d.querySelectorAll("h3.bd_tit")){
    if (/^(입당송|영성체송)$/.test(h.textContent.trim())){ parts.push(h.outerHTML); if (h.nextElementSibling) parts.push(h.nextElementSibling.outerHTML); }
  }
  const small = `<html><body>${parts.join("\n")}</body></html>`;
  // 줄인 페이지를 원본 파서로 읽은 결과가 원래 페이지와 같을 때만 줄인 것을 씀
  if (parseGoodnews){
    const k = "x"; try { if (JSON.stringify(parseGoodnews(full, k)) === JSON.stringify(parseGoodnews(small, k))) return small; } catch(_){}
    return full;
  }
  return full;
}
const keyOf = url => `${/missatype=MO/.test(url) ? "MO" : "DA"}|${(url.match(/gomonth=([\d-]+)/)||[])[1]||""}|${(url.match(/missaid=(\d+)/)||[])[1]||""}`;
const out = { generated: new Date().toISOString(), pages: {}, problems: [] };
async function grab(url){
  try { const h = await getHtml(url); out.pages[keyOf(url)] = trim(h); return h; }
  catch (e){ out.problems.push(`${keyOf(url)}: ${e.message}`); return null; }
}

// 한국 날짜 기준 이틀 전 ~ 16일 뒤
const pad = n => String(n).padStart(2, "0");
const kst = new Date(Date.now() + 9*3600e3);
const keyAt = n => { const d = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + n)); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`; };
const isFirstSat = k => { const [y,m,d] = k.split("-").map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay() === 6 && d <= 7; };
const months = new Set();
for (let n = -2; n <= 16; n++){
  const k = keyAt(n);
  const h = await grab(`${GN}/mi_pr/missa/missa.asp?menu=missa&gomonth=${k}&missatype=DA`);
  if (h && parseGoodnews){   // 미사가 여러 대인 날(성탄 등): 미사별 페이지도 받음
    const p = parseGoodnews(h, k);
    if (!p.day) out.problems.push(`DA|${k}: 전례일 줄을 못 찾음 (형식 변경?)`);
    if (p.masses.length > 1) for (const m of p.masses) if (m.label !== p.day) await grab(`${GN}/mi_pr/missa/missa.asp?menu=missa&missaid=${m.id}&gomonth=${k}&missatype=DA`);
  }
  if (isFirstSat(k)) months.add(k.slice(0,7));
}
for (const m of months) await grab(`${GN}/mi_pr/missa/missa.asp?menu=missa&gomonth=${m}&missatype=MO`);

const n = Object.keys(out.pages).length;
console.log(`받은 페이지 ${n}개, 문제 ${out.problems.length}건`); out.problems.forEach(p => console.log("  문제:", p));
if (n === 0){ console.error("하나도 받지 못함 → 배포하지 않음 (이전 웹 버전이 그대로 유지됨)"); process.exit(1); }

// site/ : 원본 화면 사본 + 아이폰용 부분
const site = path.join(here, "site");
fs.rmSync(site, { recursive: true, force: true }); fs.mkdirSync(site, { recursive: true });
let page = html;
page = page.replace(/(<meta name="viewport"[^>]*>)/, `$1
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="빛가람 전례">
<link rel="apple-touch-icon" href="icon-180.png">`);
page = page.replace("<body>", `<body>\n<script src="ios-shim.js"></script>`);   // 화면 코드보다 먼저 실행
fs.writeFileSync(path.join(site, "index.html"), page);
fs.writeFileSync(path.join(site, "pages.json"), JSON.stringify(out));
for (const f of ["ios-shim.js", "icon-180.png"]) fs.copyFileSync(path.join(here, f), path.join(site, f));
fs.writeFileSync(path.join(site, ".nojekyll"), "");
console.log("site/ 준비 완료");
