// Draws every card (light + dark) into profile/cards/ and writes README.md
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as icons from "simple-icons";
import subsetFont from "subset-font";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFile(root + p);
const cfg = JSON.parse(await read("profile/config.json"));
const font = await read("profile/fonts/JetBrainsMono-Regular.ttf");

/* ---------- data ---------- */
const sample = !existsSync(root + "profile/data/github.json");
const data = sample ? sampleData() : JSON.parse(await read("profile/data/github.json"));

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sampleData() {
  const r = rng(7), weeks = [];
  const levels = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
  let day = Date.UTC(2025, 0, 5), total = 0;
  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++, day += 864e5) {
      const l = w >= 30 && w <= 32 ? 1 + Math.floor(r() * 4) : r() < 0.45 ? 0 : 1 + Math.floor(r() * 4);
      const contributionCount = l * 2;
      total += contributionCount;
      contributionDays.push({ date: new Date(day).toISOString().slice(0, 10), contributionCount, contributionLevel: levels[l], weekday: d });
    }
    weeks.push({ contributionDays });
  }
  return { calendar: { totalContributions: total, weeks }, commits: 480, pullRequests: 36, issues: 9, stars: 14, repos: 28, followers: 21,
    languages: { TypeScript: 46, JavaScript: 31, CSS: 12, Python: 7, HTML: 4 } };
}

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const n2 = (x) => Math.round(x * 100) / 100;
const fmt = (n) => Number(n).toLocaleString("en-US");
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + hex2rgb(a).map((v, i) => Math.round(v + (hex2rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const delay = (s) => `style="animation-delay:${n2(s)}s"`;
const sq = (x, y, s, fill, extra = "") => `<rect x="${n2(x)}" y="${n2(y)}" width="${s}" height="${s}" rx="${n2(s * 0.22)}" fill="${fill}" ${extra}/>`;

function wrap(text, chars, maxLines) {
  const lines = [""];
  for (const word of String(text).split(/\s+/)) {
    const cur = lines.at(-1);
    if (cur && (cur + " " + word).length > chars) lines.push(word);
    else lines[lines.length - 1] = cur ? cur + " " + word : word;
  }
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].slice(0, chars - 1) + "…"; }
  return lines;
}

function card(w, h, c, body, { period = 12, label = false, css = "" } = {}) {
  let text = "";
  const t = (x, y, s, { size = 20, fill = c.text, anchor = "start", cls = "", extra = "" } = {}) => {
    text += s;
    return `<text x="${n2(x)}" y="${n2(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" class="${cls}" ${extra}>${esc(s)}</text>`;
  };
  let inner = body(t);
  if (label) inner += t(w - 22, h - 14, "Sample data", { size: w > 700 ? 13 : 14, fill: c.muted, anchor: "end" });
  return { w, h, text: () => text, svg: (b64) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>
@font-face{font-family:JBM;src:url(data:font/woff2;base64,${b64}) format("woff2")}
text{font-family:JBM,monospace}
.pop,.flip,.fade,.drop{animation-duration:${period}s;animation-iteration-count:infinite;animation-fill-mode:backwards;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.flip{animation-name:flip}.fade{animation-name:fade}.drop{animation-name:drop}
@keyframes pop{0%{opacity:0;transform:scale(.2)}3%{opacity:1;transform:scale(1.12)}5%,91%{opacity:1;transform:scale(1)}95%,100%{opacity:0;transform:scale(.2)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}5%,91%{opacity:1;transform:scaleX(1)}95%,100%{opacity:0;transform:scaleX(0)}}
@keyframes fade{0%{opacity:0}4%,91%{opacity:1}95%,100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-46px)}4%{opacity:1;transform:translateY(3px)}6%,91%{opacity:1;transform:none}95%,100%{opacity:0;transform:none}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="18" fill="${c.card}" stroke="${c.border}" stroke-width="1.5"/>
${inner}
</svg>` };
}

/* ---------- icons ---------- */
const line = {
  code: "M8 6 2 12l6 6M16 6l6 6-6 6M14 4l-4 16",
  globe: "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12h20M12 2c6 6 6 14 0 20M12 2c-6 6-6 14 0 20",
  linkedin: "M3 3h18v18H3zM8 10v7M8 7v.1M12 17v-7M12 13c0-4 5-4 5 0v4",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
};
const bySlug = Object.fromEntries(Object.values(icons).filter((i) => i?.slug).map((i) => [i.slug, i]));
function icon(slug, x, y, size, color) {
  const tr = `translate(${n2(x)} ${n2(y)}) scale(${n2(size / 24)})`;
  if (bySlug[slug]) return `<path transform="${tr}" fill="${color}" d="${bySlug[slug].path}"/>`;
  return `<path transform="${tr}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${line[slug] ?? line.code}"/>`;
}

/* ---------- photo -> 40x40 levels (null = background) ---------- */
async function photoGrid() {
  const N = 40, file = root + cfg.photo.file;
  if (!existsSync(file)) {
    return { placeholder: true, cells: Array.from({ length: N * N }, (_, i) => {
      const x = i % N + 0.5, y = Math.floor(i / N) + 0.5;
      const head = ((x - 20) / 10) ** 2 + ((y - 15) / 12) ** 2;
      const body = ((x - 20) / 18) ** 2 + ((y - 42) / 13) ** 2;
      return head < 1 || body < 1 ? Math.min(0.99, 0.25 + 0.6 * (1 - Math.min(head, body))) : null;
    }) };
  }
  let img = sharp(await sharp(file).rotate().flatten({ background: "#fff" }).toBuffer());
  const k = cfg.photo.crop;
  if (k) {
    const m = await img.metadata();
    const s = Math.min(Math.round(k.size * m.width), m.width, m.height);
    img = img.extract({ left: Math.min(Math.round(k.x * m.width), m.width - s), top: Math.min(Math.round(k.y * m.height), m.height - s), width: s, height: s });
  }
  const px = await img.resize(N, N, { fit: "cover", position: sharp.strategy.attention }).toColourspace("srgb").removeAlpha().raw().toBuffer();
  const at = (i) => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
  // plain background: flood fill from the top and upper sides
  const border = [];
  for (let i = 0; i < N; i++) border.push(i);
  for (let y = 1; y < N * 0.6; y++) border.push(y * N, y * N + N - 1);
  const bg = [0, 1, 2].map((ch) => border.map((i) => at(i)[ch]).sort((a, b) => a - b)[border.length >> 1]);
  const near = (i) => Math.hypot(...at(i).map((v, ch) => v - bg[ch])) < cfg.photo.backgroundTolerance;
  const empty = new Set(), queue = border.filter(near);
  while (queue.length) {
    const i = queue.pop();
    if (empty.has(i) || !near(i)) continue;
    empty.add(i);
    const x = i % N;
    if (x > 0) queue.push(i - 1);
    if (x < N - 1) queue.push(i + 1);
    if (i >= N) queue.push(i - N);
    if (i < N * (N - 1)) queue.push(i + N);
  }
  const lum = Array.from({ length: N * N }, (_, i) => { const [r, g, b] = at(i); return 0.2126 * r + 0.7152 * g + 0.0722 * b; });
  const fg = lum.filter((_, i) => !empty.has(i)).sort((a, b) => a - b);
  const lo = fg[Math.floor(fg.length * 0.03)] ?? 0, hi = fg[Math.floor(fg.length * 0.97)] ?? 255;
  return { placeholder: false, cells: lum.map((l, i) => empty.has(i) ? null : Math.max(0, Math.min(0.999, (l - lo) / (hi - lo || 1)))) };
}
const face = await photoGrid();

/* ---------- 5x7 pixel font ---------- */
const glyphs = {
A:"01110 10001 10001 11111 10001 10001 10001",B:"11110 10001 10001 11110 10001 10001 11110",C:"01110 10001 10000 10000 10000 10001 01110",
D:"11110 10001 10001 10001 10001 10001 11110",E:"11111 10000 10000 11110 10000 10000 11111",F:"11111 10000 10000 11110 10000 10000 10000",
G:"01110 10001 10000 10111 10001 10001 01111",H:"10001 10001 10001 11111 10001 10001 10001",I:"11111 00100 00100 00100 00100 00100 11111",
J:"00111 00010 00010 00010 00010 10010 01100",K:"10001 10010 10100 11000 10100 10010 10001",L:"10000 10000 10000 10000 10000 10000 11111",
M:"10001 11011 10101 10101 10001 10001 10001",N:"10001 10001 11001 10101 10011 10001 10001",O:"01110 10001 10001 10001 10001 10001 01110",
P:"11110 10001 10001 11110 10000 10000 10000",Q:"01110 10001 10001 10001 10101 10010 01101",R:"11110 10001 10001 11110 10100 10010 10001",
S:"01111 10000 10000 01110 00001 00001 11110",T:"11111 00100 00100 00100 00100 00100 00100",U:"10001 10001 10001 10001 10001 10001 01110",
V:"10001 10001 10001 10001 10001 01010 00100",W:"10001 10001 10001 10101 10101 10101 01010",X:"10001 10001 01010 00100 01010 10001 10001",
Y:"10001 10001 10001 01010 00100 00100 00100",Z:"11111 00001 00010 00100 01000 10000 11111",
"0":"01110 10001 10011 10101 11001 10001 01110","1":"00100 01100 00100 00100 00100 00100 01110","2":"01110 10001 00001 00010 00100 01000 11111",
"3":"11111 00010 00100 00010 00001 10001 01110","4":"00010 00110 01010 10010 11111 00010 00010","5":"11111 10000 11110 00001 00001 10001 01110",
"6":"00110 01000 10000 11110 10001 10001 01110","7":"11111 00001 00010 00100 01000 01000 01000","8":"01110 10001 10001 01110 10001 10001 01110",
"9":"01110 10001 10001 01111 00001 00010 01100"," ":"00000 00000 00000 00000 00000 00000 00000",
};

/* ---------- cards ---------- */
function header(c, dark) {
  return card(1280, 420, c, (t) => {
    let out = "";
    const q = c.squares;
    const ramp = [q[1], mix(q[1], q[2], .5), q[2], mix(q[2], q[3], .5), q[3], mix(q[3], q[4], .5), q[4]];
    const groups = {};
    face.cells.forEach((v, i) => {
      const x = i % 40, y = Math.floor(i / 40);
      const fill = v === null ? q[0] : ramp[Math.floor((dark ? v : 0.999 - v) * 7)];
      (groups[(x + y) >> 1] ??= []).push(sq(30 + x * 9, 30 + y * 9, 7.6, fill));
    });
    for (const [g, cells] of Object.entries(groups)) out += `<g class="fade" ${delay(g * 0.045)}>${cells.join("")}</g>`;
    if (face.placeholder) out += t(210, 407, "add profile/photo.jpg", { size: 11, fill: c.muted, anchor: "middle" });

    const name = [...cfg.name.toUpperCase()].filter((ch) => glyphs[ch]).slice(0, 8);
    const textCols = name.length * 6 - 1, cols = Math.max(textCols + 4, 33), rows = 11;
    const x0 = 428, pitch = Math.min(820 / cols, 25), s = n2(pitch * 0.82), y0 = 34 + (275 - rows * pitch) / 2;
    const r = rng(42);
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
      const v = r(), lvl = v < 0.68 ? 0 : v < 0.93 ? 1 : 2;
      out += sq(x0 + x * pitch, y0 + y * pitch, s, mix(q[0], q[lvl], .7));
    }
    const off = Math.floor((cols - textCols) / 2);
    let lit = "", clip = "";
    name.forEach((ch, li) => glyphs[ch].split(" ").forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit !== "1") return;
      const col = off + li * 6 + x, px = x0 + col * pitch, py = y0 + (y + 2) * pitch;
      lit += sq(px, py, s, q[3], `class="pop" ${delay(0.9 + col * 0.055 + y * 0.015)}`);
      clip += sq(px, py, s, "#000");
    })));
    out += lit;
    out += `<defs><clipPath id="name">${clip}</clipPath><linearGradient id="light"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
    out += `<g clip-path="url(#name)"><rect class="sweep" x="${x0 - 260}" y="${y0}" width="220" height="${rows * pitch}" fill="url(#light)"/></g>`;
    out += t(x0, 351, cfg.role, { size: Math.min(27, 820 / (cfg.role.length * 0.6)), cls: "fade", extra: delay(2.6) });
    out += t(x0, 388, "@ " + cfg.location, { size: 20, fill: c.muted, cls: "fade", extra: delay(2.8) });
    return out;
  }, { period: 14, css: `.sweep{animation:sweep 14s ease-in-out infinite}
@keyframes sweep{0%,30%{transform:translateX(0)}50%,100%{transform:translateX(1300px)}}` });
}

