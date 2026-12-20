// every pose the build guide shows, sampled, for guide_check.py: node tools/guide_dump.js 3 out/guide_3.json
const K = require('../site/kit.js'), G = require('../site/guide.js'), fs = require('fs'), [, , T, out] = process.argv;
const kit = K.build({ t: +T }), g = G.build(kit), idx = {}; kit.parts.forEach((p, i) => (idx[p.group] = idx[p.group] || []).push(i));
const mat = (s, piv, off = [0, 0, 0]) => { const ex = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => G.rot(s.a, s.deg, v)), o = G.world(s, piv, off); return [0, 1, 2].map(r => [ex[0][r], ex[1][r], ex[2][r], o[r]]); };
const along = path => { const r = []; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], L = Math.hypot(...b.map((v, k) => v - a[k])), us = []; for (let d = 0; d < L; d += 5) us.push(d / L); for (const x of [4, 3, 2, 1, .5]) if (x < L) us.push(1 - x / L); us.sort((p, q) => p - q).forEach(u => r.push(a.map((v, k) => v + (b[k] - v) * u))); } r.push(path[path.length - 1]); return r; };
const moves = g.moves.map(m => {
  const st = {}; for (const q in m.at) st[q] = mat(m.at[q], g.piv[q]);
  if (m.kind === 'part') return { title: m.title, part: m.i, still: st, poses: along(kit.parts[m.i].path).map(o => mat(m.at[m.group], g.piv[m.group], o)) };
  const n = Math.ceil(Math.max(...Object.values(m.ways).map(G.travel)) / 5), es = [...Array(n + 1).keys()].map(i => i / n).concat([.985, .99, .995]).sort((a, b) => a - b);
  const ways = {}; for (const q in m.ways) ways[q] = es.map(e => mat(G.between(m.ways[q], e), g.piv[q])); return { title: m.title, still: st, ways };
});
fs.writeFileSync(out, JSON.stringify({ t: +T, idx, parts: kit.parts.map(p => ({ key: p.key, group: p.group, outer: p.outer, holes: p.holes, f: p.f })), moves }));
