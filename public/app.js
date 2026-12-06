// 작은 파마코 화면 로직. 서버 API(/api/...)만 호출하고 인증키는 다루지 않는다.
// 데스크톱·모바일로 포장할 때는 window.PHARMACO_API에 서버 주소를 넣는다.
const API = (window.PHARMACO_API ?? "").replace(/\/$/, "");
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = { drugs: [], durEnabled: false };
let seq = 0;

async function getJSON(path) {
  const res = await fetch(API + path);
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok && !data.error) data.error = `HTTP ${res.status}`;
  return data;
}

// ---------------------------------------------------------------- 추가·삭제
async function addDrug(q) {
  q = q.trim();
  if (!q) return;
  if (state.drugs.some((d) => d.query === q || d.info?.eng === q.toLowerCase() || d.info?.kor === q)) return;
  const d = { id: ++seq, query: q, info: null, dur: null, durError: null };
  state.drugs.push(d);
  render();
  d.info = await getJSON(`/api/drug?q=${encodeURIComponent(q)}`);
  renderCard(d);
  renderChips();
  if (!d.info.error && state.durEnabled) {
    const kor = d.info.kor || (/[가-힣]/.test(q) ? q : null);
    if (!kor) d.durError = "한글 성분명을 몰라 식약처 병용금기를 찾지 못했습니다. 한글 이름(예: 이부프로펜)으로 검색해 보세요.";
    else {
      const r = await getJSON(`/api/dur?q=${encodeURIComponent(kor)}`);
      if (r.error) d.durError = r.error; else d.dur = r;
    }
    renderDur(d);
  }
  renderPairs();
}

function removeDrug(id) {
  state.drugs = state.drugs.filter((d) => d.id !== id);
  document.getElementById(`card-${id}`)?.remove();
  render();
}

// ---------------------------------------------------------------- 그리기
function render() {
  renderChips();
  $("#empty").hidden = state.drugs.length > 0;
  for (const d of state.drugs) if (!document.getElementById(`card-${d.id}`)) renderCard(d);
  renderPairs();
}

function label(d) {
  const i = d.info;
  if (!i || i.error) return d.query;
  return i.kor && i.kor !== i.props?.Title ? `${i.props?.Title ?? i.eng} (${i.kor})` : i.props?.Title ?? d.query;
}

function renderChips() {
  $("#chips").innerHTML = state.drugs
    .map((d) => `<span class="chip">${esc(label(d))}<button aria-label="${esc(label(d))} 빼기" data-remove="${d.id}">×</button></span>`)
    .join("");
}

