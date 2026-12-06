// PubChem 공식 API (PUG REST, PUG View)만 사용. 초당 5회 이하로 요청한다.
const PUG_REST = "https://pubchem.ncbi.nlm.nih.gov/rest/pug";
const PUG_VIEW = "https://pubchem.ncbi.nlm.nih.gov/rest/pug_view";
export const PAGE = (cid) => `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`;

const MIN_INTERVAL_MS = 1000 / 5 + 10;
let chain = Promise.resolve();
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function throttle() {
  const p = chain.then(async () => {
    const wait = last + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
  });
  chain = p;
  return p;
}

async function get(url, kind = "json", retries = 3) {
  for (let i = 0; i < retries; i++) {
    await throttle();
    const res = await fetch(url, { headers: { "User-Agent": "little-pharmaco/0.1" } });
    if (res.ok) return kind === "json" ? res.json() : res.text();
    if (res.status === 404 || res.status === 400) return null;
    if (res.status === 503 && i < retries - 1) { await sleep(2 ** i * 1000); continue; }
    throw new Error(`PubChem HTTP ${res.status}`);
  }
  return null;
}

export async function nameToCid(name) {
  const url = `${PUG_REST}/compound/name/${encodeURIComponent(name)}/cids/JSON`;
  const d = await get(url);
  return { cid: d?.IdentifierList?.CID?.[0] ?? null, url };
}

export async function properties(cid) {
  const props = "Title,MolecularFormula,MolecularWeight,IUPACName,SMILES,XLogP";
  const url = `${PUG_REST}/compound/cid/${cid}/property/${props}/JSON`;
  const d = await get(url);
  return { props: d?.PropertyTable?.Properties?.[0] ?? {}, url };
}

export async function ghs(cid) {
  const url = `${PUG_VIEW}/data/compound/${cid}/JSON?heading=${encodeURIComponent("GHS Classification")}`;
  const d = await get(url);
  const pictograms = new Map(), signal = new Set(), hazards = new Set(), sources = new Set();
  if (d) {
    const refs = Object.fromEntries((d.Record?.Reference ?? []).map((r) => [r.ReferenceNumber, r]));
    const walk = function* (secs) { for (const s of secs ?? []) { yield s; yield* walk(s.Section); } };
    for (const sec of walk(d.Record?.Section)) {
      for (const info of sec.Information ?? []) {
        const swm = info.Value?.StringWithMarkup ?? [];
        const texts = swm.map((x) => x.String).filter(Boolean);
        if (info.Name === "Pictogram(s)")
          swm.forEach((x) => (x.Markup ?? []).forEach((m) => m.Extra && pictograms.set(m.Extra, m.URL)));
        if (info.Name === "Signal") texts.forEach((t) => signal.add(t));
        if (info.Name === "GHS Hazard Statements") texts.forEach((t) => hazards.add(t));
        const ref = refs[info.ReferenceNumber];
        if (ref?.SourceName) sources.add(ref.SourceName);
      }
    }
  }
  return {
    ghs: {
      pictograms: [...pictograms].map(([name, url]) => ({ name, url })),
      signal: [...signal],
      hazards: [...hazards],
      sources: [...sources].slice(0, 5),
    },
    url,
  };
}

export const png2dUrl = (cid) => `${PUG_REST}/compound/cid/${cid}/PNG?image_size=400x400`;

export async function sdf3d(cid) {
  return get(`${PUG_REST}/compound/cid/${cid}/record/SDF?record_type=3d`, "text");
}
