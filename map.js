import * as d3 from "./lib/d3.mjs";
import * as topojson from "./lib/topojson-client.mjs";
export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const safeUrl = u => /^https?:\/\//i.test(u) ? esc(u) : "#";
// Epoch notes use markdown links; escape first, then rebuild only http(s) links.
export const md = s => { let out = "", i = 0; const re = /\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g; let m;
  while ((m = re.exec(s))) { out += esc(s.slice(i, m.index)) + `<a href="${safeUrl(m[2])}" target="_blank" rel="noopener">${esc(m[1])}</a>`; i = re.lastIndex; }
  return out + esc(s.slice(i)); };
export const mw = v => v >= 1000 ? (v / 1000).toFixed(1) + " GW" : Math.round(v) + " MW";
export const day = s => new Date(s + "T00:00:00");
export const fmtM = d3.timeFormat("%b %Y"), fmtD = d3.timeFormat("%b %-d, %Y");
const tip = document.body.appendChild(Object.assign(document.createElement("div"), { id: "tip" }));
export const showTip = (e, h) => { tip.innerHTML = h; tip.style.display = "block"; const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - r.width - 8)) + "px"; tip.style.top = Math.max(8, Math.min(e.clientY + 14, innerHeight - r.height - 8)) + "px"; };
export const hideTip = e => { if (e?.pointerType !== "touch") tip.style.display = "none"; };
// Touch and keyboard readers get the same tooltips: replay a pointer move on whatever was tapped or focused.
const replay = (el, x, y) => el.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y }));
addEventListener("pointerdown", e => { if (e.pointerType !== "touch") return; tip.style.display = "none"; if (e.target.closest("svg")) replay(e.target, e.clientX, e.clientY); });
addEventListener("focusin", e => { if (e.target.closest("svg") && e.target.matches(":focus-visible")) { const r = e.target.getBoundingClientRect(); replay(e.target, r.left + Math.min(r.width / 2, 300), r.bottom); } });
addEventListener("focusout", () => tip.style.display = "none"); addEventListener("scroll", () => tip.style.display = "none", { passive: true });
export { d3 };

