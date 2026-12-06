// 식약처 DUR 품목정보 › 병용금기 (공공데이터포털). 인증키는 서버 환경변수 MFDS_API_KEY에만 둔다.
// 데이터가 '제품 × 상대 제품' 단위라서, 성분의 대표 제품 하나를 골라 상대 성분별로 묶는다.
const BASE = "https://apis.data.go.kr/1471000/DURPrdlstInfoService03/getUsjntTabooInfoList03";
export const SOURCE_PAGE = "https://www.data.go.kr/data/15059486/openapi.do";
const MAX_PAGES = 10; // 500행 × 10
const cache = new Map();

export const enabled = () => Boolean(process.env.MFDS_API_KEY);

async function call(params) {
  const q = new URLSearchParams({ serviceKey: process.env.MFDS_API_KEY, type: "json", ...params });
  const res = await fetch(`${BASE}?${q}`);
  const d = await res.json().catch(() => null);
  if (!d?.header) throw new Error("식약처 API 응답을 읽지 못했습니다 (인증키 확인 필요)");
  if (d.header.resultCode !== "00") throw new Error(`식약처 API 오류: ${d.header.resultMsg}`);
  return d.body;
}

/** 한글 성분명(또는 제품명)으로 병용금기 상대 성분 목록을 찾는다. */
export async function tabooFor(korName) {
  const key = korName.trim();
  if (cache.has(key)) return cache.get(key);
  const first = await call({ itemName: key, numOfRows: "100", pageNo: "1" });
  const items = first.items ?? [];
  if (!items.length) {
    const r = { query: key, found: false, partners: [] };
    cache.set(key, r);
    return r;
  }
  // 검색어와 성분명이 맞는 제품만 쓰고, 그중 단일 성분 제품을 대표로 고른다
  const n = (x) => String(x ?? "").replace(/\s/g, "");
  const own = items.filter((i) => n(i.INGR_KOR_NAME).startsWith(n(key)) || n(key).startsWith(n(i.INGR_KOR_NAME)));
  // 성분명이 맞는 행이 없으면 이 성분 자체는 병용금기 대상이 아니다
  // (복합제 이름에만 들어 있는 경우 다른 성분의 금기를 잘못 보여 주지 않는다)
  const rep = own.find((i) => i.MIX === "단일") ?? own[0];
  if (!rep) {
    const r = { query: key, found: false, partners: [] };
    cache.set(key, r);
    return r;
  }
  const partners = new Map();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const body = await call({ itemSeq: rep.ITEM_SEQ, numOfRows: "500", pageNo: String(page) });
    for (const i of body.items ?? []) {
      const code = i.MIXTURE_INGR_CODE;
      if (!partners.has(code))
        partners.set(code, {
          kor: i.MIXTURE_INGR_KOR_NAME,
          eng: i.MIXTURE_INGR_ENG_NAME,
          reason: i.PROHBT_CONTENT || "",
          className: i.MIXTURE_CLASS_NAME || "",
          example: i.MIXTURE_ITEM_NAME,
        });
    }
    if (page * 500 >= body.totalCount) break;
  }
  const r = {
    query: key,
    found: true,
    ingredient: { kor: rep.INGR_KOR_NAME, eng: rep.INGR_ENG_NAME, code: rep.INGR_CODE },
    representative: rep.ITEM_NAME,
    partners: [...partners.values()].sort((a, b) => a.kor.localeCompare(b.kor, "ko")),
  };
  cache.set(key, r);
  return r;
}

/** 한글 이름 → 영문 성분명 (DUR 데이터에 있는 경우) */
export async function korToEng(korName) {
  if (!enabled()) return null;
  const body = await call({ itemName: korName.trim(), numOfRows: "5", pageNo: "1" });
  const items = body.items ?? [];
  const it = items.find((i) => i.MIX === "단일" && i.ITEM_NAME.includes(korName.trim())) ?? items.find((i) => i.MIX === "단일");
  return it ? { eng: it.INGR_ENG_NAME, kor: it.INGR_KOR_NAME } : null;
}
