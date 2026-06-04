"use strict";
// Shared renderer toolkit — inlined into each explorer between the <!--TOOLKIT--> markers.
// Each explorer keeps its own page logic (picker/grid/tabs) + a thin, page-specific openModal
// (modalBody → its applicability header → renderReqBody → showModal). Shared here: el/prov/glyph/
// applicabilityPanel/modal, the row machinery (stripCell · articlesForAny · categoryGroups), and
// the jurisdiction-taxonomy resolver (JUR · resolveLayers & friends — shared so E4 reuses one copy).
const DATA = JSON.parse(document.getElementById("compliance-data").textContent);

const CAT = {
  "legal-documents":"📄 Legal Documents","consent-disclosure":"🔔 Consent & Disclosure",
  "data-rights":"👤 Data Subject Rights","security-technical":"🔒 Security & Technical",
  "breach-records":"🚨 Breach & Records","ai-specific":"🤖 AI-Specific","international":"🌍 International & Cross-Border"
};
const CAT_ORDER = ["legal-documents","consent-disclosure","data-rights","security-technical","breach-records","ai-specific","international"];
const RISK_COLOR = { low:"var(--green)", med:"var(--yellow)", high:"var(--orange)", max:"var(--red)" };
const PROV = (DATA.meta && DATA.meta.provenanceLegend) || { seed:{label:"sourced"}, derived:{label:"our estimate"}, uncertain:{label:"unresolved"}, verified:{label:"we checked this"} };
const PROV_CAVEAT = "our reading of the cited law · not a lawyer's review";

function el(tag, props, ...kids){ const n=document.createElement(tag); if(props) Object.assign(n,props); for(const k of kids) if(k!=null) n.append(k); return n; }
function lvl(c){ return c ? (c.level || "na") : "na"; }
function provOf(c){ return c ? (c.prov || null) : null; }
function provPill(cell){
  const p = provOf(cell); if(!p) return null;
  return el("span",{className:"prov-pill prov-"+p}, el("span",{className:"prov-dot"}), (PROV[p]||{}).label || p);
}
function confBanner(A){
  const conf = (A.verification && A.verification.confidence) || "indicative";
  if(conf === "high") return el("div",{className:"conf-banner conf-high", textContent:"✓ Checked against the cited primary law."});
  return el("div",{className:"conf-banner conf-soft", textContent:"Confidence: "+conf+" — some cells here are our estimate, not vetted. Treat ◐-dotted cells as starting points, not conclusions."});
}
function archetype(id){ return DATA.archetypes.find(a=>a.id===id); }
function tagsEl(req){
  const w = el("span",{className:"row-tags"});
  for(const t of (req.lawTags||[])) w.append(el("span",{className:"ltag "+t, textContent:t}));
  return w;
}

// ---- applicability glyphs + the all-archetypes panel (shared by matrix + by-regulation) ----
const GLYPH = { required:"✓", conditional:"◆", recommended:"○", na:"—" };
function levelClass(level){ return level==="required"?"req":level==="conditional"?"cond":level==="recommended"?"rec":"na"; }
function applicabilityPanel(req){
  const cells = DATA.archetypes.map(a => ({ a, c: req.applicability[a.id] }));
  const counts = { verified:0, seed:0, uncertain:0, derived:0 };
  for(const {c} of cells){ const p = provOf(c); if(p && counts[p]!=null) counts[p]++; }
  const parts = [];
  if(counts.verified) parts.push(counts.verified+" checked");
  if(counts.seed) parts.push(counts.seed+" sourced");
  if(counts.uncertain) parts.push(counts.uncertain+" unresolved");
  if(counts.derived) parts.push(counts.derived+" est.");
  const toggle = el("span",{className:"appl-toggle", textContent:"▾ how each archetype rates"});
  const summary = el("div",{className:"appl-summary"}, el("span",{textContent:"Applicability: "+(parts.join(" · ")||"—")}), toggle);
  const rows = el("div",{className:"appl-rows"});
  for(const {a,c} of cells){
    const L = lvl(c);
    rows.append(el("div",{className:"appl-row"},
      el("span",{textContent:a.num+" "+a.shortName}),
      el("span",{className:"appl-level l-"+levelClass(L), textContent:GLYPH[L]+" "+L}),
      provPill(c) || el("span",{})));
  }
  summary.onclick = ()=>{ const open = rows.classList.toggle("open"); toggle.textContent = open?"▴ hide":"▾ how each archetype rates"; };
  return el("div",{}, el("div",{className:"modal-sec-title", textContent:"Applicability"}), summary, rows,
                     el("div",{className:"prov-caveat", style:"margin-top:0.4rem", textContent:PROV_CAVEAT}));
}