function about(c) {
  const items = cfg.about, gap = 66, h = 118 + items.length * gap;
  return card(1280, h, c, (t) => {
    const q = c.squares;
    let out = t(40, 48, "$ git log --graph --oneline", { size: 21, fill: c.muted });
    const len = (items.length - 1) * gap;
    out += `<path class="branch" d="M57 100V${100 + len}" stroke="${q[2]}" stroke-width="4" fill="none" pathLength="100" stroke-dasharray="100"/>`;
    items.forEach((it, i) => {
      const y = 100 + i * gap, d = 0.3 + i * 0.65;
      const hash = createHash("sha1").update(it.message).digest("hex").slice(0, 7);
      out += sq(46, y - 11, 22, i ? q[2] : q[3], `class="pop" ${delay(d)}`);
      let row = t(94, y + 7, hash, { size: 21, fill: q[3] });
      let x = 94 + 9 * 12.6;
      if (i === 0) { row += t(x, y + 7, "(HEAD -> main)", { size: 21, fill: q[4] }); x += 15.5 * 12.6; }
      const room = Math.floor((1240 - x - (it.date.length + 2) * 11.4) / 12.6);
      row += t(x, y + 7, wrap(it.message, room, 1)[0], { size: 21 });
      row += t(1240, y + 7, it.date, { size: 19, fill: c.muted, anchor: "end" });
      out += `<g class="fade" ${delay(d + 0.12)}>${row}</g>`;
    });
    return out;
  }, { css: `.branch{animation:branch 12s ease-out infinite}
@keyframes branch{0%,2.5%{stroke-dashoffset:100;opacity:1}20%,91%{stroke-dashoffset:0;opacity:1}95%{stroke-dashoffset:0;opacity:0}100%{stroke-dashoffset:100;opacity:0}}` });
}
const dark = (c) => c === cfg.colors.dark;

