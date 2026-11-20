const { Plugin, MarkdownRenderChild } = require("obsidian");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/* ---------- parsing ---------- */

// "2026", "2026-03", "2026-03-12", "500 BCE", "44-03-15 BCE", "-500", "70 CE"
function parseDate(str) {
  const m = /^\s*(-)?(\d{1,6})(?:-(\d{1,2}))?(?:-(\d{1,2}))?\s*(BCE|BC|CE|AD)?\s*$/i.exec(str);
  if (!m) return null;
  const era = m[5] ? (/^b/i.test(m[5]) ? "BCE" : "CE") : m[1] ? "BCE" : null;
  const d = { num: +m[2], mo: m[3] ? +m[3] : 0, day: m[4] ? +m[4] : 0, era, explicitEra: !!m[5] };
  return d;
}

// Fractional astronomical year (there is no year 0: 1 BCE -> 0, 1 CE -> 1).
function toYear(d, era) {
  const y = era === "BCE" ? -(d.num - 1) : d.num;
  if (d.mo > 12 || (d.mo === 0 && d.day)) return null;
  let doy = 0;
  if (d.mo) {
    const dim = (i) => DAYS[i] + (i === 1 && isLeap(y) ? 1 : 0);
    if (d.day > dim(d.mo - 1)) return null;
    for (let i = 0; i < d.mo - 1; i++) doy += dim(i);
    doy += d.day ? d.day - 1 : 0;
  }
  return y + doy / (isLeap(y) ? 366 : 365);
}

function label(d, era, withEra) {
  let s = (d.day ? d.day + " " : "") + (d.mo ? MONTHS[d.mo - 1] + " " : "") + d.num;
  if (withEra && (era === "BCE" || d.explicitEra)) s += " " + era;
  return s;
}

// Syntax:  - [2026] Title | description      - [500 BCE ~ 300 BCE] Title
function parseSource(src) {
  const opts = { layout: "alternate" };
  const events = [];
  const errors = [];
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const opt = /^(layout)\s*:\s*(\w+)$/i.exec(line);
    if (opt) { opts.layout = opt[2].toLowerCase(); continue; }
    const m = /^[-*]\s*\[([^\]]+)\]\s*(.*)$/.exec(line);
    if (!m) { errors.push(line); continue; }
    const [a, b] = m[1].split("~");
    const da = parseDate(a);
    const db = b !== undefined ? parseDate(b) : null;
    if (!da || (b !== undefined && !db)) { errors.push(line); continue; }
    const eraA = da.era || (db && db.era === "BCE" ? "BCE" : db ? db.era : null) || "CE";
    const eraB = db ? db.era || eraA : null;
    const t = toYear(da, eraA);
    const tEnd = db ? toYear(db, eraB) : null;
    if (t === null || (db && tEnd === null)) { errors.push(line); continue; }
    const [title, ...desc] = m[2].split("|");
    events.push({
      t, tEnd,
      date: db
        ? `${label(da, eraA, eraA !== eraB)} – ${label(db, eraB, true)}`
        : label(da, eraA, true),
      title: title.trim(),
      desc: desc.join("|").trim(),
    });
  }
  events.sort((x, y) => x.t - y.t);
  return { opts, events, errors };
}

/* ---------- layout ---------- */

// A gap is "too big" if it dwarfs the mean of the remaining gaps.
function findBreaks(gaps) {
  const br = gaps.map(() => false);
  const total = gaps.reduce((a, b) => a + b, 0);
  while (gaps.length > 1) {
    let mi = -1;
    gaps.forEach((g, i) => { if (!br[i] && (mi < 0 || g > gaps[mi])) mi = i; });
    const rest = gaps.filter((g, i) => !br[i] && i !== mi);
    if (mi < 0 || !rest.length) break;
    const mean = rest.reduce((a, b) => a + b, 0) / rest.length;
    if (mean > 0 && gaps[mi] > 4 * mean && gaps[mi] > 0.2 * total) br[mi] = true;
    else break;
  }
  return br;
}