function renderCard(d) {
  let el = document.getElementById(`card-${d.id}`);
  if (!el) {
    el = document.createElement("article");
    el.className = "card";
    el.id = `card-${d.id}`;
    $("#cards").prepend(el);
  }
  const i = d.info;
  if (!i) { el.innerHTML = `<p class="loading">${esc(d.query)} 찾는 중…</p>`; return; }
  if (i.error) {
    el.innerHTML = `<div class="card-head"><h2>${esc(d.query)}</h2><button class="remove" data-remove="${d.id}">빼기</button></div>
      <p class="error">${esc(i.error)}</p>`;
    return;
  }
  const p = i.props, g = i.ghs;
  el.innerHTML = `
    <div class="card-head">
      <h2>${esc(p.Title ?? i.eng)}${i.kor ? `<span class="kor">${esc(i.kor)}</span>` : ""}</h2>
      <button class="remove" data-remove="${d.id}">빼기</button>
    </div>
    <div class="grid">
      <div>
        <div class="formula">${formulaHTML(p.MolecularFormula)}</div>
        <dl class="facts">
          <dt>분자량</dt><dd>${esc(p.MolecularWeight)} g/mol</dd>
          <dt>CID</dt><dd>${esc(i.cid)}</dd>
          <dt>IUPAC명</dt><dd>${esc(p.IUPACName ?? "-")}</dd>
          <dt>SMILES</dt><dd><code>${esc(p.SMILES ?? "-")}</code></dd>
          <dt>XLogP</dt><dd>${esc(p.XLogP ?? "-")}</dd>
        </dl>
        <h3>GHS 분류 <small>(원료 물질 취급 시 위험, 복용 부작용 아님)</small></h3>
        ${g.signal.length || g.hazards.length ? `
          <div class="ghs">${g.pictograms.map((x) => `<img src="${esc(x.url)}" alt="${esc(x.name)}" title="${esc(x.name)}">`).join("")}
            <span class="signal">${esc(g.signal.join(" / "))}</span></div>
          <ul class="list">${g.hazards.slice(0, 6).map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
          ${g.hazards.length > 6 ? `<p class="note">외 ${g.hazards.length - 6}건 — PubChem에서 전체 보기</p>` : ""}`
        : `<p class="note">GHS 분류 정보 없음</p>`}
      </div>
      <div class="viz">
        <div class="viz-tabs" role="tablist">
          <button role="tab" aria-selected="true" data-viz="2d">2D 분자도</button>
          <button role="tab" aria-selected="false" data-viz="3d">3D 구조</button>
        </div>
        <div class="viz-body">
          <img src="${esc(i.image2d)}" alt="${esc(p.Title)} 2D 구조식" loading="lazy" data-pane="2d">
          <div class="mol3d" data-pane="3d" hidden></div>
          <div class="viz-tools" data-pane="3d" hidden>
            <button data-style="stick">막대</button><button data-style="sphere">공간 채움</button><button data-style="line">선</button>
            <button data-spin>회전</button>
          </div>
        </div>
      </div>
    </div>
    <h3>병용 주의 — 참고표 <small>(일반 상식 수준, PubChem·식약처 출처 아님)</small></h3>
    ${i.reference.length
      ? `<ul class="list">${i.reference.map((r) => `<li><span class="tag ${r.kind === "충돌" ? "hit" : "dup"}">${esc(r.kind)}</span>${esc(r.other)}: ${esc(r.why)}</li>`).join("")}</ul>`
      : `<p class="note">등록된 참고 정보 없음</p>`}
    <h3>식약처 병용금기</h3>
    <div class="dur" data-dur>${state.durEnabled ? `<p class="loading">불러오는 중…</p>` : `<p class="note">서버에 식약처 인증키가 없어 꺼져 있습니다.</p>`}</div>
    <h3>출처</h3>
    <ul class="links">${Object.entries(i.links).map(([k, v]) => `<li>${esc(k)}: <a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a></li>`).join("")}</ul>`;
  el._viewer = null;
}

function formulaHTML(f) {
  return esc(f ?? "").replace(/(\d+)/g, "<sub>$1</sub>");
}

function renderDur(d) {
  const box = $(`#card-${d.id} [data-dur]`);
  if (!box) return;
  if (d.durError) { box.innerHTML = `<p class="note">${esc(d.durError)}</p>`; return; }
  const r = d.dur;
  if (!r.found) { box.innerHTML = `<p class="note">식약처 병용금기 목록에 '${esc(r.query)}' 제품이 없습니다 (병용금기 성분이 아닐 수 있습니다).</p>`; return; }
  box.innerHTML = `
    <p class="note">${esc(r.ingredient.kor)}(${esc(r.ingredient.eng)})와 함께 쓰면 안 되는 성분 <b>${r.partners.length}</b>개 · 기준 제품: ${esc(r.representative)}</p>
    ${r.partners.length > 8 ? `<input class="dur-filter" placeholder="성분 이름으로 거르기" aria-label="병용금기 성분 거르기">` : ""}
    <div class="dur-scroll"><table class="dur-table">
      <thead><tr><th>성분</th><th>금기 사유</th><th>분류</th></tr></thead>
      <tbody>${r.partners.map((x) => `<tr data-k="${esc((x.kor + " " + x.eng).toLowerCase())}">
        <td>${esc(x.kor)}<br><small>${esc(x.eng)}</small></td><td>${esc(x.reason || "-")}</td><td>${esc(x.className)}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="note">출처: <a href="${esc(r.source)}" target="_blank" rel="noopener">식품의약품안전처 DUR 품목정보 (공공데이터포털)</a></p>`;
}

// ---------------------------------------------------------------- 함께 복용 점검
// 염·수화물 이름이 붙어도 같은 성분으로 본다 (예: 아토르바스타틴칼슘삼수화물 = atorvastatin)
function same(a, b) {
  const n = (s) => String(s ?? "").toLowerCase().replace(/\(.*?\)/g, "").trim();
  const x = n(a), y = n(b);
  if (!x || !y) return false;
  if (/[가-힣]/.test(x)) return x.replace(/\s/g, "").startsWith(y.replace(/\s/g, "")) || y.replace(/\s/g, "").startsWith(x.replace(/\s/g, ""));
  return x.split(/[\s,]+/)[0] === y.split(/[\s,]+/)[0];
}

function pairFindings(A, B) {
  const out = [];
  const a = A.info, b = B.info;
  for (const [X, Y] of [[A, B], [B, A]]) {
    for (const p of X.dur?.partners ?? [])
      if (same(p.eng, Y.info.eng) || same(p.kor, Y.info.kor) || same(p.eng, Y.info.props?.Title))
        out.push({ level: "bad", text: `식약처 병용금기: ${p.reason || "사유 미기재"}` });
  }
  for (const [x, y] of [[a, b], [b, a]])
    for (const r of x.reference ?? [])
      if (r.match.includes(y.eng)) out.push({ level: r.kind === "충돌" ? "bad" : "mid", text: `참고표 [${r.kind}] ${r.why}` });
  return [...new Map(out.map((o) => [o.text, o])).values()];
}

function renderPairs() {
  const ready = state.drugs.filter((d) => d.info && !d.info.error);
  $("#pairs").hidden = ready.length < 2;
  if (ready.length < 2) return;
  const loading = state.durEnabled && ready.some((d) => !d.dur && !d.durError);
  const rows = [];
  for (let i = 0; i < ready.length; i++)
    for (let j = i + 1; j < ready.length; j++) {
      const f = pairFindings(ready[i], ready[j]);
      const level = f.some((x) => x.level === "bad") ? "bad" : f.length ? "mid" : "ok";
      const title = `${label(ready[i])} + ${label(ready[j])}`;
      rows.push(`<div class="pair ${level}"><b>${esc(title)} — ${
        level === "bad" ? "함께 복용 주의(금기)" : level === "mid" ? "효능 중복 주의" : loading ? "확인 중…" : "알려진 충돌 없음"}</b>
        ${f.length ? `<ul>${f.map((x) => `<li>${esc(x.text)}</li>`).join("")}</ul>` : ""}</div>`);
    }
  $("#pair-list").innerHTML = rows.join("") +
    `<p class="note">'알려진 충돌 없음'은 이 앱의 자료에서 찾지 못했다는 뜻이며 안전을 보장하지 않습니다.</p>`;
}

// ---------------------------------------------------------------- 3D 뷰어
async function show3d(card, id) {
  const box = $(".mol3d", card);
  if (card._viewer || box.dataset.state === "loading") return;
  if (!window.$3Dmol) { box.innerHTML = `<div class="viz-msg">3D 뷰어를 불러오지 못했습니다 (인터넷 연결 확인).</div>`; return; }
  box.dataset.state = "loading";
  box.innerHTML = `<div class="viz-msg">3D 구조 불러오는 중…</div>`;
  const res = await fetch(`${API}/api/sdf/${id}`);
  if (!res.ok) {
    box.innerHTML = `<div class="viz-msg">PubChem에 이 물질의 3D 구조가 없습니다.</div>`;
    $(".viz-tools", card).hidden = true;
    box.dataset.state = "none";
    return;
  }
  const sdf = await res.text();
  box.innerHTML = "";
  const v = $3Dmol.createViewer(box, { backgroundColor: "white" });
  v.addModel(sdf, "sdf");
  v.setStyle({}, { stick: { radius: 0.15 }, sphere: { scale: 0.25 } });
  v.zoomTo(); v.render();
  card._viewer = v;
  box.dataset.state = "done";
}

function set3dStyle(card, style) {
  const v = card._viewer; if (!v) return;
  const styles = { stick: { stick: { radius: 0.15 }, sphere: { scale: 0.25 } }, sphere: { sphere: {} }, line: { line: {} } };
  v.setStyle({}, styles[style]); v.render();
}

// ---------------------------------------------------------------- 이벤트
document.addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.remove) return removeDrug(Number(t.dataset.remove));
  if (t.dataset.q) return addDrug(t.dataset.q);
  const card = t.closest(".card");
  if (t.dataset.viz && card) {
    const id = Number(card.id.slice(5));
    const d = state.drugs.find((x) => x.id === id);
    card.querySelectorAll("[data-viz]").forEach((b) => b.setAttribute("aria-selected", String(b === t)));
    card.querySelectorAll("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== t.dataset.viz));
    if (t.dataset.viz === "3d") show3d(card, d.info.cid);
    else if (card._viewer) card._viewer.spin(false);
  }
  if (t.dataset.style && card) set3dStyle(card, t.dataset.style);
  if ("spin" in t.dataset && card?._viewer) { card._spin = !card._spin; card._viewer.spin(card._spin ? "y" : false); }
});

document.addEventListener("input", (e) => {
  if (!e.target.classList.contains("dur-filter")) return;
  const k = e.target.value.trim().toLowerCase();
  e.target.parentElement.querySelectorAll("tbody tr").forEach((tr) => (tr.hidden = k && !tr.dataset.k.includes(k)));
});

$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#q").value;
  $("#q").value = "";
  q.split(/[,，]/).forEach((x) => addDrug(x));
});

getJSON("/api/status").then((s) => {
  state.durEnabled = Boolean(s.dur);
  if (s.durSource) $("#dur-src").href = s.durSource;
});