function stack(c) {
  const list = cfg.stack.slice(0, 16), size = 138, gap = 14, x0 = (1280 - 8 * size - 7 * gap) / 2;
  const h = 76 + Math.ceil(list.length / 8) * (size + gap) + 20;
  return card(1280, h, c, (t) => {
    let out = t(x0, 49, "$ ls ~/stack", { size: 21, fill: c.muted });
    list.forEach((it, i) => {
      const x = x0 + (i % 8) * (size + gap), y = 76 + Math.floor(i / 8) * (size + gap);
      out += `<g class="flip" ${delay(0.2 + i * 0.14)}>${sq(x, y, size, c.squares[0], `stroke="${c.border}"`)}${icon(it.icon, x + 44, y + 27, 50, c.squares[dark(c) ? 4 : 3])}${t(x + size / 2, y + 114, it.name, { size: Math.min(17, 126 / (it.name.length * 0.6)), anchor: "middle" })}</g>`;
    });
    return out;
  });
}

function stats(c) {
  return card(630, 430, c, (t) => {
    const q = c.squares, items = [["commits", data.commits], ["PRs", data.pullRequests], ["issues", data.issues], ["stars", data.stars], ["repos", data.repos]];
    let out = t(30, 46, "$ git stats", { size: 20, fill: c.muted }) + t(600, 46, `${fmt(data.followers)} followers`, { size: 16, fill: c.muted, anchor: "end" });
    const max = Math.max(...items.map((i) => Math.log10(i[1] + 1)), 1);
    items.forEach(([label, v], i) => {
      const x = 39 + i * 114, blocks = v > 0 ? Math.max(1, Math.round(Math.log10(v + 1) / max * 10)) : 0;
      for (let b = 0; b < 10; b++) {
        const y = 351 - b * 25;
        out += sq(x + 7, y, 21, q[0]) + sq(x + 32, y, 21, q[0]) + sq(x + 57, y, 21, q[0]);
        if (b < blocks) {
          const f = q[Math.min(4, 1 + Math.floor(b / 10 * 4))];
          out += `<g class="drop" ${delay(0.2 + i * 0.25 + b * 0.09)}>${sq(x + 7, y, 21, f)}${sq(x + 32, y, 21, f)}${sq(x + 57, y, 21, f)}</g>`;
        }
      }
      out += t(x + 42, 351 - blocks * 25 + 14, fmt(v), { size: 21, anchor: "middle", cls: "fade", extra: delay(0.5 + i * 0.25 + blocks * 0.09) });
      out += t(x + 42, 397, label, { size: 16, fill: c.muted, anchor: "middle" });
    });
    return out;
  }, { period: 11, label: sample });
}