// Choose a side per event so the narrowest text cell is as wide as possible.
// A cell stretches from its stem to the next stem on the same side.
function assignSides(x, W, layout, cap) {
  const n = x.length;
  if (layout === "above") return Array(n).fill(0);
  if (layout === "below") return Array(n).fill(1);
  if (n === 1) return [0];
  const wid = (w) => ({ min: w, sum: Math.min(w, cap) });
  const join = (a, b) => ({ min: Math.min(a.min, b.min), sum: a.sum + b.sum });
  const better = (a, b) => (a.min !== b.min ? a.min > b.min : a.sum > b.sum);
  const memo = new Map();
  function best(i, j) {
    const key = i * (n + 1) + j + 1;
    if (memo.has(key)) return memo.get(key);
    let res;
    if (i === n - 1) {
      let s = wid(W - x[i]);
      if (j >= 0) s = join(s, wid(W - x[j]));
      res = { s, ch: "" };
    } else {
      const A = join(wid(x[i + 1] - x[i]), best(i + 1, j).s);
      const nb = best(i + 1, i).s;
      const B = j >= 0 ? join(wid(x[i + 1] - x[j]), nb) : nb;
      res = better(A, B) ? { s: A, ch: "same" } : { s: B, ch: "opp" };
    }
    memo.set(key, res);
    return res;
  }
  const sides = [0];
  let i = 0, j = -1;
  while (i < n - 1) {
    const { ch } = best(i, j);
    if (ch === "same") sides.push(sides[i]);
    else { sides.push(1 - sides[i]); j = i; }
    i++;
  }
  return sides;
}

function computeLayout(events, W, opts) {
  const n = events.length;
  const CAP = 260;
  const tail = Math.min(CAP, Math.max(110, W * 0.18));
  const avail = Math.max(W - tail, 40);
  const gaps = events.slice(1).map((e, i) => e.t - events[i].t);
  const br = findBreaks(gaps);
  const nBreaks = br.filter(Boolean).length;
  const lin = gaps.map((g, i) => (br[i] ? null : g)).filter((g) => g !== null);
  const unit = Math.min(54, avail / Math.max(1, gaps.length));
  const breakW = unit;
  const linAvail = avail - nBreaks * breakW;
  const sumG = lin.reduce((a, b) => a + b, 0);

  // widths of linear gaps: proportional to time, but never narrower than `unit`
  let widths;
  let scale = sumG > 0 ? linAvail / sumG : 0; // px per year, used past the last event
  if (!lin.length) widths = [];
  else if (sumG === 0 || unit * lin.length >= linAvail) widths = lin.map(() => linAvail / lin.length);
  else {
    const f = (s) => lin.reduce((a, g) => a + Math.max(g * s, unit), 0);
    let lo = 0, hi = linAvail / sumG;
    for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; f(mid) < linAvail ? (lo = mid) : (hi = mid); }
    const raw = lin.map((g) => Math.max(g * hi, unit));
    const k = linAvail / raw.reduce((a, b) => a + b, 0);
    scale = hi * k;
    widths = raw.map((w) => w * k);
  }

  const x = [0];
  let li = 0;
  gaps.forEach((_, i) => x.push(x[i] + (br[i] ? breakW : widths[li++])));

  // time -> x (piecewise linear between events), used for range bars
  const mapT = (t) => {
    if (t <= events[0].t) return 0;
    for (let k = 0; k < n - 1; k++) {
      if (t <= events[k + 1].t) {
        const span = events[k + 1].t - events[k].t;
        return x[k] + (span ? ((t - events[k].t) / span) * (x[k + 1] - x[k]) : 0);
      }
    }
    return Math.min(x[n - 1] + (t - events[n - 1].t) * scale, W);
  };

  const sides = assignSides(x, W, opts.layout, CAP);
  const cells = events.map((ev, i) => {
    let next = W;
    for (let k = i + 1; k < n; k++) if (sides[k] === sides[i]) { next = x[k]; break; }
    return { ev, x: x[i], w: Math.min(next - x[i], CAP), side: sides[i],
      xEnd: ev.tEnd !== null ? mapT(ev.tEnd) : null };
  });
  const breaks = [];
  br.forEach((b, i) => { if (b) breaks.push({ a: x[i], b: x[i + 1] }); });
  return { cells, breaks };
}

/* ---------- rendering ---------- */