// ---- shared row machinery (by-regulation + by-jurisdiction): glyph strip + category-grouped rows ----
function stripCell(req, a){
  const L = lvl(req.applicability[a.id]);
  return el("span",{className:"strip-cell "+levelClass(L), title:a.shortName+": "+L, textContent:a.num+GLYPH[L]});
}
function articlesForAny(req, keySet){
  const arts = (req.legalBases||[]).filter(lb => keySet.has(lb.regimeKey)).map(lb => lb.article).filter(Boolean);
  return [...new Set(arts)].join(" · ");
}
// Category-grouped requirement rows. keySet picks which articles annotate each row; onOpen(req)
// wires the page's own modal. Returns an array of .cat section elements (no matching categories → []).
function categoryGroups(reqs, keySet, onOpen){
  const byCat = {}; reqs.forEach(r => (byCat[r.category] ||= []).push(r));
  const out = [];
  for(const cat of CAT_ORDER){
    const items = byCat[cat]; if(!items || !items.length) continue;
    const sec = el("div",{className:"cat"});
    sec.append(el("div",{className:"cat-title", textContent: CAT[cat]+" ("+items.length+")"}));
    for(const req of items){
      const row = el("div",{className:"row", tabIndex:0, role:"button"});
      const strip = el("div",{className:"strip"}); for(const a of DATA.archetypes) strip.append(stripCell(req, a));
      row.append(
        el("div",{className:"row-body"}, el("div",{className:"row-name"}, req.name, el("span",{className:"row-art", textContent: articlesForAny(req, keySet)})), strip),
        el("div",{className:"row-chevron", textContent:"ⓘ"}));
      const open = ()=>onOpen(req); row.onclick = open;
      row.onkeydown = e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); open(); } };
      sec.append(row);
    }
    out.push(sec);
  }
  return out;
}

// ---- jurisdiction taxonomy resolver (E3 by-jurisdiction; shared so E4 compare reuses one copy) ----
// Containment via parent (us-states→us, austria/norway→eu, ca-qc→canada); `global` is always-on.
const JUR = (DATA.meta && DATA.meta.jurisdictions) || {};
const regimesByJur = {};
for(const [rk, rg] of Object.entries((DATA.meta && DATA.meta.regimes) || {})){ const j = rg.jurisdictionKey; if(j) (regimesByJur[j] ||= []).push(rk); }
function ancestorsOf(key){ const out=[]; const seen=new Set(); let k = JUR[key] && JUR[key].parent;
  while(k && !seen.has(k)){ seen.add(k); out.push(k); k = JUR[k] && JUR[k].parent; } return out; }
function resolveLayers(selected){
  const sel = [...selected].filter(k => JUR[k]);
  const pulled = new Set();
  for(const k of sel) for(const a of ancestorsOf(k)) if(!selected.has(a)) pulled.add(a);
  const layers = [];
  for(const k of sel) if(k !== "global") layers.push({ key:k, kind:"selected" });
  for(const k of pulled) if(k !== "global") layers.push({ key:k, kind:"pulled",
      via: sel.filter(s => ancestorsOf(s).includes(k)) });
  layers.push({ key:"global", kind:"global" });
  return layers;
}
function regimeKeySet(node){ return new Set(regimesByJur[node] || []); }
function reqsForKeys(keySet){ return DATA.requirements.filter(r => (r.legalBases || []).some(lb => keySet.has(lb.regimeKey))); }

// ---- shared modal: shell (head) + the identical legal-bases/penalties/sources body + open/close ----
function modalBody(req){
  const m = document.getElementById("modal"); m.replaceChildren();
  const head = el("div",{className:"modal-head"},
    el("h2",{id:"modal-title", textContent:req.name}),
    el("button",{className:"modal-close", textContent:"✕", title:"Close", onclick:closeModal}));
  const body = el("div",{className:"modal-body"});
  m.append(head, body);
  return body;
}
function renderReqBody(body, req){
  if(req.legalBases && req.legalBases.length){
    body.append(el("div",{className:"modal-sec-title", textContent:"Legal bases"}));
    for(const lb of req.legalBases){
      const b = el("div",{className:"basis"});
      const line = el("div",{}, el("span",{className:"basis-regime", textContent:lb.regime}));
      if(lb.article) line.append(el("span",{className:"basis-art", textContent:lb.article}));
      b.append(line);
      if(lb.note) b.append(el("div",{className:"basis-note", textContent:lb.note}));
      if(lb.url) b.append(el("a",{href:lb.url, target:"_blank", rel:"noopener noreferrer", textContent:lb.url}));
      body.append(b);
    }
  }
  if(req.penalties){
    body.append(el("div",{className:"modal-sec-title", textContent:"Penalty exposure"}));
    body.append(el("div",{className:"penalty-box", textContent:req.penalties}));
  }
  if(req.sources && req.sources.length){
    body.append(el("div",{className:"modal-sec-title", textContent:"Sources"}));
    for(const s of req.sources){
      const row = el("div",{className:"src"});
      const left = el("div",{},
        el("a",{href:s.url, target:"_blank", rel:"noopener noreferrer", textContent:s.title}),
        el("div",{className:"src-pub", textContent:[s.publisher,s.date].filter(Boolean).join(" · ")}));
      row.append(left, el("span",{className:"vbadge "+(s.verified?"v-yes":"v-no"), textContent:s.verified?"link OK":"link unchecked"}));
      body.append(row);
    }
  }
}
function showModal(){ document.getElementById("modal-overlay").classList.add("open"); }
function closeModal(){ document.getElementById("modal-overlay").classList.remove("open"); }
document.getElementById("modal-overlay").addEventListener("click", e=>{ if(e.target.id==="modal-overlay") closeModal(); });
document.addEventListener("keydown", e=>{ if(e.key==="Escape") closeModal(); });
