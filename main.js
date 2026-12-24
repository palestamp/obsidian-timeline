const { Plugin, PluginSettingTab, Setting, MarkdownRenderChild } = require("obsidian");

const DEFAULT_SETTINGS = {
  layout: "alternate",   // alternate | above | below
  width: "full",         // full | text
  textColor: "",         // "" = follow the theme
  lineColor: "",         // "" = follow the theme
  useCmFont: true,       // Computer Modern; off = use the theme font
};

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

// "21 – 27 December 1968", "28 July – 11 November 1918", "27 BCE – 14 CE"
function rangeLabel(a, ea, b, eb) {
  const abbr = !!(a.day && b.day);
  const era = (d, e) => (e === "BCE" || d.explicitEra ? e : null);
  const part = (d, year, e) => [
    d.day || null,
    d.mo ? (abbr ? MONTHS[d.mo - 1].slice(0, 3) : MONTHS[d.mo - 1]) : null,
    year ? d.num : null,
    year ? e : null,
  ].filter((x) => x !== null).join(" ");
  if (a.num === b.num && ea === eb && a.mo && b.mo) {
    return a.mo === b.mo && a.day && b.day
      ? `${a.day} – ${part(b, true, era(b, eb))}`
      : `${part(a, false)} – ${part(b, true, era(b, eb))}`;
  }
  return `${part(a, true, ea !== eb ? era(a, ea) : null)} – ${part(b, true, era(b, eb))}`;
}