function languages(c) {
  return card(630, 430, c, (t) => {
    const q = c.squares;
    let out = t(30, 46, "$ du --languages", { size: 20, fill: c.muted });
    let list = Object.entries(data.languages).filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]);
    if (list.length > 5) list = [...list.slice(0, 4), ["Other", list.slice(4).reduce((s, e) => s + e[1], 0)]];
    const total = list.reduce((s, e) => s + e[1], 0);
    const rows = list.map(([name, size]) => ({ name, exact: size / total * 100, n: Math.floor(size / total * 100) }));
    let left = total ? 100 - rows.reduce((s, r) => s + r.n, 0) : 0;
    for (const r of [...rows].sort((a, b) => (b.exact - b.n) - (a.exact - a.n))) if (left-- > 0) r.n++;
    const colors = [q[4], q[3], q[2], q[1], c.muted], cells = rows.flatMap((r, i) => Array(r.n).fill(colors[i]));
    for (let i = 0; i < 100; i++) {
      const x = 30 + (i % 10) * 32, y = 79 + Math.floor(i / 10) * 32;
      out += sq(x, y, 27, q[0]);
      if (cells[i]) out += sq(x, y, 27, cells[i], `class="pop" ${delay(0.2 + i * 0.032)}`);
    }
    if (!rows.length) out += t(372, 110, "No languages yet", { size: 16, fill: c.muted });
    rows.forEach((r, i) => {
      const y = 100 + i * 61;
      out += `<g class="fade" ${delay(0.6 + i * 0.5)}>${sq(372, y - 16, 20, colors[i])}${t(404, y, wrap(r.name, 17, 1)[0], { size: 19 })}${t(404, y + 23, r.exact < 1 ? "<1%" : Math.round(r.exact) + "%", { size: 16, fill: c.muted })}</g>`;
    });
    return out;
  }, { label: sample });
}