export async function initMap(data, corp, debtSites, clocksFor) {
  const nil = document.createElement("div"), Q = s => document.querySelector(s) || nil;      // parts that are not on this page are skipped
  const today = day(data.asof), t0 = new Date(2018, 0, 1), t1 = new Date(2030, 11, 31);
  const months = d3.timeMonth.range(t0, t1).map(d => d3.timeDay.offset(d3.timeMonth.offset(d, 1), -1));
  const iToday = months.findIndex(m => m >= today); months[iToday] = today;
  data.sites.forEach(s => { s.o = s.obs.map(o => ({ ...o, mw: o.fac, t: day(o.d) })); s.max = d3.max(s.o, o => o.mw) || 0; s.debt = debtSites.has(s.name); });
  const at = (s, t) => { let r = null; for (const o of s.o) { if (o.t <= t) r = o; else break; } return r; };
  const [us, world] = await Promise.all(["states-10m.json", "countries-110m.json"].map(f => d3.json("lib/" + f)));
  let view = "us", cur = iToday, sel = null, timer = null;
  const W = 860, H = 520, svg = d3.select("#map").attr("viewBox", `0 0 ${W} ${H}`), gl = svg.append("g"), gd = svg.append("g");
  const rs = d3.scaleSqrt([0, 2000], [0, 40]), r = v => rs(v) * (view === "us" ? 1 : .45); let proj;
  function base() {
    const f = view === "us" ? topojson.feature(us, us.objects.states) : { type: "FeatureCollection", features: topojson.feature(world, world.objects.countries).features.filter(x => x.id !== "010") };
    proj = (view === "us" ? d3.geoAlbersUsa() : d3.geoNaturalEarth1()).fitExtent([[6, 6], [W - 6, H - 6]], f);
    gl.selectAll("path").data(f.features).join("path").attr("class", "land").attr("d", d3.geoPath(proj));
  }
  const color = () => "var(--dc)";
  const shown = () => data.sites.filter(s => (view === "us" ? s.country === "United States" : true) && proj([s.lon, s.lat]));
  // Small deterministic spread for sites that share a point (same campus or same town centroid).
  function place(list) { const seen = {}; list.forEach(s => { const p = proj([s.lon, s.lat]), k = p.map(v => Math.round(v / (view === "us" ? 5 : 2))).join(), n = seen[k] = (seen[k] ?? -1) + 1;
    s.xy = n ? [p[0] + (view === "us" ? 11 : 4) * Math.cos(n * 2.1), p[1] + (view === "us" ? 11 : 4) * Math.sin(n * 2.1)] : p; }); }
  function tipHtml(s, o) { return `<b>${esc(s.name)}</b>${o && o.mw ? mw(o.mw) + (o.t > today ? " expected" : " running (estimate)") : o ? "Being built, no power yet" : "Not started"}<br>Planned size: ${mw(s.max)}${s.debt ? "<br>We have the terms of its lease or loan" : ""}`; }
  function draw() {
    const t = months[cur], list = shown(); place(list); list.sort((a, b) => b.max - a.max);
    gd.selectAll("g.dot").data(list, s => s.name).join(e => { const g = e.append("g").attr("class", "dot").attr("tabindex", 0).attr("role", "button");
        g.append("circle").attr("class", "plan"); g.append("circle").attr("class", "run");
        g.on("click", (e, s) => select(s.name)).on("keydown", (e, s) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(s.name); } })
         .on("pointermove", (e, s) => showTip(e, tipHtml(s, at(s, months[cur])))).on("pointerleave", hideTip); return g; })
      .order().classed("sel", s => s.name === sel).attr("transform", s => `translate(${s.xy})`)
      .attr("aria-label", s => `${s.name}, ${mw(at(s, t)?.mw || 0)} at ${fmtM(t)}`).attr("display", s => at(s, t) ? null : "none")
      .each(function (s) { const o = at(s, t), g = d3.select(this);
        g.select(".plan").attr("r", Math.max(view === "us" ? 4 : 2.5, r(s.max))).attr("stroke", color(s)).attr("stroke-opacity", .75);
        g.select(".run").attr("r", o?.mw ? Math.max(1.5, r(o.mw)) : 0).attr("fill", color(s)).attr("fill-opacity", t > today ? .45 : .8); });
    // Readout follows the visible region so the numbers always describe the picture.
    const os = list.map(s => at(s, t)).filter(Boolean), run = d3.sum(os, o => o.mw), cost = d3.sum(os, o => o.cost), q = ttm(t);
    Q("#readout").innerHTML = `<div><span>${t > today ? "Expected for" : "Date"}</span><b>${t.getTime() === today.getTime() ? fmtD(t) : fmtM(t)}</b></div>
      <div><span>Power used ${view === "us" ? "in the United States" : "worldwide"}${t > today ? " (expected)" : ""}</span><b>${mw(run)}</b></div><div><span>Sites with power / being built</span><b>${os.filter(o => o.mw).length} / ${os.filter(o => !o.mw).length}</b></div>
      <div><span>Estimated cost of what is running</span><b>$${Math.round(cost).toLocaleString()}B</b></div>`;
    Q("#time").value = cur; Q("#time").setAttribute("aria-valuetext", fmtM(t));
    d3.selectAll(".cursor").attr("x1", x(t)).attr("x2", x(t));
    if (!sel) feed(t, list);
  }
  function feed(t, list) {
    const ev = list.flatMap(s => s.o.filter(o => o.t <= t).map(o => ({ s, o }))).sort((a, b) => b.o.t - a.o.t).slice(0, 40);
    Q("#side").innerHTML = `<h3>What was seen by ${fmtM(t)}</h3><p class="small muted">Latest first. These are notes by Epoch AI, a research group, from satellite images, permits and company statements${t > today ? ". Dates after today are expected, not certain" : ""}.</p><ol>` +
      ev.map(({ s, o }) => `<li><time>${fmtD(o.t)}${o.t > today ? ", expected" : ""}</time> · ${mw(o.mw)}<br><button class="namebtn" data-site="${esc(s.name)}">${esc(s.name)}</button><br>${md(o.note)}</li>`).join("") + "</ol>";
  }
  const who = a => a.length ? a.map(x => `${esc(x.n)} <span class="muted">(${esc(x.c)})</span>`).join(", ") : '<span class="muted">not known</span>';
  function select(name, jump) {
    const s = data.sites.find(x => x.name === name); if (!s) return; sel = name; history.replaceState(null, "", "#campus=" + encodeURIComponent(name));
    if (view === "us" && s.country !== "United States") setView("world");
    const first = s.o[0], on = s.o.find(o => o.mw > 0);
    Q("#side").innerHTML = `<button id="back">← All activity</button><h3 style="margin-top:12px;font-size:20px">${esc(s.name)}</h3><p class="small"><a href="campus/${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.html">See the page for this site</a> · <button class="namebtn" id="copy">Copy link</button></p><svg id="spark" viewBox="0 0 310 110" role="img" aria-label="Size of this site over time"></svg>
      <p class="small"><b>Chip owner:</b> ${who(s.owner)}<br><b>Users:</b> ${who(s.users)}<br><b>Chips:</b> ${esc(s.chips) || '<span class="muted">not known</span>'}<br>
      <b>Time from first seen to first power:</b> ${on && first.mw === 0 ? Math.round((on.t - first.t) / 2.63e9) + " months" + (on.t > today ? " (expected)" : "") : "not seen"}<br>
      <b>Map position:</b> ${{ address: "street address", road: "the street, not the exact building", locality: "center of the town or county only" }[s.prec]}</p>${clocksFor(name)}
      <details><summary>Sources</summary><div class="small">${s.src.split("\n").map(l => md(l.replace(/^\s*-\s*/, ""))).join("<br>")}<br><a href="${safeUrl(s.sheet)}" target="_blank" rel="noopener">Epoch's calculation sheet</a></div></details>
      <ol>${[...s.o].reverse().map(o => `<li><time>${fmtD(o.t)}${o.t > today ? ", expected" : ""}</time> · ${mw(o.mw)}<br>${md(o.note)}</li>`).join("")}</ol>`;
    Q("#side").scrollTop = 0; Q("#back").onclick = () => { sel = null; history.replaceState(null, "", location.pathname + location.search); draw(); }; Q("#copy").onclick = e => navigator.clipboard.writeText(location.href).then(() => e.target.textContent = "Copied", () => e.target.textContent = location.href);
    const sx = d3.scaleTime([first.t, d3.max([today, s.o.at(-1).t])], [4, 300]), sy = d3.scaleLinear([0, s.max || 1], [88, 16]), sp = d3.select("#spark"), pts = [...s.o, { t: sx.domain()[1], mw: s.o.at(-1).mw }];
    const ln = d3.line(o => sx(o.t), o => sy(o.mw)).curve(d3.curveStepAfter);
    sp.append("path").attr("d", d3.area(o => sx(o.t), 88, o => sy(o.mw)).curve(d3.curveStepAfter)(pts)).attr("fill", color(s)).attr("fill-opacity", .12);
    sp.append("path").attr("d", ln(pts)).attr("fill", "none").attr("stroke", color(s)).attr("stroke-width", 2);
    sp.append("line").attr("x1", sx(today)).attr("x2", sx(today)).attr("y1", 12).attr("y2", 88).attr("stroke", "var(--ink2)");
    sp.append("text").attr("x", 4).attr("y", 104).text(fmtM(first.t)); sp.append("text").attr("x", 304).attr("y", 104).attr("text-anchor", "end").text(fmtM(sx.domain()[1])); sp.append("text").attr("x", 4).attr("y", 11).text("Up to " + mw(s.max));
    draw(); if (jump) Q("#mapsec").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  // --- time strips sharing one x axis with the slider ---
  const TW = 1160, m = { l: 52, r: 86 }, x = d3.scaleTime([t0, t1], [m.l, TW - m.r]);
  const FIVE = ["MSFT", "AMZN", "GOOGL", "META", "ORCL"];
  const ttmF = (t, k) => { let s = 0; for (const c of FIVE) { const q = corp[c].q.filter(q => day(q.end) <= t).slice(-4); if (q.length < 4) return null; s += d3.sum(q, z => z[k]); } return s; };
  const lastQ = day("2026-11-30"), ttm = t => t > d3.timeMonth.offset(lastQ, 1) ? null : { capex: ttmF(t, "capex"), ocf: ttmF(t, "ocf") };
  function strip(sel, h, title, draw) { const s = d3.select(sel).attr("viewBox", `0 0 ${TW} ${h}`); draw(s, h);
    s.append("line").attr("class", "cursor").attr("y1", 6).attr("y2", h - 20).attr("stroke", "var(--ink)").attr("stroke-width", 1.5); }
  const axes = (s, h, y, f) => { s.append("g").selectAll("g").data(y.ticks(4)).join("g").attr("transform", d => `translate(0,${y(d)})`).call(g => { g.append("line").attr("x1", m.l).attr("x2", TW - m.r).attr("stroke", "var(--grid)"); g.append("text").attr("x", m.l - 8).attr("dy", 4).attr("text-anchor", "end").text(f); });
    s.append("g").selectAll("text").data(d3.timeYear.range(t0, t1)).join("text").attr("x", d => x(d)).attr("y", h - 4).text(d3.timeFormat("%Y")); };
  strip("#gw", 170, "", (s, h) => {
    const tot = months.map(t => ({ t, v: d3.sum(data.sites, z => at(z, t)?.mw || 0) / 1000 })), y = d3.scaleLinear([0, d3.max(tot, d => d.v)], [h - 22, 10]).nice(); axes(s, h, y, d => d ? d + " GW" : 0);
    const a = d3.area(d => x(d.t), h - 22, d => y(d.v)), l = d3.line(d => x(d.t), d => y(d.v)), past = tot.slice(0, iToday + 1), fut = tot.slice(iToday);
    s.append("path").attr("d", a(past)).attr("fill", "var(--dc)").attr("fill-opacity", .15); s.append("path").attr("d", a(fut)).attr("fill", "var(--dc)").attr("fill-opacity", .06);
    s.append("path").attr("d", l(past)).attr("fill", "none").attr("stroke", "var(--dc)").attr("stroke-width", 2); s.append("path").attr("d", l(fut)).attr("fill", "none").attr("stroke", "var(--dc)").attr("stroke-width", 2).attr("stroke-opacity", .45);
    s.append("text").attr("x", x(today) - 6).attr("y", y(tot[iToday].v) - 8).attr("text-anchor", "end").text(`Today ${tot[iToday].v.toFixed(1)} GW`); s.append("text").attr("x", TW - m.r + 6).attr("y", y(tot.at(-1).v) + 4).text(tot.at(-1).v.toFixed(1) + " GW");
    hover(s, h, t => { const i = d3.bisectLeft(months, t); const d = tot[Math.min(i, tot.length - 1)]; return `<b>${fmtM(d.t)}</b>${d.v.toFixed(1)} GW${d.t > today ? " expected" : ""}, all sites`; }); });
  strip("#cash", 170, "", (s, h) => {
    const ends = corp.MSFT.q.map(q => day(q.end)).map(t => d3.timeMonth.offset(t, 0)), pts = ends.map(t => ({ t, capex: ttmF(t, "capex"), ocf: ttmF(t, "ocf") })).filter(d => d.capex != null), y = d3.scaleLinear([0, d3.max(pts, d => Math.max(d.capex, d.ocf))], [h - 22, 10]).nice(); axes(s, h, y, d => d ? "$" + d + "B" : 0);
    for (const [k, c, n] of [["ocf", "var(--ink2)", "Cash made"], ["capex", "var(--spend)", "Spent"]]) { s.append("path").attr("d", d3.line(d => x(d.t), d => y(d[k]))(pts)).attr("fill", "none").attr("stroke", c).attr("stroke-width", 2); const e = pts.at(-1);
      s.append("circle").attr("cx", x(e.t)).attr("cy", y(e[k])).attr("r", 4).attr("fill", c); s.append("text").attr("x", x(e.t) + 9).attr("y", y(e[k]) + (e[k] === Math.max(e.capex, e.ocf) ? 0 : 10)).text(`${n} $${Math.round(e[k])}B`); }
    hover(s, h, t => { const d = pts[Math.max(0, d3.bisectRight(pts.map(p => p.t), t) - 1)]; return t > d3.timeMonth.offset(pts.at(-1).t, 3) ? "Not reported yet" : `<b>12 months to ${fmtM(d.t)}</b>Spent $${Math.round(d.capex)}B<br>Cash made $${Math.round(d.ocf)}B`; }); });
  function hover(s, h, f) { s.append("rect").attr("x", m.l).attr("width", TW - m.l - m.r).attr("height", h - 20).attr("fill", "transparent").style("cursor", "ew-resize").style("touch-action", "pan-y")
      .on("pointermove", e => { const t = x.invert(d3.pointer(e)[0]); showTip(e, f(t)); if (e.buttons) go(d3.bisectLeft(months, t)); }).on("pointerdown", e => go(d3.bisectLeft(months, x.invert(d3.pointer(e)[0])))).on("pointerleave", hideTip); }
  const go = i => { cur = Math.max(0, Math.min(months.length - 1, i)); draw(); };
  const stop = () => { clearInterval(timer); timer = null; Q("#play").textContent = "Play"; };
  Q("#time").max = months.length - 1; Q("#time").oninput = e => { stop(); go(+e.target.value); };
  Q("#play").onclick = () => { if (timer) return stop(); sel = null; if (cur >= months.length - 1 || cur === iToday) cur = 36; Q("#play").textContent = "Pause"; timer = setInterval(() => cur >= months.length - 1 ? stop() : go(cur + 1), 130); };
  Q("#today").onclick = () => { stop(); go(iToday); };
  function setView(v) { view = v; document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === v)); base(); }
  document.querySelectorAll("[data-view]").forEach(b => b.onclick = () => { setView(b.dataset.view); draw(); });
  document.addEventListener("click", e => { const b = e.target.closest("[data-site]"); if (b) { stop(); select(b.dataset.site, !b.closest("#side")); } });
  const fromHash = () => { const m = location.hash.match(/^#campus=(.+)$/); if (m) { stop(); select(decodeURIComponent(m[1]), true); } };
  base(); draw(); fromHash(); addEventListener("hashchange", fromHash);
  return { at, today };
}