// Syntax:  - [2026] Title | description      - [500 BCE ~ 300 BCE] Title
function parseSource(src, defaults) {
  const opts = Object.assign({ layout: "alternate", width: "full" }, defaults);
  const events = [];
  const errors = [];
  for (const raw of src.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const opt = /^(layout|width)\s*:\s*(\w+)$/i.exec(line);
    if (opt) { opts[opt[1].toLowerCase()] = opt[2].toLowerCase(); continue; }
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
      date: db ? rangeLabel(da, eraA, db, eraB) : label(da, eraA, true),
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
    if (mean > 0 && gaps[mi] > 4 * mean && gaps[mi] > 0.35 * total) br[mi] = true;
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
  // Sparse timelines stay compact: roughly 150px per gap instead of the whole pane.
  const avail = Math.min(Math.max(W - tail, 40), Math.max(n - 1, 1) * 150);
  const width = avail + tail;
  const gaps = events.slice(1).map((e, i) => e.t - events[i].t);
  const br = findBreaks(gaps);
  const nBreaks = br.filter(Boolean).length;
  const lin = gaps.map((g, i) => (br[i] ? null : g)).filter((g) => g !== null);
  const unit = Math.min(54, avail / Math.max(1, gaps.length));
  const breakW = Math.max(unit, Math.min(90, avail * 0.14));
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
    return Math.min(x[n - 1] + (t - events[n - 1].t) * scale, width);
  };

  const sides = assignSides(x, width, opts.layout, CAP);
  const cells = events.map((ev, i) => {
    let next = width;
    for (let k = i + 1; k < n; k++) if (sides[k] === sides[i]) { next = x[k]; break; }
    return { ev, x: x[i], w: Math.min(next - x[i], CAP), side: sides[i],
      xEnd: ev.tEnd !== null ? mapT(ev.tEnd) : null };
  });
  const breaks = [];
  br.forEach((b, i) => { if (b) breaks.push({ a: x[i], b: x[i + 1], years: gaps[i] }); });

  return { cells, breaks, width };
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

// Never break a word mid-way: shrink the text of any element whose longest
// word does not fit its cell. Re-run once the embedded font has loaded.
function fitText(root, track) {
  if (!track.querySelectorAll) return;
  const fit = () => {
    for (const e of track.querySelectorAll(".mt-date, .mt-title, .mt-desc")) {
      e.style.fontSize = "";
      let size = parseFloat(getComputedStyle(e).fontSize);
      const min = size * 0.72;
      while (e.scrollWidth > e.clientWidth + 0.5 && size > min) {
        size -= 0.25;
        e.style.fontSize = size + "px";
      }
    }
  };
  fit();
  const fonts = (root.doc || document).fonts;
  if (fonts) Promise.all([fonts.load('1rem "MT CM"'), fonts.load('italic 1rem "MT CM"')]).then(fit, () => {});
}

function render(src, root, W, defaults) {
  const { opts, events, errors } = parseSource(src, defaults);
  if (!events.length) {
    el(root, "mt-error", "Timeline: no events. Use lines like “- [2026] Title”.");
    return;
  }
  const { cells, breaks, width: axisW } = computeLayout(events, W, opts);
  const track = el(root, "mt-track");
  if (axisW < W - 1) {          // compact (sparse) timeline: centre it in the pane
    track.style.width = axisW + "px";
    track.style.margin = "0 auto";
  }

  // axis: line segments, with a  -||-  gap wherever the time scale is cut
  const axis = el(track, "mt-axis");
  const seg = (a, b) => {
    const s = el(axis, "mt-seg");
    s.style.left = a + "px";
    s.style.width = Math.max(b - a, 0) + "px";
  };
  const span = (y) => (y >= 1000 ? Math.round(y / 100) * 100 : y >= 100 ? Math.round(y / 10) * 10 : Math.round(y));
  let cursor = 0;
  for (const { a, b, years } of breaks) {
    const mid = (a + b) / 2;
    const n = span(years);
    const num = `~${n}`, unit = n === 1 ? "year" : "years";
    const textW = Math.max(num.length, unit.length) * 4.1;
    const fits = b - a >= textW + 52;
    const half = fits ? textW / 2 + 15 : 4;   // cut the axis around the label
    seg(cursor, mid - half);
    for (const bx of [mid - half, mid + half]) {
      const bar = el(axis, "mt-bar" + (fits ? " mt-tall" : ""));
      bar.style.left = bx + "px";
    }
    if (fits) {
      const l = el(axis, "mt-bl");
      l.style.left = mid + "px";
      el(l, "", num);
      el(l, "", unit);
    }
    cursor = mid + half;
  }
  seg(cursor, axisW);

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
      r.addClass(side === 0 ? "mt-r-up" : "mt-r-down");
      r.style.width = Math.max(c.xEnd - c.x, 6) + "px";
      r.style.height = th(c.lane) + "px";
      r.style[side === 0 ? "bottom" : "top"] = 1 + offs[c.lane] + "px";
    }
    if (laneEnds.length) band[side] = offs[laneEnds.length - 1] + th(laneEnds.length - 1) + 5;
  }
  const pad = [band[0] ? band[0] + 4 : 0, band[1] ? band[1] + 4 : 0];
  for (const c of cells) {
    const cell = el(track, "mt-cell " + (c.side === 0 ? "mt-up" : "mt-down") + (c.w < 125 ? " mt-tight" : ""));
    cell.style.marginLeft = c.x + "px";
    cell.style.width = c.w + "px";
    if (pad[c.side]) cell.style[c.side === 0 ? "paddingBottom" : "paddingTop"] = pad[c.side] + "px";
    el(cell, "mt-date", c.ev.date);
    if (c.ev.title) inline(el(cell, "mt-title"), c.ev.title);
    if (c.ev.desc) inline(el(cell, "mt-desc"), c.ev.desc);
  }
  fitText(root, track);
  if (errors.length) el(root, "mt-error", "Could not parse: " + errors.join("; "));
}

// The part of the pane the user can actually see: clipped by the leaf, the window
// and any sidebar that overlaps it (floating / pushed sidebars, split panes).
function visibleBounds(pane) {
  const doc = pane.ownerDocument, win = doc.defaultView;
  const p = pane.getBoundingClientRect();
  let left = Math.max(p.left, 0);
  let right = Math.min(p.left + pane.clientWidth, win.innerWidth);
  const leaf = pane.closest(".workspace-leaf");
  if (leaf) {
    const l = leaf.getBoundingClientRect();
    left = Math.max(left, l.left);
    right = Math.min(right, l.right);
  }
  const mid = (left + right) / 2;
  for (const sel of [".workspace-split.mod-left-split", ".workspace-split.mod-right-split"]) {
    const s = doc.querySelector(sel);
    if (!s) continue;
    const r = s.getBoundingClientRect();
    if (r.width < 1 || r.right <= left || r.left >= right) continue;
    if ((r.left + r.right) / 2 < mid) left = Math.max(left, r.right);
    else right = Math.min(right, r.left);
  }
  return { left, right };
}

