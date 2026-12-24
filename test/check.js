// Headless sanity check: runs every ```timeline block of the stress note through the
// parser + layout at several pane widths and verifies invariants.
//   node test/check.js
const fs = require("fs");
const path = require("path");
const Module = require("module");
const orig = Module._load;
Module._load = function (r, ...a) {
  return r === "obsidian" ? { Plugin: class {}, PluginSettingTab: class {}, Setting: class {}, MarkdownRenderChild: class {} } : orig.call(this, r, ...a);
};
const { parseSource, computeLayout } = require("../main.js")._internals;

const blocks = [];
for (const f of fs.readdirSync(__dirname).filter((f) => f.endsWith(".md"))) {
  const md = fs.readFileSync(path.join(__dirname, f), "utf8");
  const re = /^[ \t>]*```timeline\n([\s\S]*?)^[ \t>]*```/gm;
  let k = 0;
  for (let m; (m = re.exec(md)); ) {
    const body = m[1].split("\n").map((l) => l.replace(/^[ \t>]{0,4}/, "")).join("\n");
    const name = (/^#\s*([^\n]+)/m.exec(body) || [, `${f.replace(/ ?timeline ?/i, "").replace(".md", "")} #${++k}`])[1];
    blocks.push({ name, body });
  }
}

const WIDTHS = [320, 500, 700, 1000, 1600];
let failures = 0;
const fail = (b, w, msg) => { failures++; console.log(`  FAIL  ${b.name} @${w}px: ${msg}`); };

console.log(`${blocks.length} blocks\n`);
for (const b of blocks) {
  const { opts, events, errors } = parseSource(b.body);
  const exp = /expect-errors:\s*(\d+)/.exec(b.body);
  const expected = exp ? +exp[1] : 0;
  if (errors.length !== expected) fail(b, "-", `parse errors ${errors.length}, expected ${expected}`);
  let minW = Infinity, nBreaks = 0;
  if (events.length) {
    for (const W of WIDTHS) {
      const { cells, breaks } = computeLayout(events, W, opts);
      nBreaks = breaks.length;
      let prev = -1;
      for (const c of cells) {
        if (![c.x, c.w].every(Number.isFinite)) fail(b, W, "non-finite layout value");
        if (c.x < prev - 1e-6) fail(b, W, "x not monotonic");
        if (c.x > W + 1e-6) fail(b, W, "event beyond right edge");
        if (c.xEnd !== null && !Number.isFinite(c.xEnd)) fail(b, W, "non-finite range end");
        if (c.xEnd !== null && c.xEnd > W + 1e-6) fail(b, W, "range beyond right edge");
        prev = c.x;
        if (W >= 700) minW = Math.min(minW, c.w);
      }
      // same-side neighbours must never overlap
      for (const side of [0, 1]) {
        const s = cells.filter((c) => c.side === side);
        s.forEach((c, i) => { if (i && s[i - 1].x + s[i - 1].w > c.x + 1e-6) fail(b, W, "same-side cells overlap"); });
      }
    }
  }
  console.log(`${events.length ? "ok  " : "--  "} ${b.name.padEnd(70).slice(0, 70)} events=${String(events.length).padStart(2)} breaks=${nBreaks} err=${errors.length} minCell@700+=${isFinite(minW) ? Math.round(minW) : "-"}px`);
}
console.log(failures ? `\n${failures} failure(s)` : "\nall invariants hold");
process.exit(failures ? 1 : 0);