function streak(c) {
  const days = data.calendar.weeks.flatMap((w) => w.contributionDays);
  let best = { len: 0, start: -1, end: -1 }, run = 0;
  days.forEach((d, i) => {
    run = d.contributionCount > 0 ? run + 1 : 0;
    if (run > best.len) best = { len: run, start: i - run + 1, end: i };
  });
  let end = days.length - 1;
  if (end >= 0 && days[end].contributionCount === 0) end--; // today isn't over yet
  let start = end;
  while (start >= 0 && days[start].contributionCount > 0) start--;
  const cur = { len: end - start, start: start + 1, end };
  const d = (i) => new Date(days[i].date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const range = (s) => s.len ? (s.len === 1 ? d(s.start) : `${d(s.start)} - ${d(s.end)}`) : "no active streak";
  return card(1280, 330, c, (t) => {
    const q = c.squares, lv = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
    let out = t(34, 50, "$ git streak", { size: 21, fill: c.muted });
    const step = Math.min(0.14, 4 / Math.max(best.len, 1));
    let i = 0;
    data.calendar.weeks.forEach((w, x) => {
      const col = [], lit = [];
      for (const day of w.contributionDays) {
        const px = 34 + x * 16.5, py = 110 + day.weekday * 16.5;
        col.push(sq(px, py, 13, q[lv[day.contributionLevel]]));
        if (i >= best.start && i <= best.end) lit.push(sq(px, py, 13, q[4], `stroke="${c.text}" stroke-width="1.6" class="pop" ${delay(2.3 + (i - best.start) * step)}`));
        i++;
      }
      out += `<g class="fade" ${delay(x * 0.035)}>${col.join("")}</g>` + lit.join("");
    });
    out += t(34, 272, "last 12 months, longest streak outlined", { size: 15, fill: c.muted });
    out += `<path d="M936 48V282" stroke="${c.border}" stroke-width="1.5"/>`;
    [["total contributions", fmt(data.calendar.totalContributions), days.length ? `${d(0)} - ${d(days.length - 1)}` : ""],
     ["current streak", `${cur.len} ${cur.len === 1 ? "day" : "days"}`, range(cur)],
     ["longest streak", `${best.len} ${best.len === 1 ? "day" : "days"}`, range(best)]].forEach(([label, value, sub], k) => {
      const y = 76 + k * 83;
      out += `<g class="fade" ${delay(0.8 + k * 0.5)}>${t(962, y, label, { size: 15, fill: c.muted })}${t(962, y + 33, value, { size: 31, fill: q[dark(c) ? 4 : 3] })}${t(962, y + 55, sub, { size: 12.5, fill: c.muted })}</g>`;
    });
    return out;
  }, { period: 13, label: sample });
}

function heading(c) {
  return card(1280, 84, c, (t) => {
    let out = t(40, 52, "$ ls ~/projects", { size: 24 });
    for (let i = 0; i < 12; i++) out += sq(1000 + i * 20, 34, 16, c.squares[1 + (i % 4)], `class="pop" ${delay(0.2 + i * 0.09)}`);
    return out;
  }, { period: 10 });
}

function project(c, p) {
  return card(630, 270, c, (t) => {
    const q = c.squares;
    let out = t(30, 58, wrap(p.name, 30, 1)[0], { size: 28, cls: "fade", extra: delay(0.2) });
    wrap(p.description, 52, 3).forEach((l, i) => { out += t(30, 105 + i * 27, l, { size: 18, fill: c.muted, cls: "fade", extra: delay(0.45 + i * 0.2) }); });
    out += `<g class="fade" ${delay(1.1)}>${sq(30, 205, 19, q[3])}${t(60, 221, p.language, { size: 16 })}</g>`;
    let x = 72 + p.language.length * 9.6;
    p.tags.slice(0, 3).forEach((tag, i) => {
      const w = tag.length * 8.4 + 20;
      if (x + w > 608) return;
      out += `<g class="flip" ${delay(1.3 + i * 0.2)}><rect x="${n2(x)}" y="199" width="${n2(w)}" height="31" rx="7" fill="${q[0]}" stroke="${c.border}"/>${t(x + w / 2, 220, tag, { size: 14, anchor: "middle" })}</g>`;
      x += w + 8;
    });
    for (let i = 0; i < 3; i++) out += sq(540 + i * 22, 35, 16, q[i + 2], `class="pop" ${delay(0.5 + i * 0.15)}`);
    return out;
  }, { period: 11 });
}

function link(c, l) {
  return card(300, 84, c, (t) => {
    const size = Math.min(25, 190 / (l.label.length * 0.6)), w = 34 + 14 + l.label.length * size * 0.6, x = (300 - w) / 2;
    return `<g class="flip" ${delay(0.2)}>${icon(l.icon, x, 25, 34, c.squares[dark(c) ? 4 : 3])}</g>` + t(x + 48, 51, l.label, { size, cls: "fade", extra: delay(0.55) });
  }, { period: 10 });
}

function footer(c) {
  return card(1280, 150, c, (t) => {
    const q = c.squares;
    let out = t(40, 54, "$ git push origin main", { size: 23 });
    for (let i = 0; i < 48; i++) {
      out += sq(40 + i * 25, 87, 20, q[0]);
      out += sq(40 + i * 25, 87, 20, q[1 + Math.floor(i / 12)], `class="pop" ${delay(0.5 + i * 0.055)}`);
    }
    out += t(1240, 54, "Everything up-to-date", { size: 21, fill: q[dark(c) ? 4 : 3], anchor: "end", cls: "fade", extra: delay(3.4) });
    return out;
  });
}

/* ---------- write ---------- */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const out = root + "profile/cards/";
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

async function both(name, make) {
  for (const mode of ["light", "dark"]) {
    const k = make(cfg.colors[mode], mode === "dark");
    // the extra "A" keeps the subset non-empty
    const woff2 = await subsetFont(font, k.text() + "A", { targetFormat: "woff2" });
    await writeFile(`${out}${name}-${mode}.svg`, k.svg(woff2.toString("base64")));
  }
}
const pic = (name, alt, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
const linked = (url, html) => `<a href="${esc(url)}">${html}</a>`;

await both("header", header);
await both("about", about);
await both("stack", stack);
await both("stats", stats);
await both("languages", languages);
await both("streak", streak);
await both("projects", heading);
const projects = [], links = [];
for (const p of cfg.projects) {
  const name = "project-" + slug(p.name);
  await both(name, (c) => project(c, p));
  projects.push(linked(p.link, pic(name, `${p.name}: ${p.description}`, "49%")));
}
for (const l of cfg.links) {
  const name = "link-" + slug(l.label);
  await both(name, (c) => link(c, l));
  links.push(linked(l.url, pic(name, l.label, "23%")));
}
await both("footer", footer);

const rows = [];
for (let i = 0; i < projects.length; i += 2) rows.push(`<p align="center">\n${projects.slice(i, i + 2).join("\n")}\n</p>`);
const note = sample ? " (sample data)" : "";
await writeFile(root + "README.md", `<p align="center">${pic("header", `${cfg.name}, ${cfg.role}. ${cfg.location}`, "100%")}</p>
<p align="center">${pic("about", "About: " + cfg.about.map((a) => `${a.message} (${a.date})`).join("; "), "100%")}</p>
<p align="center">${pic("stack", "Stack: " + cfg.stack.map((s) => s.name).join(", "), "100%")}</p>
<p align="center">
${pic("stats", "GitHub stats: commits, pull requests, issues, stars and repositories" + note, "49%")}
${pic("languages", "Most used languages" + note, "49%")}
</p>
<p align="center">${pic("streak", "Contribution graph and streaks" + note, "100%")}</p>
<p align="center">${pic("projects", "Projects", "100%")}</p>
${rows.join("\n")}
<p align="center">
${links.join("\n")}
</p>
<p align="center">${pic("footer", "git push origin main: Everything up-to-date", "100%")}</p>
`);
console.log(`Rendered ${sample ? "with sample data" : "with GitHub data"} -> profile/cards/ and README.md`);