class TimelineSettingTab extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }

  display() {
    const { containerEl } = this;
    const plugin = this.plugin;
    containerEl.empty();
    const save = async (key, value) => {
      plugin.settings[key] = value;
      await plugin.saveData(plugin.settings);
      plugin.redrawAll();
    };

    new Setting(containerEl)
      .setName("Default layout")
      .setDesc("Where events sit relative to the axis. A `layout:` line inside a block overrides this.")
      .addDropdown((d) => d
        .addOptions({ alternate: "Alternate", above: "Above", below: "Below" })
        .setValue(plugin.settings.layout)
        .onChange((v) => save("layout", v)));

    new Setting(containerEl)
      .setName("Default width")
      .setDesc("Full spans the whole pane; text stays within the text column. A `width:` line inside a block overrides this.")
      .addDropdown((d) => d
        .addOptions({ full: "Full pane", text: "Text column" })
        .setValue(plugin.settings.width)
        .onChange((v) => save("width", v)));

    const colour = (key, name, desc) => new Setting(containerEl)
      .setName(name)
      .setDesc(desc)
      .addColorPicker((c) => c
        .setValue(plugin.settings[key] || "#000000")
        .onChange((v) => save(key, v)))
      .addExtraButton((b) => b
        .setIcon("rotate-ccw")
        .setTooltip("Use theme colour")
        .onClick(async () => { await save(key, ""); this.display(); }));
    colour("textColor", "Text colour", "Dates, titles and descriptions. Reset to follow the theme.");
    colour("lineColor", "Line colour", "Axis, breaks, range bars and stems. Reset to follow the theme.");

    new Setting(containerEl)
      .setName("Computer Modern font")
      .setDesc("The LaTeX look. Turn off to use your theme's font instead.")
      .addToggle((t) => t
        .setValue(plugin.settings.useCmFont)
        .onChange((v) => save("useCmFont", v)));
  }
}

class MinimalTimeline extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.rev = 0;
    const redraws = new Set();
    this.redrawAll = () => { this.rev++; redraws.forEach((f) => f()); };
    this.addSettingTab(new TimelineSettingTab(this.app, this));
    // Sidebars animate open/closed: re-measure a few times while they move.
    const kick = () => {
      for (const ms of [0, 60, 160, 320, 520, 800]) setTimeout(() => redraws.forEach((f) => f()), ms);
    };
    this.registerEvent(this.app.workspace.on("resize", kick));
    this.registerEvent(this.app.workspace.on("layout-change", kick));
    this.registerDomEvent(window, "resize", kick);

    this.registerMarkdownCodeBlockProcessor("timeline", (src, elmt, ctx) => {
      const root = elmt.createDiv({ cls: "mt-timeline" });
      const child = new MarkdownRenderChild(elmt);
      let last = "";
      const draw = () => {
        if (!root.isConnected) return;
        const cfg = this.settings;
        const { opts } = parseSource(src, { layout: cfg.layout, width: cfg.width });
        root.style.setProperty("--mt-ink", cfg.lineColor || "var(--text-normal)");
        root.style.setProperty("--mt-text", cfg.textColor || "var(--mt-ink)");
        root.toggleClass("mt-theme-font", !cfg.useCmFont);
        // "full": break out of the readable line width and span the visible pane.
        const pane = opts.width === "text" ? null : root.closest(".markdown-preview-view, .cm-scroller");
        if (pane) {
          root.style.marginLeft = "0px";
          root.style.width = "";
          const r = root.getBoundingClientRect();
          const { left, right } = visibleBounds(pane);
          const gutter = 20;
          const width = Math.floor(right - left - 2 * gutter);
          if (width <= 0 || !r.width) return;
          root.style.marginLeft = Math.round(left + gutter - r.left) + "px";
          root.style.width = width + "px";
        }
        const w = Math.floor(root.clientWidth);
        const key = w + "|" + root.style.marginLeft + "|" + this.rev;
        if (!w || key === last) return;
        last = key;
        root.empty();
        render(src, root, w, opts);
      };
      child.onload = () => {
        redraws.add(draw);
        const ro = new ResizeObserver(() => requestAnimationFrame(draw));
        ro.observe(root);
        const pane = root.closest(".markdown-preview-view, .cm-scroller");
        if (pane) ro.observe(pane);
        child.register(() => { ro.disconnect(); redraws.delete(draw); });
        draw();
      };
      ctx.addChild(child);
    });
  }
}

module.exports = MinimalTimeline;
module.exports._internals = { parseSource, computeLayout, render };
