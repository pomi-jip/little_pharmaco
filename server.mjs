// 작은 파마코 서버: 정적 화면(public/) + API. 외부 패키지 없이 Node.js 18+ 내장 기능만 사용.
// 식약처 인증키는 브라우저로 보내지 않고 이 서버에서만 쓴다.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import * as pubchem from "./lib/pubchem.mjs";
import * as dur from "./lib/dur.mjs";
import { KOR_TO_ENG, ENG_TO_KOR, isKorean } from "./lib/names.mjs";
import { referenceFor } from "./lib/reference.mjs";

const PORT = Number(process.env.PORT) || 5173;
const ROOT = fileURLToPath(new URL("./public/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json" };

const send = (res, status, body, type = "application/json; charset=utf-8") => {
  res.writeHead(status, { "Content-Type": type, "Access-Control-Allow-Origin": "*" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

async function resolveNames(q) {
  q = q.trim();
  if (isKorean(q)) {
    const eng = KOR_TO_ENG[q.replace(/\s/g, "")];
    if (eng) return { eng, kor: ENG_TO_KOR[eng] ?? q, alias: q };
    const hit = await dur.korToEng(q).catch(() => null);
    return hit ? { eng: hit.eng.toLowerCase().split(/\s+/)[0], kor: hit.kor } : { eng: null, kor: q };
  }
  const eng = q.toLowerCase();
  return { eng, kor: ENG_TO_KOR[eng] ?? null };
}

async function drug(q) {
  const { eng, kor } = await resolveNames(q);
  if (!eng) return { query: q, error: "영문 성분명을 찾지 못했습니다. 영문 성분명(예: ibuprofen)으로 검색해 보세요." };
  const { cid, url: cidUrl } = await pubchem.nameToCid(eng);
  if (cid == null) return { query: q, eng, kor, error: "PubChem에서 찾을 수 없습니다.", links: { "PubChem 이름 검색": cidUrl } };
  const [{ props, url: propsUrl }, { ghs, url: ghsUrl }] = [await pubchem.properties(cid), await pubchem.ghs(cid)];
  return {
    query: q, eng, kor, cid, props, ghs,
    image2d: pubchem.png2dUrl(cid),
    reference: referenceFor(eng),
    links: {
      "PubChem 화합물 페이지": pubchem.PAGE(cid),
      "PUG REST (기본 속성)": propsUrl,
      "PUG View (GHS 분류)": ghsUrl,
    },
  };
}

async function api(url, res) {
  const q = url.searchParams.get("q") ?? "";
  if (url.pathname === "/api/status")
    return send(res, 200, { dur: dur.enabled(), durSource: dur.SOURCE_PAGE });
  if (url.pathname === "/api/drug") {
    if (!q.trim()) return send(res, 400, { error: "검색어가 없습니다." });
    return send(res, 200, await drug(q));
  }
  if (url.pathname === "/api/dur") {
    if (!dur.enabled()) return send(res, 503, { error: "식약처 인증키(MFDS_API_KEY)가 설정되지 않았습니다." });
    if (!q.trim()) return send(res, 400, { error: "한글 성분명이 없습니다." });
    return send(res, 200, { ...(await dur.tabooFor(q)), source: dur.SOURCE_PAGE });
  }
  const m = url.pathname.match(/^\/api\/sdf\/(\d+)$/);
  if (m) {
    const sdf = await pubchem.sdf3d(m[1]);
    return sdf ? send(res, 200, sdf, "chemical/x-mdl-sdfile; charset=utf-8") : send(res, 404, { error: "3D 구조 없음" });
  }
  send(res, 404, { error: "없는 API" });
}

async function serveStatic(pathname, res) {
  const rel = normalize(decodeURIComponent(pathname === "/" ? "/index.html" : pathname)).replace(/^([/\\])+/, "");
  const file = join(ROOT, rel);
  if (!file.startsWith(ROOT)) return send(res, 403, "forbidden", "text/plain");
  try {
    send(res, 200, await readFile(file), TYPES[extname(file)] ?? "application/octet-stream");
  } catch {
    send(res, 404, "not found", "text/plain");
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname.startsWith("/api/")) await api(url, res);
    else await serveStatic(url.pathname, res);
  } catch (e) {
    send(res, 500, { error: e.message });
  }
}).listen(PORT, () => {
  console.log(`작은 파마코: http://localhost:${PORT}`);
  console.log(`식약처 병용금기: ${dur.enabled() ? "사용" : "꺼짐 (.env에 MFDS_API_KEY 필요)"}`);
});
