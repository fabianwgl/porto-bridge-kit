/* Ponte Luís I laser-cut kit: every flat part, where it goes in 3D, and the order it goes in.
   Units are millimetres. Scale 1:500 (1 mm = 0.5 m).
   World axes: x along the bridge, y up, z across. y = 0 is the top face of the base.
   Works in node (require) and in the browser (needs ClipperLib). */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('clipper-lib'));
  else root.Kit = make(root.ClipperLib);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const K = 1e4;

  /* ---------- 2D geometry on top of Clipper ---------- */
  const toC = ps => ps.map(p => p.map(([x, y]) => ({ X: Math.round(x * K), Y: Math.round(y * K) })));
  const fromC = ps => ps.map(p => p.map(q => [q.X / K, q.Y / K]));
  const ccw = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a >= 0 ? p : p.slice().reverse(); };
  function bool(type, a, b) {
    const c = new C.Clipper();
    c.StrictlySimple = true;
    c.AddPaths(toC(a), C.PolyType.ptSubject, true);
    if (b && b.length) c.AddPaths(toC(b), C.PolyType.ptClip, true);
    const out = new C.Paths();
    c.Execute(type, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
    return fromC(out);
  }
  const union = a => bool(C.ClipType.ctUnion, a.map(ccw));          // loose outlines, any direction
  const join = (a, b) => bool(C.ClipType.ctUnion, a, b.map(ccw));   // a finished shape (keeps its holes) plus loose outlines
  const diff = (a, b) => bool(C.ClipType.ctDifference, a, b.map(ccw));
  const inter = (a, b) => bool(C.ClipType.ctIntersection, a, b);
  function offset(a, d, round) {
    const o = new C.ClipperOffset(4, 0.015 * K);
    o.AddPaths(toC(a), round === false ? C.JoinType.jtMiter : C.JoinType.jtRound, C.EndType.etClosedPolygon);
    const out = new C.Paths();
    o.Execute(out, d * K);
    return fromC(out);
  }
  const clean = a => fromC(C.Clipper.CleanPolygons(toC(a), 0.012 * K)).filter(p => p.length > 2);
  /* fills sharp inner corners with a small radius: stronger webs, cleaner laser path */
  const fillet = (a, r) => offset(offset(a, r), -r);
  function clipLines(lines, region) {
    if (!lines.length) return [];
    const c = new C.Clipper(), tree = new C.PolyTree();
    c.AddPaths(toC(lines), C.PolyType.ptSubject, false);
    c.AddPaths(toC(region), C.PolyType.ptClip, true);
    c.Execute(C.ClipType.ctIntersection, tree, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
    return fromC(C.Clipper.OpenPathsFromPolyTree(tree)).filter(l => l.length > 1);
  }
  const rect = (x0, y0, x1, y1) => [[Math.min(x0, x1), Math.min(y0, y1)], [Math.max(x0, x1), Math.min(y0, y1)], [Math.max(x0, x1), Math.max(y0, y1)], [Math.min(x0, x1), Math.max(y0, y1)]];
  const box = (cx, cy, w, h) => rect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
  const circle = (cx, cy, r, n) => { n = n || Math.max(16, Math.ceil(r * 8)); const p = []; for (let i = 0; i < n; i++) p.push([cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]); return p; };
  const bar = ([x0, y0], [x1, y1], w) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; return [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]; };
  function stroke(pts, w) {
    const o = new C.ClipperOffset(4, 0.015 * K);
    o.AddPaths(toC([pts]), C.JoinType.jtRound, C.EndType.etOpenButt);
    const out = new C.Paths(); o.Execute(out, w / 2 * K); return fromC(out);
  }
  const mir = ps => ps.map(p => p.map(([x, y]) => [-x, y]).reverse());
  const mirL = ls => ls.map(l => l.map(([x, y]) => [-x, y]));
  const move = (ps, dx, dy) => ps.map(p => p.map(([x, y]) => [x + dx, y + dy]));
  const both = f => [...f(1), ...f(-1)];
  const range = (a, b, s) => { const r = []; for (let x = a; x <= b + 1e-6; x += s) r.push(x); return r; };
  const stadium = (cx, cy, w, hh) => { const r = w / 2, p = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; p.push([cx + r * Math.cos(a), cy + hh / 2 - r + r * Math.sin(a)]); } for (let i = 0; i <= 12; i++) { const a = Math.PI + Math.PI * i / 12; p.push([cx + r * Math.cos(a), cy - hh / 2 + r + r * Math.sin(a)]); } return p; };
  const archDoor = (cx, y0, w, h) => { const r = w / 2, p = [[cx - r, y0], [cx + r, y0]]; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; p.push([cx + r * Math.cos(a), y0 + h - r + r * Math.sin(a)]); } return p; };

  /* ---------- single-line engraving font, 4 x 6 grid ---------- */
  const G = {
    A: [[0, 0, 2, 6, 4, 0], [.7, 2, 3.3, 2]], B: [[0, 0, 0, 6, 2.6, 6, 3.6, 5.2, 3.6, 4, 2.6, 3.2, 0, 3.2], [2.6, 3.2, 4, 2.3, 4, .9, 2.8, 0, 0, 0]], C: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1]],
    D: [[0, 0, 0, 6, 2.4, 6, 4, 4.6, 4, 1.4, 2.4, 0, 0, 0]], E: [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3.1, 3, 3.1]], F: [[0, 0, 0, 6, 4, 6], [0, 3.1, 3, 3.1]], G: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 3, 0, 4, 1, 4, 2.8, 2.3, 2.8]],
    H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[1, 0, 1, 6]], J: [[3, 6, 3, 1, 2.2, 0, .8, 0, 0, 1]], K: [[0, 0, 0, 6], [4, 6, 0, 2.4], [1.4, 3.6, 4, 0]], L: [[0, 6, 0, 0, 3.6, 0]], M: [[0, 0, 0, 6, 2, 2.6, 4, 6, 4, 0]],
    N: [[0, 0, 0, 6, 4, 0, 4, 6]], O: [[1, 0, 0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0]], P: [[0, 0, 0, 6, 3, 6, 4, 5.1, 4, 3.6, 3, 2.7, 0, 2.7]], Q: [[1, 0, 0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0], [2.6, 1.6, 4.2, -.4]], R: [[0, 0, 0, 6, 3, 6, 4, 5.1, 4, 3.7, 3, 2.9, 0, 2.9], [2.2, 2.9, 4, 0]],
    S: [[4, 5.1, 3, 6, 1, 6, 0, 5.1, 0, 4, 1, 3.2, 3, 2.8, 4, 2, 4, .9, 3, 0, 1, 0, 0, .9]], T: [[2, 0, 2, 6], [0, 6, 4, 6]], U: [[0, 6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 6]], V: [[0, 6, 2, 0, 4, 6]], 'Í': [[1, 0, 1, 6], [.8, 7, 2.2, 8.4]],
    0: [[1, 0, 0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0]], 1: [[.6, 4.8, 2, 6, 2, 0]], 2: [[0, 5, 1, 6, 3, 6, 4, 5, 4, 3.8, 0, 0, 4, 0]], 3: [[0, 5.2, 1, 6, 3, 6, 4, 5.1, 4, 3.9, 3, 3.1, 1.6, 3.1], [3, 3.1, 4, 2.2, 4, .9, 3, 0, 1, 0, 0, .8]], 4: [[3, 0, 3, 6, 0, 1.8, 4, 1.8]], 5: [[3.8, 6, .4, 6, 0, 3.2, 2.8, 3.6, 4, 2.5, 4, 1, 3, 0, 1, 0, 0, .8]],
    6: [[3.6, 5.4, 2.8, 6, 1.2, 6, 0, 4.6, 0, 1, 1, 0, 3, 0, 4, 1, 4, 2.4, 3, 3.4, 1, 3.4, 0, 2.4]], 7: [[0, 6, 4, 6, 1.4, 0]], 8: [[1, 3.2, 0, 4.1, 0, 5.2, 1, 6, 3, 6, 4, 5.2, 4, 4.1, 3, 3.2, 1, 3.2, 0, 2.2, 0, .9, 1, 0, 3, 0, 4, .9, 4, 2.2, 3, 3.2]], 9: [[.4, .6, 1.2, 0, 2.8, 0, 4, 1.4, 4, 5, 3, 6, 1, 6, 0, 5, 0, 3.6, 1, 2.6, 3, 2.6, 4, 3.6]],
    '-': [[.6, 3, 3.4, 3]], '/': [[0, 0, 3.4, 6]], '.': [[1, 0, 1, .5]], ':': [[1, 1, 1, 1.6], [1, 4, 1, 4.6]], ' ': []
  };
  const adv = ch => ch === 'I' || ch === 'Í' ? 3.4 : ch === ' ' ? 3.4 : ch === '.' || ch === ':' ? 2.6 : 5.6;
  const textW = (s, h) => ([...s].reduce((a, c) => a + adv(c), 0) - 1.6) * h / 6;
  function text(s, cx, cy, h) {
    const k = h / 6, out = []; let x = cx - textW(s, h) / 2;
    for (const ch of s) {
      for (const g of G[ch] || []) { const l = []; for (let i = 0; i < g.length; i += 2) l.push([x + g[i] * k, cy - h / 2 + g[i + 1] * k]); out.push(l); }
      x += adv(ch) * k;
    }
    return out;
  }

  /* ---------- real bridge -> model (1:500) ---------- */
  const SPAN = 172, HINGE = 23, CROWN_IN = 113, CROWN_OUT = 128, TOP_AT_PIER = 51;
  const intr = x => CROWN_IN - (CROWN_IN - HINGE) * (x / SPAN) ** 2;
  const extr = x => CROWN_OUT - (CROWN_OUT - TOP_AT_PIER) * (x / SPAN) ** 2;
  const PX = 36.5 / 3;                       // truss panel
  const XH = [36.5, 109.5], XT = 182, XO = 255.5, XA = 304;
  const ZR = 18, ZU = 10, ZL = 9, ZS = 24;   // planes: arch ribs, upper trusses, lower trusses, shore walls
  const PLAY = 0.12;                         // extra play along a tab
  const LOW0 = 19, LOW1 = 28, UP0 = 121, UP1 = 134, CAP = 54, STEP = 66, XS = 152, XD = 98, XE = 310;

  function build(opt) {
    opt = opt || {};
    const t = opt.t || 3, g = opt.fit == null ? 0.05 : opt.fit, h = t / 2, tw = t + g, gl = g + PLAY;
    const parts = [];
    /* tight across the ply, a little free along the tab, so long rows of tabs go in */
    const slot = (cx, cy, w, hh) => box(cx, cy, w + (w === t ? g : gl), hh + (hh === t ? g : gl));
    /* open notch with a lead-in: full width w below, 0.6 mm wider on each side at the mouth y1 */
    const mouth = (c, w, y0, y1) => [rect(c - w / 2, y0, c + w / 2, y1 + 1), [[c - w / 2, y1 - 1.6], [c + w / 2, y1 - 1.6], [c + w / 2 + .6, y1 + .01], [c - w / 2 - .6, y1 + .01]]];

    /* plane frames: local (u,v) with the engraved face looking along +n */
    function frame(plane, at, face) {
      const f = face || 1;
      if (plane === 'XY') return { o: [0, 0, at], u: [f, 0, 0], v: [0, 1, 0], n: [0, 0, f], flip: f < 0 };
      if (plane === 'YZ') return { o: [at, 0, 0], u: [0, 0, -f], v: [0, 1, 0], n: [f, 0, 0], flip: f > 0 };
      if (plane === 'XZ') return { o: [0, at, 0], u: [1, 0, 0], v: [0, 0, -1], n: [0, 1, 0], flipV: true };
      return plane;
    }
    /* shape and eng are drawn in world plane coordinates: XY -> (x,y), YZ -> (z,y), XZ -> (x,z) */
    function add(id, name, plane, at, face, shape, eng, o) {
      const f = frame(plane, at, face); o = o || {};
      let s = clean(shape), e = eng || [];
      if (f.flip) { s = mir(s); e = mirL(e); }
      if (f.flipV) { s = s.map(p => p.map(([x, y]) => [x, -y]).reverse()); e = e.map(l => l.map(([x, y]) => [x, -y])); }
      s = s.map(p => p.slice());
      let a = 0, bi = 0; s.forEach((p, i) => { const ar = Math.abs(C.Clipper.Area(toC([p])[0])); if (ar > a) { a = ar; bi = i; } });
      const outer = s[bi], holes = s.filter((_, i) => i !== bi);
      const inset = offset([outer, ...holes], -0.45);
      const part = { id, mark: id + (o.mark || ''), name, outer, holes, eng: clipLines(e, inset), f: { o: f.o, u: f.u, v: f.v, n: f.n }, group: o.group || 'base', step: o.step || 0, path: o.path || [[0, 60, 0], [0, 0, 0]], order: o.order || 0 };
      if (o.label !== false) tag(part, inset); else part.tag = [];
      part.n = parts.filter(p => p.id === id).length + 1;
      part.key = id + '#' + part.n;
      parts.push(part);
      return part;
    }
    /* engrave the part number where the solid is widest, like the numbers on the kits in the reference */
    function tag(part, inset) {
      const bb = bounds(part.outer);
      for (const hh of [3, 2.4, 1.9]) {
        const w = textW(part.mark, hh) + 1.2, hb = hh + 1.0;
        let best = null;
        const st = Math.max(0.8, Math.min(2.5, Math.max(bb[2] - bb[0], bb[3] - bb[1]) / 70));
        for (let y = bb[1] + hb / 2; y <= bb[3] - hb / 2 + 1e-6; y += st) for (let x = bb[0] + w / 2; x <= bb[2] - w / 2 + 1e-6; x += st) {
          const b = box(x, y, w, hb);
          if (!b.every(p => inside(p, part.outer)) || !inside([x, y], part.outer)) continue;
          if (part.holes.some(q => hits(q, b))) continue;
          if (part.eng.some(l => lineHits(l, b))) continue;
          if (area(inter([b], inset)) < w * hb * 0.999) continue;
          const score = -Math.abs(x - (bb[0] + bb[2]) / 2) - Math.abs(y - (bb[1] + bb[3]) / 2) * 0.7;
          if (!best || score > best[0]) best = [score, x, y];
        }
        if (best) { part.tag = text(part.mark, best[1], best[2], hh); return; }
      }
      part.tag = [];
    }

    /* ---------- lattice helpers ---------- */
    function lattice(xs, yb, yt, chord, web, opts) {
      opts = opts || {}; const s = [];
      const pts = []; for (let i = 0; i < xs.length - 1; i++) { const n = 8; for (let k = 0; k < n; k++) pts.push(xs[i] + (xs[i + 1] - xs[i]) * k / n); } pts.push(xs[xs.length - 1]);
      s.push(...stroke(pts.map(x => [x, yb(x) + chord / 2 * Math.hypot(1, slope(yb, x))]), chord));
      s.push(...stroke(pts.map(x => [x, yt(x) - chord / 2 * Math.hypot(1, slope(yt, x))]), chord));
      xs.forEach((x, i) => {
        s.push(bar([x, yb(x) + chord / 2], [x, yt(x) - chord / 2], opts.post || web));
        if (i) { const a = xs[i - 1], m = chord / 2; s.push(bar([a, yb(a) + m], [x, yt(x) - m], web), bar([a, yt(a) - m], [x, yb(x) + m], web)); }
      });
      return s;
    }
    const slope = (f, x) => (f(x + .01) - f(x - .01)) / .02;
    const flat = y => () => y;

    /* ========== A1 arch ribs ========== */
    const xsR = [0, 1, 2, 3, 4, 5, 6].map(i => i * PX).concat([91.25, 109.5, 127.75, 146, 171]);
    const xsAll = xsR.slice(1).reverse().map(x => -x).concat(xsR);
    const XC = [5 * PX, 91.25, 127.75, 146];
    const mid = x => (intr(x) + extr(x)) / 2;
    {
      const c0 = [114.6, 119.4];
      let s = lattice(xsAll, intr, extr, 2.5, 1.8, { post: 1.8 });
      both(q => { s.push(rect(q * 167.5, 18.5, q * 174, 51.6)); return []; });
      const env = [range(-171, 171, 3).map(x => [x, intr(x) + .01]).concat(range(-171, 171, 3).reverse().map(x => [x, extr(x) - .01]))];
      const pad = (x, y, w, hh) => s.push(...inter([stadium(x, y, w + .7, hh + 5)], env));
      both(q => { XC.forEach(x => pad(q * x, mid(x), t + 4, 5.4)); pad(q * XH[0], 117, t + 4, 5.4); pad(q * XH[1], mid(XH[1]), t + 4.2, 7); return []; });
      pad(0, 117, t + 4, 4.8);
      s = fillet(union(s), 0.5);
      s = s.filter(p => Math.abs(C.Clipper.Area(toC([p])[0])) / K / K > 4);
      const cut = [slot(0, 117, t, 4.8)];
      both(q => { XC.forEach(x => cut.push(slot(q * x, mid(x), t, 5.4))); cut.push(slot(q * XH[0], 117, t, 5.4), slot(q * XH[1], mid(XH[1]), t, 7)); return []; });
      s = join(diff(s, cut), both(q => [rect(q * 173, 25, q * (174 + t), 33), rect(q * 173, 40, q * (174 + t), 47)]));
      add('A1', 'Arch rib', 'XY', -ZR, 1, s, [], { group: 'arch', step: 2, order: 0, path: [[0, 70, 0], [0, 0, 0]] });
      add('A1', 'Arch rib', 'XY', ZR, 1, s, [], { group: 'arch', step: 3, order: 0, path: [[0, 0, 90], [0, 0, 0]] });
    }
    /* ========== A2/A3 cross frames between the ribs ========== */
    const zi = ZR - h, zo = ZR + h;
    {
      const w = zi - 4, hb = 6.5, tri = [[[-w, -hb + 2.2], [-2.9, 0], [-w, hb - 2.2]], [[w, -hb + 2.2], [w, hb - 2.2], [2.9, 0]], [[-w + 3.7, -hb + 2], [w - 3.7, -hb + 2], [0, -1.6]], [[-w + 3.7, hb - 2], [0, 1.6], [w - 3.7, hb - 2]]];
      const a2s = diff(union([rect(-zi, -hb, zi, hb), rect(-zo, -2.7, zo, 2.7)]), tri);
      let n = 0;
      for (const q of [-1, 1]) for (const x of XC) add('A2', 'Arch cross brace', 'YZ', q * x, 1, move(a2s, 0, mid(x)), [], { group: 'arch', step: 2, order: 2 + (n++) * .1, path: [[0, 0, 70], [0, 0, 0]] });
      const a3 = union([rect(-zi, 113.2, zi, 120.8), rect(-zo, 114.6, zo, 119.4)]);
      add('A3', 'Crown brace', 'YZ', 0, 1, diff(a3, [box(-9, 117, 7, 3), box(9, 117, 7, 3)]), [], { group: 'arch', step: 2, order: 3, path: [[0, 0, 70], [0, 0, 0]] });
    }
    /* ========== H1/H2 hanger frames: hold the road below, carry the deck above ========== */
    function hanger(levels, ty, th) {
      const L = 3.1, a = zi - L; let s = [];
      both(q => { s.push(rect(q * a, 14, q * zi, 124)); return []; });
      s.push(rect(-zi, 14, zi, 23), rect(-zi, 113, zi, 124));
      for (let i = 0; i < levels.length; i++) {
        const y = levels[i]; s.push(rect(-zi, y - 1.2, zi, y + 1.2));
        const y1 = levels[i + 1] || 114; s.push(bar([-a - 1, y], [a + 1, y1], 1.9), bar([a + 1, y], [-a - 1, y1], 1.9));
      }
      s = join(fillet(union(s), 0.6), both(q => [rect(q * (zi - 1), ty - th / 2, q * zo, ty + th / 2)]));
      return diff(s, [...both(q => [rect(q * ZL - tw / 2, 21, q * ZL + tw / 2, 24), ...mouth(q * ZU, tw, UP0, 124)]), rect(-5, 16.6, 5, 20.4)]);
    }
    for (const q of [-1, 1]) {
      add('H1', 'Long hanger frame', 'YZ', q * XH[1], 1, hanger([43, 65, mid(XH[1]), 100], mid(XH[1]), 7), [], { group: 'arch', step: 2, order: 1, path: [[0, 0, 80], [0, 0, 0]] });
      add('H2', 'Crown hanger frame', 'YZ', q * XH[0], 1, hanger([43, 61, 79, 97], 117, 5.4), [], { group: 'arch', step: 2, order: 1.5, path: [[0, 0, 80], [0, 0, 0]] });
    }
    /* ========== L1/L2 lower deck ========== */
    {
      const p = PX / 2; let s = [rect(-188, LOW0, 188, LOW0 + 1.9), rect(-188, LOW1 - 1.9, 188, LOW1)];
      for (let i = -30; i < 30; i++) s.push(i % 2 ? bar([i * p, LOW0 + 1], [(i + 1) * p, LOW1 - 1], 1.7) : bar([i * p, LOW1 - 1], [(i + 1) * p, LOW0 + 1], 1.7));
      const tabs = [0, 73, 146, 182];
      both(q => { XH.forEach(x => s.push(rect(q * x - 5, LOW0, q * x + 5, LOW1))); s.push(rect(q * 182, LOW0, q * 188, LOW1)); return []; });
      s = fillet(union(s), 0.4); s = s.filter(p => Math.abs(C.Clipper.Area(toC([p])[0])) / K / K > 2);
      s = diff(join(s, both(q => tabs.map(x => rect(q * x - 3, LOW1 - 1, q * x + 3, LOW1 + t)))), both(q => XH.map(x => rect(q * x - tw / 2, LOW0 - 1, q * x + tw / 2, 21.05))));
      for (const q of [-1, 1]) add('L1', 'Road truss', 'XY', q * ZL, q, s, [], { group: 'arch', step: 4, order: q > 0 ? 1 : 0, path: [[-430, 2.2, 0], [0, 2.2, 0], [0, 0, 0]] });
      const hol = both(q => both(r => tabs.map(x => slot(q * x, r * ZL, 6, t))));
      const e = [...range(-186, 180, 8).map(x => [[x, 0], [x + 4, 0]]), ...both(r => [[[-190, r * 6.2], [190, r * 6.2]]]), ...both(r => range(-186, 186, 6).map(x => [[x, r * 11.2], [x, r * 12.5]]))];
      add('L2', 'Road deck', 'XZ', LOW1 + h, 1, diff([rect(-190, -13, 190, 13)], hol), e, { group: 'arch', step: 5, path: [[-440, 3.3, 0], [0, 3.3, 0], [0, 0, 0]] });
    }
    /* ---------- masonry engraving ---------- */
    const bricks = (x0, y0, x1, y1, bw, bh) => { const o = []; let r = 0; for (let y = y0; y <= y1 + 1e-6; y += bh, r++) { o.push([[x0, y], [x1, y]]); if (y + bh <= y1 + 1e-6) for (let x = x0 + (r % 2 ? bw / 2 : bw); x < x1 - .3; x += bw) o.push([[x, y], [x, y + bh]]); } return o; };
    /* ========== P1..P4 stone piers ========== */
    const rows = [[7, 17], [36, 46]];
    for (const q of [-1, 1]) {
      const gr = q < 0 ? 'pierL' : 'pierR';
      const portal = withRib => {
        const s = union([rect(-28, 0, 28, CAP), ...both(r => [rect(r * 12, -t, r * 22, 1), rect(r * 8, CAP - 1, r * 16, CAP + t)])]);
        const cut = [[...archOpen()], ...both(r => rows.map(([a, b]) => slot(r * ZS, (a + b) / 2, t, b - a)))];
        if (withRib) cut.push(...both(r => [slot(r * ZR, 29, t, 8), slot(r * ZR, 43.5, t, 7)]));
        return diff(s, cut);
      };
      const archOpen = () => { const p = [[-13.3, LOW0], [13.3, LOW0], [13.3, 38]]; for (let i = 1; i < 16; i++) { const a = Math.PI * i / 16; p.push([13.3 * Math.cos(a), 38 + 10 * Math.sin(a)]); } p.push([-13.3, 38]); return p; };
      const stone = bricks(-28, 1.2, 28, 53, 7, 4.3);
      add('P1', 'Pier portal, arch side', 'YZ', q * (174 + h), -q, portal(true), stone, { group: gr, step: 6, order: 0, path: [[0, 70, 0], [0, 0, 0]] });
      for (const r of [-1, 1]) {
        const x0 = 174 + t, x1 = 190 - t;
        let s = union([rect(x0, 0, x1, CAP), ...rows.map(([a, b]) => rect(174, a, 190, b))]);
        if (q < 0) s = mir(s);
        add('P3', 'Pier side', 'XY', r * ZS, r, s, bricks(q > 0 ? x0 : -x1, 1.2, q > 0 ? x1 : -x0, 53, 5, 4.3), { group: gr, step: 6, order: 1, path: [[q * 50, 0, 0], [0, 0, 0]] });
      }
      add('P2', 'Pier portal, shore side', 'YZ', q * (190 - h), q, portal(false), stone, { group: gr, step: 6, order: 2, path: [[q * 70, 0, 0], [0, 0, 0]] });
    }
    /* ========== towers: T1 inclined sides + T2 middle frame ========== */
    const tan = 11 / 64, ca = 1 / Math.hypot(1, tan), sa = tan * ca;
    function towerGeo(yb) {
      const zb = ZU + (UP0 - yb) * tan, len = (UP0 - yb) / ca, v0 = h * sa / ca + .04, v1 = len - h * sa / ca - .05;
      const hw = v => 5.2 + (len - v) * 0.052;
      const n = len > 60 ? 3 : 2, vs = []; for (let i = 0; i <= n; i++) vs.push(6.5 + (len - 13) * i / n);
      /* side, drawn in (x from tower centre, v up the slope) */
      let s = [];
      both(q => { s.push([[q * hw(v0), v0], [q * hw(v1), v1], [q * (hw(v1) - 2.4), v1], [q * (hw(v0) - 2.4), v0]]); return []; });
      s.push(rect(-hw(v0), v0, hw(v0), v0 + 2.4), rect(-hw(v1), v1 - 2.4, hw(v1), v1));
      vs.forEach((v, i) => { s.push(box(0, v, 2 * hw(v) - .4, 2), box(0, v, t + 4.8, 9.6)); if (i) { const u = vs[i - 1]; s.push(bar([-hw(u) + 1, u], [hw(v) - 1, v], 1.7), bar([hw(u) - 1, u], [-hw(v) + 1, v], 1.7)); } });
      s = fillet(union(s), .55).filter(p => Math.abs(C.Clipper.Area(toC([p])[0])) / K / K > 3.2);
      const side = diff(join(s, [rect(-2, v1 - 1, 2, v1 + 2.6), ...both(q => [box(q * 5, v0 - t * .46, 3.4, t * .92 + .6)])]), vs.map(v => slot(0, v, t, 6)));
      /* middle frame, drawn in (z, y) */
      const E = (v, d) => [zb - v * sa + (d - h) * ca, yb + v * ca + (d - h) * sa];
      const top = ZU - h / ca, bot = zb - h / ca + 0; // half width at y = UP0 and y = yb
      const W = y => bot + (top - bot) * (y - yb) / (UP0 - yb);
      const trap = [[-W(yb), yb], [W(yb), yb], [W(UP0), UP0], [-W(UP0), UP0]];
      let m = [rect(-W(yb), yb, W(yb), yb + 3.4), rect(-W(UP0) - 1, UP0 - 4, W(UP0) + 1, UP0)];
      both(q => { m.push([[q * W(yb), yb], [q * W(UP0), UP0], [q * (W(UP0) - 2.6), UP0], [q * (W(yb) - 2.6), yb]]); return []; });
      const ys = vs.map(v => yb + v * ca);
      ys.forEach((y, i) => { m.push(rect(-W(y), y - 1.1, W(y), y + 1.1)); both(q => { m.push([[q * W(y - 4), y - 4], [q * W(y + 4), y + 4], [q * (W(y + 4) - 4), y + 4], [q * (W(y - 4) - 4), y - 4]]); return []; }); if (i) { const y0 = ys[i - 1]; m.push(bar([-W(y0) + 1.3, y0], [W(y) - 1.3, y], 1.8), bar([W(y0) - 1.3, y0], [-W(y) + 1.3, y], 1.8)); } });
      m = fillet(inter(union(m), [trap]), .55);
      const tg = ZU - h - .15, tn = W(124) - .25;   // neck stays clear of the side tabs
      const ext = [rect(-6, yb - t, 6, yb + 1), (r => r.concat(r.map(([z, y]) => [-z, y]).reverse()))([[tn, UP0 - 1.5], [tn, 124], [tg, 124.4], [tg, 125.2], [tg - .8, 126]])];
      vs.forEach(v => both(q => { const a = v - 2.97, b = v + 2.97, p = [E(a, -.4), E(b, -.4), E(b, t), E(a, t)]; ext.push(p.map(([z, y]) => [q * z, y])); return []; }));
      return { side, mid: join(m, ext), zb, ca, sa };
    }
    const tBase = { main: CAP + t, outer: STEP + t }, geo = { main: towerGeo(tBase.main), outer: towerGeo(tBase.outer) };
    const towerSlots = (k, x) => { const G2 = geo[k], yb = tBase[k], zc = G2.zb + h * tan, w = t / ca + t * tan + .12; return [slot(x, 0, t, 12), ...both(r => [-5, 5].map(d => box(x + d, r * zc, 3.4 + g + .1, w + g)))]; };
    function tower(k, q, x, ids, gr) {
      const G2 = geo[k], yb = tBase[k];
      add(ids[1], 'Tower core' + (k === 'main' ? ', tall' : ', short'), 'YZ', q * x, 1, G2.mid, [], { group: gr, step: 11, order: 0, path: [[0, 60, 0], [0, 0, 0]] });
      for (const r of [1, -1]) {
        const pl = { o: [q * x, yb, r * G2.zb], u: [r, 0, 0], v: [0, ca, -r * sa], n: [0, sa, r * ca] };
        add(ids[0], 'Tower side' + (k === 'main' ? ', tall' : ', short'), pl, 0, 1, G2.side, [], { group: gr, step: 11, order: 1, path: [[0, 50 * sa, r * 50 * ca], [0, 0, 0]] });
      }
    }
    for (const q of [-1, 1]) {
      /* pier cap */
      const cut = [...towerSlots('main', XT), ...both(r => [slot(174 + h, r * 12, t, 8), slot(190 - h, r * 12, t, 8)])];
      let s = diff([rect(170, -30, 194, 30)], cut); let e = [rect(171.3, -28.7, 192.7, 28.7)].map(p => [...p, p[0]]);
      if (q < 0) { s = mir(s); e = mirL(e); }
      add('P4', 'Pier cap', 'XZ', CAP + h, 1, s, e, { group: q < 0 ? 'pierL' : 'pierR', step: 6, order: 3, path: [[0, 50, 0], [0, 0, 0]] });
      tower('main', q, XT, ['T1', 'T2'], q < 0 ? 'towL' : 'towR');
      tower('outer', q, XO, ['T3', 'T4'], q < 0 ? 'touL' : 'touR');
    }
    /* ========== S shores: quay, houses, rock, abutment ========== */
    const win = (x, y, w, hh) => rect(x - w / 2, y, x + w / 2, y + hh);
    function shore(q) {
      const porto = q < 0, gr = porto ? 'shoreL' : 'shoreR';
      const prof = [[196, 0], [318, 0], [318, 132], [317, 138], [318.5, 138], [318.5, 141], [316, 144], [297, 144], [294.5, 141], [294.5, 138], [296, 138], [296, 115], [291, 111], [289, 103], [284, 100], [282, 91], [277, 88], [274.5, 78], [271, 74], [270, STEP], [241, STEP]];
      const cut = [], e = [];
      if (porto) {
        const w = [196, 207, 217.5, 229.5, 241], H = [47, 57, 44, 53];
        for (let i = 3; i >= 0; i--) {
          const a = w[i], b = w[i + 1], y = H[i], c = (a + b) / 2;
          prof.push([b, y], [b + (i === 3 ? 0 : .6), y], [c, y + 4.6], [a - (i ? .6 : 0), y], [a, y]);
          for (let fl = 35.5; fl + 4 < y; fl += 6.6) { cut.push(win(c - 2.6, fl, 2.3, 3.7), win(c + 2.6, fl, 2.3, 3.7)); e.push([[a + 1, fl - 1], [b - 1, fl - 1]]); }
          e.push([[a + .8, y - .9], [b - .8, y - .9]]); if (i) e.push([[a, 31], [a, Math.min(y, H[i - 1]) - .6]]);
        }
        for (const c of [203.5, 218.5, 233.5]) { cut.push(archDoor(c, 5, 8.4, 17)); e.push(...[archDoor(c, 4.4, 10.4, 19)].map(p => [...p.slice(1), p[0]])); }
      } else {
        for (const [a, b, y] of [[218.5, 241, 41], [196, 218.5, 45]]) { const c = (a + b) / 2; prof.push([b, y], [c, y + 9.5], [a, y]); cut.push(circle(c, y + 3.2, 2.1)); for (const d of [-6.6, 6.6]) cut.push(archDoor(c + d, 33.2, 3.6, 6)); cut.push(archDoor(c, 33.2, 5, 7)); e.push([[a + 1, y - 1.2], [c - 3.4, y - 1.2]], [[c + 3.4, y - 1.2], [b - 1, y - 1.2]]); }
        e.push(...bricks(198, 2, 239, 14, 7, 4));
        e.push([[204, 17.5], [234, 17.5]], [[204, 26.2], [234, 26.2]]);
      }
      e.push([[196, 31.2 + (t - 3)], [241, 31.2 + (t - 3)]], [[196, 27.2], [241, 27.2]]);
      e.push(...bricks(244, 2, 268, 64, 8, 5.16).filter(l => true));
      /* rock strata */
      for (let k = 0; k < 11; k++) { const l = []; for (let x = 270; x <= 296; x += 1) l.push([x, 6 + k * 9 + (x - 270) * .55 + 1.7 * Math.sin(x * .42 + k * 1.9) + .6 * Math.sin(x * .9 + k)]); e.push(l); }
      e.push(...bricks(297, 2, 317, 136, 7, 5.15));
      const sh = { S3: [[8, 20], [44, 56]], S2: [[8, 20], [60, 72], [108, 118]], Q: [[208, 12], [234, 8]], S4: [245.6, 265.4] };
      let s = [ccw(prof)];
      s = union([...s, rect(199, -t, 209, 1), rect(274, -t, 286, 1), rect(310, -t, 316, 1), ...sh.S4.map(x => rect(x - 2.2, STEP - 1, x + 2.2, STEP + t))]);
      cut.push(...sh.S3.map(([a, b]) => slot(XO, (a + b) / 2, t, b - a)), ...sh.S2.map(([a, b]) => slot(XA, (a + b) / 2, t, b - a)), ...sh.Q.map(([x, w]) => slot(x, LOW1 + h, w, t)));
      s = diff(s, cut);
      const inS = ZS - h, outS = ZS + h, M = a => porto ? mir(a) : a, ML = a => porto ? mirL(a) : a;
      const id = porto ? ['S1', 'Porto shore wall'] : ['S2', 'Gaia shore wall'];
      const sign = porto ? [] : text('CAVES', 219, 22, 5), back = sign.map(l => l.map(([x, y]) => [438 - x, y]));   // reads the right way round from each side
      add(...id, 'XY', -ZS, -1, M(s), ML([...e, ...back]), { mark: 'B', group: gr, step: 8, order: 0, path: [[0, 80, 0], [0, 0, 0]] });
      /* abutment */
      const ab = diff(union([rect(-inS, 0, inS, UP1), rect(-7, -t, 7, 1), ...both(r => sh.S2.map(([a, b]) => rect(r * (inS - 1), a, r * outS, b)))]), [...both(r => mouth(r * ZU, tw, UP0, UP1)), archDoor(0, 14, 22, 40), archDoor(0, 66, 22, 38)]);
      add('S4', 'Abutment', 'YZ', q * XA, q, ab, bricks(-inS, 2, inS, 132, 8, 5.2), { group: gr, step: 8, order: 1, path: [[0, 0, 70], [0, 0, 0]] });
      /* outer pier with the tunnel mouth */
      const op = diff(union([rect(-inS, 0, inS, STEP), rect(-7, -t, 7, 1), ...both(r => [rect(r * 9, STEP - 1, r * 15, STEP + t), ...sh.S3.map(([a, b]) => rect(r * (inS - 1), a, r * outS, b))])]), [archDoor(0, LOW1 + t, 19, 22), archDoor(0, 6, 19, 15)]);
      add('S3', 'Outer pier', 'YZ', q * XO, -q, op, bricks(-inS, 2, inS, 64, 8, 5.16), { group: gr, step: 8, order: 2, path: [[0, 0, 70], [0, 0, 0]] });
      const qx0 = 191, qx1 = XO - h - .1;
      const qs = union([rect(qx0, -(inS - .05), qx1, inS - .05), ...both(r => sh.Q.map(([x, w]) => rect(x - w / 2, r * (inS - 1), x + w / 2, r * outS)))]);
      const cob = []; for (let i = 0, z = -20; z <= 20; z += 4, i++) cob.push([[qx0 + 2, z], [qx1 - 2, z]]);
      add('S5', 'Quay road', 'XZ', LOW1 + h, 1, M(qs), ML(cob), { mark: q < 0 ? 'L' : 'R', group: gr, step: 8, order: 3, path: [[0, 0, 70], [0, 0, 0]] });
      add(...id, 'XY', ZS, 1, M(s), ML([...e, ...sign]), { mark: 'F', group: gr, step: 8, order: 4, path: [[0, 0, 90], [0, 0, 0]] });
      const pl = diff([rect(241.4, -29, 269.6, 29)], [...towerSlots('outer', XO), ...both(r => [slot(XO, r * 12, t, 6), ...sh.S4.map(x => slot(x, r * ZS, 4.4, t))])]);
      add('S6', 'Tower platform', 'XZ', STEP + h, 1, M(pl), ML([rect(242.7, -27.7, 268.3, 27.7)].map(p => [...p, p[0]])), { group: gr, step: 9, order: 5, path: [[0, 50, 0], [0, 0, 0]] });
      return sh;
    }
    shore(-1); shore(1);
    /* ========== U upper deck trusses ========== */
    const XB = [0, 6 * PX, 10.5 * PX, 18 * PX, 24 * PX];
    const tabs1 = [2.5 * PX, 7 * PX], tabs2 = [9 * PX, 14 * PX, 16.5 * PX, 19.5 * PX, 22.5 * PX, XA];
    {
      const web = 1.7, ch = 2.4, kn = 2.9;
      const xs1 = range(-12 * PX, 12 * PX, PX), xs2 = range(13 * PX, 25 * PX, PX);
      const knob = d => [rect(XS - .5, 127.5 - 1.7, XS + 3.6, 127.5 + 1.7), circle(XS + 4.4, 127.5, kn + d, 28)];
      const tab = x => rect(x - 3, UP1 - 1, x + 3, UP1 + t);
      const fin = s => fillet(union(s), .5).filter(p => Math.abs(C.Clipper.Area(toC([p])[0])) / K / K > 2.5);
      const top = x => rect(x - tw / 2, 130.5, x + tw / 2, UP1 + 1);
      const seat = x => [rect(x - 2.3, UP0 - 1, x + 2.3, UP0 + 2.8), [[x - 2.9, UP0 - .01], [x + 2.9, UP0 - .01], [x + 2.3, UP0 + 1], [x - 2.3, UP0 + 1]]];
      let s = lattice(xs1, flat(UP0), flat(UP1), ch, web);
      both(q => { s.push(rect(q * 11.6 * PX, UP0, q * XS, UP1), rect(q * 73 - 5, UP0, q * 73 + 5, UP1), rect(q * XB[2] - 5, UP0, q * XB[2] + 5, UP1)); return []; });
      s.push(rect(-5, UP0, 5, UP1)); s = join(fin(s), [...both(q => [...tabs1, tabs2[0]].map(x => tab(q * x))), ...knob(0), ...mir(knob(0))]); s = diff(s, [top(0), ...both(q => [top(q * 73), top(q * XB[2])])]);
      for (const r of [-1, 1]) add('U1', 'Deck truss, middle', 'XY', r * ZU, r, s, [], { group: 'deck', step: 12, order: 0, path: [[0, 70, 0], [0, 0, 0]] });
      let b = lattice([...xs2, XE - .9], flat(UP0), flat(UP1), ch, web);
      b.push(rect(XS, UP0, 13.35 * PX, UP1), rect(XE - 10, UP0, XE, UP1), ...[XT, XO, XB[3], XB[4]].map(x => rect(x - 5, UP0, x + 5, UP1)));
      b = join(fin(b), tabs2.slice(1).map(tab));
      b = diff(b, [...union(knob(g / 2)), ...seat(XT), ...seat(XO), top(XB[3]), top(XB[4])]);
      for (const q of [-1, 1]) for (const r of [-1, 1]) add('U2', 'Deck truss, approach', 'XY', r * ZU, r, q < 0 ? mir(b) : b, [], { group: 'deck', step: 12, order: 1, path: [[0, 0, r * 60], [0, 0, 0]] });
      const cb = diff([rect(-14.5, 127, 14.5, UP1)], both(r => [rect(r * ZU - tw / 2, 126, r * ZU + tw / 2, 130.55)]));
      XB.forEach(x => (x ? [-1, 1] : [1]).forEach(q => add('U3', 'Deck crossbeam', 'YZ', q * x, 1, cb, [], { group: 'deck', step: 12, order: 2 + (q * x + 300) / 1000, path: [[0, 50, 0], [0, 0, 0]] })));
    }
    /* ========== D deck, rails, masts, tram ========== */
    const yD = UP1 + t, ZF = 18, ZM = -13.6;
    const rp1 = [12, 52, 92], rp2 = [104, 150, 196, 242, 302], mast1 = [38, 78], mast2 = [125, 178, 220, 263];
    const tramX = [39, 55], ZT = 4.2;
    {
      const tr = x => both(r => [slot(x, r * ZU, 6, t)]), rl = x => both(r => [slot(x, r * ZF, 5, t)]), ms = x => [slot(x, ZM, t, 2.6)];
      const track = (a, b) => [...both(r => [[[a, r * ZT - 1.5], [b, r * ZT - 1.5]], [[a, r * ZT + 1.5], [b, r * ZT + 1.5]]]), ...both(r => [[[a, r * 14.9], [b, r * 14.9]]])];
      const d1 = diff([rect(-XD, -22, XD, 22)], [...both(q => [...tabs1.flatMap(x => tr(q * x)), ...rp1.flatMap(x => rl(q * x)), ...mast1.flatMap(x => ms(q * x))]), ...tramX.map(x => box(x, ZT, 5 + g, 2 * t + g))]);
      add('D1', 'Upper deck, middle', 'XZ', UP1 + h, 1, d1, track(-XD, XD), { group: 'top', step: 14, order: 0 });
      const d2 = diff([rect(XD, -22, XE, 22)], [...tabs2.flatMap(tr), ...rp2.flatMap(rl), ...mast2.flatMap(ms)]);
      for (const q of [-1, 1]) add('D2', 'Upper deck, approach', 'XZ', UP1 + h, 1, q < 0 ? mir(d2) : d2, track(q > 0 ? XD : -XE, q > 0 ? XE : -XD), { mark: q < 0 ? 'L' : 'R', group: 'top', step: 14, order: 1 });
      const rail = (a, b, tb) => {
        const n = Math.round((b - a) / 4.4), s = [rect(a, yD, b, yD + 1.9), rect(a, yD + 5.2, b, yD + 6.9)];
        for (let i = 0; i <= n; i++) { const x = a + .8 + (b - a - 1.6) * i / n; s.push(rect(x - .8, yD, x + .8, yD + 6.9)); }
        return join(fillet(union(s), .3), tb.map(x => rect(x - 2.5, UP1, x + 2.5, yD + 1)));
      };
      const r1 = rail(-XD + .2, XD - .2, both(q => rp1.map(x => q * x))), r2 = rail(XD + .2, XE, rp2);
      for (const r of [-1, 1]) {
        add('R1', 'Railing, middle', 'XY', r * ZF, r, r1, [], { group: 'top', step: 15, order: 0, path: [[0, 45, 0], [0, 0, 0]] });
        for (const q of [-1, 1]) add('R2', 'Railing, approach', 'XY', r * ZF, r, q < 0 ? mir(r2) : r2, [], { group: 'top', step: 15, order: 1, path: [[0, 45, 0], [0, 0, 0]] });
      }
      const m = join(fillet(union([rect(ZM - 1.3, yD, ZM + 1.1, yD + 24), [[ZM - 1.3, yD], [ZM + 3.6, yD], [ZM + 1, yD + 5]], rect(ZM - 1.3, yD + 21.4, 6, yD + 23.4), bar([ZM, yD + 14], [ZM + 7.5, yD + 22], 1.7), rect(ZT - 1, yD + 18.4, ZT + 1, yD + 22), rect(-ZT - 1, yD + 18.4, -ZT + 1, yD + 22)]), .5), [rect(ZM - 1.3, UP1, ZM + 1.3, yD + 1)]);
      both(q => { mast1.concat(mast2).forEach(x => add('M1', 'Catenary mast', 'YZ', q * x, 1, m, [], { group: 'top', step: 15, order: 2 + (q * x + 300) / 1000, path: [[0, 40, 0], [0, 0, 0]] })); return []; });
      /* tram: two layers share the same deck slots */
      const a = 12, b = 82, y0 = yD, y1 = yD + 9;
      const tb = union([[[a + 2.5, y0 + .8], [b - 2.5, y0 + .8], [b, y0 + 2.4], [b - .4, y0 + 5], [b - 3.6, y1 - .6], [b - 5, y1], [a + 5, y1], [a + 3.6, y1 - .6], [a + .4, y0 + 5], [a, y0 + 2.4]], ...tramX.map(x => rect(x - 2.5, UP1, x + 2.5, y0 + 1.5)), rect(45, y1 - .5, 49, y1 + 1.6)]);
      const wn = [[a + 4.4, a + 7]].concat([0, 1, 2, 3].map(i => [20.6 + i * 6, 25 + i * 6]), [0, 1, 2, 3].map(i => [49.6 + i * 6, 54 + i * 6]), [[b - 7, b - 4.4]]).map(([p, r]) => rect(p, y0 + 4.2, r, y0 + 7.2));
      const te = [[[46, y0 + 1.4], [46, y1 - .6]], [[48, y0 + 1.4], [48, y1 - .6]], [[a + 1, y0 + 3], [b - 1, y0 + 3]]];
      for (const r of [-1, 1]) add('V1', 'Metro tram, half', 'XY', ZT + r * h, r, diff(tb, wn), te, { group: 'top', step: 15, order: 1.5, path: [[0, 35, 0], [0, 0, 0]] });
    }
    /* ========== boats, plaque, base ========== */
    const boats = [[-84, 31], [88, 30]], bt = [[-9, 6], [9, 6]];
    boats.forEach(([bx, bz], i) => {
      const hull = (l, w, f) => { const p = []; for (let k = 0; k <= 40; k++) { const s = -1 + k / 20; p.push([bx + s * l, bz - w * (1 - Math.abs(s) ** f)]); } for (let k = 39; k > 0; k--) { const s = -1 + k / 20; p.push([bx + s * l, bz + w * (1 - Math.abs(s) ** f)]); } return p; };
      const sl = bt.map(([x, w]) => slot(bx + x, bz, w, t));
      const gr = 'boat' + i, pa = y => ({ group: gr, step: 16, order: 0 + y, path: [[0, 45 + y * 4, 0], [0, 0, 0]] });
      add('K1', 'Boat hull, lower', 'XZ', h, 1, diff([hull(23, 5.6, 2.4)], sl), [], pa(0));
      add('K2', 'Boat hull, upper', 'XZ', t + h, 1, diff([hull(26, 7, 2.6)], [...sl, rect(bx - 4, bz - 4, bx + 4, bz - 1.2), rect(bx - 4, bz + 1.2, bx + 4, bz + 4)]), [[[bx - 20, bz - 2.8], [bx - 13.5, bz - 3.8]], [[bx - 20, bz + 2.8], [bx - 13.5, bz + 3.8]], [[bx + 13.5, bz - 3.8], [bx + 20, bz - 2.8]], [[bx + 13.5, bz + 3.8], [bx + 20, bz + 2.8]]], pa(1));
      const y = 2 * t, P = (a, b) => [bx + a, y + b];
      const sail = []; for (let k = 0; k <= 10; k++) { const u = k / 10; sail.push(P(13 - 24 * u, 36 - 3 * u + 1.2 * Math.sin(Math.PI * u))); } for (let k = 1; k <= 10; k++) { const u = k / 10; sail.push(P(-11 + u - 2.4 * Math.sin(Math.PI * u), 33 - 22 * u)); } for (let k = 1; k <= 10; k++) { const u = k / 10; sail.push(P(-10 + 24 * u, 11 + u - 1.6 * Math.sin(Math.PI * u))); } for (let k = 1; k < 10; k++) { const u = k / 10; sail.push(P(14 - u + 2.4 * Math.sin(Math.PI * u), 12 + 24 * u)); }
      const k3 = fillet(union([[P(-27, 12), P(-23, 5), P(-17, 1.2), P(-13, 0), P(15, 0), P(20, 1.4), P(25, 6), P(28, 12), P(25.5, 11.4), P(21, 6), P(16, 3.4), P(-14, 3.4), P(-20, 5.6), P(-24.6, 12.4)], bar(P(1, 1), P(1, 42), 2.5), sail, bar(P(-24, 11), P(-37, 3), 1.9), [P(-35, 3), P(-38, 1), P(-42.5, -1.4), P(-41, .6), P(-36, 5)], [P(1, 39), P(9, 41.4), P(1, 43.4)]]), .5);
      const k3s = join(k3, [...bt.map(([x, w]) => rect(bx + x - w / 2, -t, bx + x + w / 2, y + 1))]);
      const se = [[P(-11.4, 28), P(14.6, 30.4)], [P(-12, 22.6), P(15.4, 24.2)], [P(-11, 16.6), P(14.8, 18)]];
      add('K3', 'Keel, mast and sail', 'XY', bz, 1, k3s, se, pa(2));
    });
    {
      const s = union([rect(-46, 0, 46, 14), [[-40, 13], [40, 13], [36, 17.5], [-36, 17.5]], rect(-34, -t, -24, 1), rect(24, -t, 34, 1)]);
      const e = [...text('PONTE LUÍS I', 0, 10.6, 5.2), ...text('PORTO 1886', 0, 3.9, 3.4), [[-44.4, 1.4], [-44.4, 12.6]], [[44.4, 1.4], [44.4, 12.6]], [[-42, 3.9], [-18, 3.9]], [[18, 3.9], [42, 3.9]]];
      add('N1', 'Name plate', 'XY', 39.5, 1, s, e, { group: 'base', step: 16, order: 5, path: [[0, 40, 0], [0, 0, 0]], label: false });
    }
    {
      const BZ = 45, J = 163, kn = [-36, 36];
      const knob = d => kn.flatMap(z => [rect(J - .5, z - 3.4 - d, J + 5, z + 3.4 + d), circle(J + 8, z, 6 + d, 48)]);
      const pierT = [174 + h, 190 - h].flatMap(x => both(r => [slot(x, r * 17, t, 10)]));
      const shoreT = [[204, 10], [280, 12], [313, 6]].flatMap(([x, w]) => both(r => [slot(x, r * ZS, w, t)])).concat([slot(XO, 0, t, 14), slot(XA, 0, t, 14)]);
      let mid1 = union([rect(-J, -BZ, J, BZ), ...knob(0), ...mir(knob(0))]);
      mid1 = diff(mid1, [...boats.flatMap(([x, z]) => bt.map(([d, w]) => slot(x + d, z, w, t))), slot(-29, 39.5, 10, t), slot(29, 39.5, 10, t)]);
      const waves = []; for (let i = 0, z = -41; z <= 42; z += 5.2, i++) for (let x = -158 + (i % 3) * 17; x < 150; x += 52) { const l = []; for (let k = 0; k <= 22; k++) l.push([x + k * 1.35, z + .95 * Math.sin(k * .86)]); waves.push(l); }
      const keep = [[-112, 22, -52, 40], [58, 21, 122, 39], [-50, 34, 50, 46]];
      add('B1', 'River base', 'XZ', -h, 1, mid1, waves.filter(l => !keep.some(b => l.some(p => p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]))), { group: 'base', step: 1, order: 0, path: [[0, 50, 0], [0, 0, 0]] });
      const end = (() => { const R = 9, p = [[J, -BZ]]; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / 8; p.push([325 - R + R * Math.cos(a), -BZ + R + R * Math.sin(a)]); } for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 * i / 8; p.push([325 - R + R * Math.cos(a), BZ - R + R * Math.sin(a)]); } p.push([J, BZ]); return p; })();
      const b2 = diff([end], [...union(knob(g / 2)), ...pierT, ...shoreT]);
      const pav = [...range(-42, 43, 6).map(z => [[197, z], [322, z]]), ...range(-42, 36, 6).flatMap((z, i) => range(197 + (i % 2 ? 6 : 12), 321, 12).map(x => [[x, z], [x, z + 6]])), [[194.8, -45], [194.8, 45]]].filter(l => !l.every(p => Math.abs(p[1]) < 23 && p[0] > 196));
      for (const q of [-1, 1]) add('B2', 'Shore base', 'XZ', -h, 1, q < 0 ? mir(b2) : b2, q < 0 ? mirL(pav) : pav, { mark: q < 0 ? 'L' : 'R', group: 'base', step: 1, order: 1, path: [[0, 50, 0], [0, 0, 0]] });
    }
    parts.sort((a, b) => a.step - b.step || a.order - b.order);
    return { t, fit: g, parts, steps: STEPS, groups: GROUPS };
  }

  /* groups are sub-assemblies. off[k] = [step, offset]: where the group sits from that step on */
  const GROUPS = {
    base: [[0, [0, 0, 0]]],
    arch: [[0, [0, 75, 0]], [10, [0, 0, 0]]],
    pierL: [[0, [-75, 75, 0]], [7, [0, 75, 0]], [10, [0, 0, 0]]],
    pierR: [[0, [75, 75, 0]], [7, [0, 75, 0]], [10, [0, 0, 0]]],
    shoreL: [[0, [0, 60, 0]], [9, [0, 0, 0]]],
    shoreR: [[0, [0, 60, 0]], [9, [0, 0, 0]]],
    towL: [[0, [0, 45, 0]], [11, [0, 0, 0]]], towR: [[0, [0, 45, 0]], [11, [0, 0, 0]]],
    touL: [[0, [0, 45, 0]], [11, [0, 0, 0]]], touR: [[0, [0, 45, 0]], [11, [0, 0, 0]]],
    deck: [[0, [0, 60, 0]], [13, [0, 0, 0]]],
    top: [[0, [0, 0, 0]]], boat0: [[0, [0, 0, 0]]], boat1: [[0, [0, 0, 0]]]
  };
  const STEPS = [
    null,
    { t: 'Join the base', d: 'Lay river tile B1 with the two name plate slots towards you. Press B2L onto the left end and B2R onto the right. Glue the round keys.' },
    { t: 'Start the arch', d: 'Lay one rib A1 flat, top of the arch away from you. Stand the frames H1 and H2, the braces A2 and the crown brace A3 in its slots.' },
    { t: 'Close the arch', d: 'Press the second rib A1 over all thirteen pairs of tabs. Start at the crown, then work out to both ends.' },
    { t: 'Thread the road trusses', d: 'Leave the arch lying. Slide both L1 trusses through the hanger loops, then pull their notches onto the hanger feet.' },
    { t: 'Slide in the road', d: 'Feed the road deck L2 through the same loops, above the trusses, and press it onto their tabs.' },
    { t: 'Build the stone piers', d: 'For each pier, lay P1 flat with its bricks down. Stand two sides P3 in it, bricks out, close with P2, then press the cap P4 on top.' },
    { t: 'Lock the arch to the piers', d: 'Stand the arch up and hold it. Slide a pier over each end of the road until the rib tabs enter portal P1.' },
    { t: 'Build the two shores', d: 'Lay back wall S1B flat, engraving down. Stand the abutment S4, the outer pier S3 and the quay road S5L in it. Close with front wall S1F. Porto is on the left. Build Gaia, on the right, the same way with S2B, S5R and S2F.' },
    { t: 'Seat the shores', d: 'Lower both shores into the base, then press a platform S6 on each step. Do this before the arch: the pier caps would block the quay road.' },
    { t: 'Set the arch on the base', d: 'Hold both piers and lower the whole arch. The eight pier tabs drop into the two shore tiles.' },
    { t: 'Raise the four towers', d: 'Press two leaning sides onto each core. Tall towers T1 and T2 go on the piers, short ones T3 and T4 on the platforms.' },
    { t: 'Join the upper trusses', d: 'Key the approach trusses U2 to the middle trusses U1 and glue the four keys flat on the table. Then drop nine crossbeams U3 into the top notches.' },
    { t: 'Lower the upper deck', d: 'The trusses sit on the tower tops, the hanger frames and the abutments, all at the same time.' },
    { t: 'Lay the deck', d: 'Press D1, D2L on the left and D2R on the right onto the truss tabs. The row of small mast slots goes along the back edge.' },
    { t: 'Rails, tram and masts', d: 'Add railings R1 and R2 and the two tram halves V1. The twelve masts M1 go last, because their arms hang over the tram. A drop of glue holds each mast.' },
    { t: 'Boats and name plate', d: 'Stack hulls K1 and K2, pin each stack with its sail K3, then stand up the name plate N1.' }
  ];
  function bounds(p) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; }
  function inside([x, y], p) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }
  function hits(q, b) { const a = bounds(q), c = bounds(b); return !(a[2] < c[0] || a[0] > c[2] || a[3] < c[1] || a[1] > c[3]); }
  function lineHits(l, b) { const c = bounds(b); for (let i = 1; i < l.length; i++) { const n = Math.ceil(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / .5) || 1; for (let k = 0; k <= n; k++) { const x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / n, y = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / n; if (x > c[0] && x < c[2] && y > c[1] && y < c[3]) return true; } } return false; }
  const area = ps => ps.reduce((s, p) => s + C.Clipper.Area(toC([p])[0]) / K / K, 0);

  /* offset at a step for a group */
  const groupAt = (gr, step) => { let o = GROUPS[gr][0][1]; for (const [s, v] of GROUPS[gr]) if (s <= step) o = v; return o; };

  /* sheet placement: centre the part, rotate by r*90 deg, then shift. Centring keeps the gaps when the ply thickness changes */
  const centre = part => { const b = bounds(part.outer); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  const ROT = [([x, y]) => [x, y], ([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x]];
  const place = (pl, pts, c) => pts.map(p => { const q = ROT[pl.r]([p[0] - c[0], p[1] - c[1]]); return [q[0] + pl.x, q[1] + pl.y]; });
  const SHEET = [400, 300];

  /* laser beam width: grow the part by half a kerf, so holes shrink and outlines grow */
  function cutPaths(part, kerf) {
    if (!kerf) return { outer: part.outer, holes: part.holes };
    const r = clean(offset([part.outer, ...part.holes], kerf / 2, false));
    let bi = 0, ba = 0; r.forEach((p, i) => { const a = Math.abs(C.Clipper.Area(toC([p])[0])); if (a > ba) { ba = a; bi = i; } });
    return { outer: r[bi], holes: r.filter((_, i) => i !== bi) };
  }
  const num = v => (Math.round(v * 1000) / 1000).toString();
  const dPath = (pts, close, H) => 'M' + pts.map(([x, y]) => num(x) + ' ' + num(H - y)).join('L') + (close ? 'Z' : '');
  function sheetData(kit, layout, i, kerf) {
    const out = [];
    kit.parts.forEach((p, k) => { const pl = layout[p.key]; if (!pl || pl.s !== i) return; const c = cutPaths(p, kerf), o = centre(p); out.push({ part: p, k, outer: place(pl, c.outer, o), holes: c.holes.map(q => place(pl, q, o)), eng: p.eng.map(l => place(pl, l, o)), tag: p.tag.map(l => place(pl, l, o)) }); });
    return out;
  }
  function svg(kit, layout, i, o) {
    o = o || {}; const [W, H] = SHEET, d = sheetData(kit, layout, i, o.kerf || 0), n = sheetCount(layout);
    const name = text('PONTE LUÍS I  ' + (i + 1) + '/' + n, 30, 2.6, 2.2);
    const eng = d.map(q => [...q.eng, ...q.tag].map(l => dPath(l, false, H)).join('')).join('') + name.map(l => dPath(l, false, H)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n<g id="ENGRAVE" fill="none" stroke="#0000ff" stroke-width="0.1"><path d="${eng}"/></g>\n<g id="CUT_INSIDE" fill="none" stroke="#ff0000" stroke-width="0.1">${d.map(q => q.holes.length ? `<path id="${q.part.id}_${q.part.n}_in" d="${q.holes.map(l => dPath(l, true, H)).join('')}"/>` : '').join('\n')}</g>\n<g id="CUT_OUTSIDE" fill="none" stroke="#ff0000" stroke-width="0.1">${d.map(q => `<path id="${q.part.id}_${q.part.n}" d="${dPath(q.outer, true, H)}"/>`).join('\n')}</g>\n</svg>\n`;
  }
  function dxf(kit, layout, i, o) {
    o = o || {}; const d = sheetData(kit, layout, i, o.kerf || 0), L = [];
    const w = (...a) => { for (let k = 0; k < a.length; k += 2) L.push(a[k], a[k + 1]); };
    const pl = (layer, pts, close) => { w(0, 'POLYLINE', 8, layer, 66, 1, 70, close ? 1 : 0, 10, 0, 20, 0, 30, 0); for (const [x, y] of pts) w(0, 'VERTEX', 8, layer, 10, num(x), 20, num(y), 30, 0); w(0, 'SEQEND', 8, layer); };
    w(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, 3);
    for (const [n, c] of [['ENGRAVE', 5], ['CUT_INSIDE', 1], ['CUT_OUTSIDE', 1]]) w(0, 'LAYER', 2, n, 70, 0, 62, c, 6, 'CONTINUOUS');
    w(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    for (const q of d) for (const l of [...q.eng, ...q.tag]) pl('ENGRAVE', l, false);
    for (const q of d) for (const l of q.holes) pl('CUT_INSIDE', l, true);
    for (const q of d) pl('CUT_OUTSIDE', q.outer, true);
    w(0, 'ENDSEC', 0, 'EOF');
    return L.join('\n') + '\n';
  }
  const sheetCount = layout => 1 + Math.max(...Object.values(layout).map(p => p.s));
  return { build, STEPS, GROUPS, groupAt, place, centre, SHEET, cutPaths, svg, dxf, sheetData, sheetCount, offset, union, diff, inter, area, bounds, inside, text, textW };
});