function el(parent, cls, text) {
  const e = parent.createDiv({ cls });
  if (text) e.setText(text);
  return e;
}

// Minimal inline markdown: **bold**, *italic*.
function inline(parent, text) {
  for (const part of text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/)) {
    if (!part) continue;
    if (part.startsWith("**")) parent.createEl("strong", { text: part.slice(2, -2) });
    else if (part.startsWith("*")) parent.createEl("em", { text: part.slice(1, -1) });
    else parent.appendText(part);
  }
}

function render(src, root, W) {
  const { opts, events, errors } = parseSource(src);
  if (!events.length) {
    el(root, "mt-error", "Timeline: no events. Use lines like “- [2026] Title”.");
    return;
  }
  const { cells, breaks } = computeLayout(events, W, opts);
  const track = el(root, "mt-track");

  // axis: line segments, with a  -||-  gap wherever the time scale is cut
  const axis = el(track, "mt-axis");
  const seg = (a, b) => {
    const s = el(axis, "mt-seg");
    s.style.left = a + "px";
    s.style.width = Math.max(b - a, 0) + "px";
  };
  let cursor = 0;
  for (const { a, b } of breaks) {
    const mid = (a + b) / 2;
    seg(cursor, mid - 4);
    for (const bx of [mid - 4, mid + 4]) el(axis, "mt-bar").style.left = bx + "px";
    cursor = mid + 4;
  }
  seg(cursor, W);

  // Range bars sit on the event's own side of the axis. Overlapping bars on one
  // side get separate lanes, alternating thin / thick so they stay distinguishable.
  const band = [0, 0];
  for (const side of [0, 1]) {
    const laneEnds = [];
    const ranged = cells.filter((c) => c.side === side && c.xEnd !== null && c.xEnd - c.x >= 1);
    const th = (k) => (k % 2 ? 6 : 3);
    const offs = [];
    for (const c of ranged) {
      let k = laneEnds.findIndex((end) => end <= c.x);
      if (k < 0) k = laneEnds.length;
      laneEnds[k] = c.xEnd;
      c.lane = k;
    }
    laneEnds.forEach((_, k) => { offs[k] = k ? offs[k - 1] + th(k - 1) + 2 : 0; });
    for (const c of ranged) {
      const r = el(axis, "mt-range");
      r.style.left = c.x + "px";
      r.style.width = c.xEnd - c.x + "px";
      r.style.height = th(c.lane) + "px";
      r.style[side === 0 ? "bottom" : "top"] = 1 + offs[c.lane] + "px";
    }
    if (laneEnds.length) band[side] = offs[laneEnds.length - 1] + th(laneEnds.length - 1) + 1;
  }
  for (const c of cells) {
    const cell = el(track, "mt-cell " + (c.side === 0 ? "mt-up" : "mt-down"));
    cell.style.marginLeft = c.x + "px";
    cell.style.width = c.w + "px";
    if (band[c.side]) cell.style[c.side === 0 ? "paddingBottom" : "paddingTop"] = band[c.side] + 4 + "px";
    el(cell, "mt-date", c.ev.date);
    if (c.ev.title) inline(el(cell, "mt-title"), c.ev.title);
    if (c.ev.desc) inline(el(cell, "mt-desc"), c.ev.desc);
  }
  if (errors.length) el(root, "mt-error", "Could not parse: " + errors.join("; "));
}

class MinimalTimeline extends Plugin {
  onload() {
    this.registerMarkdownCodeBlockProcessor("timeline", (src, elmt, ctx) => {
      const root = elmt.createDiv({ cls: "mt-timeline" });
      const child = new MarkdownRenderChild(elmt);
      let last = 0;
      const draw = () => {
        const w = Math.floor(root.clientWidth);
        if (!w || w === last) return;
        last = w;
        root.empty();
        render(src, root, w);
      };
      child.onload = () => {
        const ro = new ResizeObserver(() => requestAnimationFrame(draw));
        ro.observe(root);
        child.register(() => ro.disconnect());
        draw();
      };
      ctx.addChild(child);
    });
  }
}

module.exports = MinimalTimeline;
module.exports._internals = { parseSource, computeLayout, render };
