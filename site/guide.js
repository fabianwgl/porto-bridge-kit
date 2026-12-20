/* Build guide: the kit as single hand moves, in the order you do them on a table.
   Pure data, no drawing. Used by app.js for the guide tab and by tools/guide_check.py for the collision test.
   World axes: x right (Porto is left, Gaia is right), y up, z towards the builder. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.KitGuide = make(); })(typeof self !== 'undefined' ? self : this, function () {
  const rot = (a, deg, p) => { /* quarter-turn friendly rotation about x or z */
    const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), [x, y, z] = p;
    return a === 'x' ? [x, y * c - z * s, y * s + z * c] : [x * c - y * s, x * s + y * c, z];
  };
  const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, e) => a.map((v, i) => v + (b[i] - v) * e);
  const corners = (p, t) => p.outer.flatMap(([a, b]) => [-t / 2, t / 2].map(h => [0, 1, 2].map(i => p.f.o[i] + p.f.u[i] * a + p.f.v[i] * b + p.f.n[i] * h)));
  const box = pts => pts.reduce((b, p) => [b[0].map((v, i) => Math.min(v, p[i])), b[1].map((v, i) => Math.max(v, p[i]))], [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]);
  const mid = p => { const b = box(corners(p, 0)); return b[0].map((v, i) => (v + b[1][i]) / 2); };

  function build(kit) {
    const chapters = []; let ch = -1; const chapter = t => { ch = chapters.push(t) - 1; };
    const t = kit.t, by = {}, P = {}, piv = {}, now = {}, moves = [];
    kit.parts.forEach((p, i) => { (by[p.group] = by[p.group] || []).push(p); P[p.key] = { p, i, c: mid(p) }; });
    for (const g in by) { const b = box(by[g].flatMap(p => corners(p, t))); piv[g] = b[0].map((v, i) => (v + b[1][i]) / 2); now[g] = { a: 'x', deg: 0, pos: piv[g] }; }
    /* stations: where a sub-assembly lies while you work on it */
    const at = (g, o) => ({ a: now[g].a, deg: 0, pos: add(piv[g], o) });
    const flat = (g, a, deg, x, z, ids) => { const y = Math.min(...by[g].filter(p => ids.includes(p.id)).flatMap(p => corners(p, t)).map(q => rot(a, deg, sub(q, piv[g]))[1])); return { a, deg, pos: [x, -t - y, z] }; };
    const snap = () => ({ ...now }), count = {}; kit.parts.forEach(p => count[p.mark] = (count[p.mark] || 0) + 1); const used = {};
    const part = (key, title, text) => { const { p, i } = P[key]; used[p.mark] = (used[p.mark] || 0) + 1; moves.push({ kind: 'part', ch, step: p.step, key, i, id: p.mark, name: p.name, nth: used[p.mark], of: count[p.mark], group: p.group, title, text, at: snap() }); };
    const carry = (step, title, text, ways) => { const from = snap(); for (const g in ways) { const w = ways[g], l = w[w.length - 1]; now[g] = l; ways[g] = [from[g], ...w]; } moves.push({ kind: 'carry', ch, step, title, text, ways, at: snap() }); };
    const side = v => v < 0 ? 'left' : 'right', depth = v => v < 0 ? 'back' : 'front', keys = (id, f = () => true) => kit.parts.filter(p => p.id === id && f(P[p.key].c)).map(p => p.key);
    const nth = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'], W = 178;

    /* 1 base */
    chapter('The base');
    part('B1#1', 'Lay river tile B1 flat on the table', 'Waves up. The two slots for the name plate go near you.');
    for (const s of [-1, 1]) for (const k of keys('B2', c => c[0] * s > 0)) part(k, `Press shore tile ${s < 0 ? 'B2L' : 'B2R'} onto the ${side(s)} end`, 'A drop of glue on both round keys, then press the joint flat.');

    /* 2 to 5 arch, lying on its back */
    chapter('The arch');
    now.arch = flat('arch', 'x', -90, 0, W, ['A1']);
    part('A1#1', 'Lay the first arch rib A1 flat', 'Top of the arch away from you. Thirteen parts will stand in its slots.');
    const cross = [...keys('H2'), ...keys('A2'), ...keys('H1')].map(k => [k, P[k].c[0]]), rank = [...new Set(cross.map(q => Math.round(Math.abs(q[1]))))].sort((a, b) => a - b);
    part('A3#1', 'Stand crown brace A3 in the middle slot', 'Push until its tabs are flush with the underside of the rib.');
    for (const r of rank) for (const s of [-1, 1]) { const q = cross.find(c => Math.round(Math.abs(c[1])) === r && c[1] * s > 0), id = q[0].split('#')[0]; part(q[0], `Stand ${id === 'A2' ? 'cross brace' : id === 'H1' ? 'long frame' : 'frame'} ${id} in the ${nth[rank.indexOf(r) + 1]} slot, ${side(s)}`, id === 'A2' ? 'Count the slots from the crown.' : 'Count the slots from the crown. The open loop for the road points towards you.'); }
    part('A1#2', 'Press the second rib A1 on top', 'Get the crown tabs in first, then work out to both ends. Press a little at a time until every tab is flush.');
    chapter('The lower road');
    part('L1#1', 'Slide the lower road truss L1 in from the left', 'Through all four loops, close to the rib on the table. Then pull it towards you, so its notches drop onto the frames.');
    part('L1#2', 'Slide the upper road truss L1 in from the left', 'Same move, close to the top rib. Then pull it towards you.');
    part('L2#1', 'Slide road deck L2 in from the left', 'Same loops, on the crown side of both trusses. Then pull it towards you onto the truss tabs.');

    /* 6 piers: portal lying down, then upright for the cap */
    chapter('The stone piers');
    for (const s of [-1, 1]) {
      const g = s < 0 ? 'pierL' : 'pierR', L = side(s), on = id => keys(id, c => c[0] * s > 0); now[g] = flat(g, 'z', s * 90, s * 292, W, ['P1']);
      part(on('P1')[0], `Lay pier portal P1 flat, for the ${L} pier`, 'This face will look at the arch.');
      on('P3').sort((a, b) => P[a].c[2] - P[b].c[2]).forEach(k => part(k, `Stand pier side P3 in the ${depth(P[k].c[2])} slots`, 'Push it down until the tabs are flush.'));
      part(on('P2')[0], 'Press pier portal P2 on top', 'Guide both sides into the slots, then press evenly.');
      carry(6, `Stand the ${L} pier up`, 'Feet down, with portal P1 facing the arch.', { [g]: [{ a: 'z', deg: 0, pos: add(piv[g], [s * 110, 40, W]) }, { a: 'z', deg: 0, pos: add(piv[g], [s * 75, 0, W]) }] });
      part(on('P4')[0], `Press cap P4 onto the ${L} pier`, 'The cap holds the four walls square.');
    }
    /* 7 arch upright, piers on */
    chapter('Arch onto its piers');
    carry(7, 'Stand the arch up', 'Lift the crown. Hold the arch: it has no feet until both piers are on.', { arch: [{ a: 'x', deg: -45, pos: add(piv.arch, [0, 30, W]) }, at('arch', [0, 0, W])] });
    for (const s of [-1, 1]) { const g = s < 0 ? 'pierL' : 'pierR'; carry(7, `Slide the ${side(s)} pier onto the arch`, 'The end of the road goes through the portal. Push until the rib tabs sit in portal P1.', { [g]: [at(g, [0, 0, W])] }); }

    /* 8 and 9 shores, lying on the back wall */
    for (const s of [-1, 1]) {
      const g = s < 0 ? 'shoreL' : 'shoreR', L = side(s), w = s < 0 ? 'S1' : 'S2', on = id => keys(id, c => c[0] * s > 0), town = s < 0 ? 'Porto' : 'Gaia'; chapter(`The ${town} shore, ${L}`); now[g] = flat(g, 'x', -90, s * 425, 0, [w]);
      part(w + '#1', `Lay back wall ${w}B flat`, 'It is the back of the ' + L + ' shore, ' + town + '.');
      part(on('S4')[0], 'Stand abutment S4 in the outer slots', 'It is the tallest cross wall, at the far end.');
      part(on('S3')[0], 'Stand outer pier S3 in the middle slots', 'Push until the tabs are flush.');
      part(on('S5')[0], `Stand quay road S5${s < 0 ? 'L' : 'R'} in its slots`, 'It has one wide and one narrow tab, so it fits only one way.');
      part(w + '#2', `Press front wall ${w}F on top`, 'Engage the tall wall first, then the other two.');
      carry(9, `Seat the ${L} shore in the base`, 'Turn it upright, engraving towards you, and lower it straight down into the base slots.', { [g]: [{ a: 'x', deg: 0, pos: add(piv[g], [s * 150, 75, 0]) }, at(g, [0, 60, 0]), at(g, [0, 0, 0])] });
      part(on('S6')[0], `Press platform S6 onto the ${L} shore`, 'It sits on the step. A tower will stand on it.');
    }
    /* 10 arch into the base */
    const down = g => [at(g, [0, 160, W]), at(g, [0, 160, 0]), at(g, [0, 75, 0]), at(g, [0, 0, 0])];
    chapter('Arch into the base');
    carry(10, 'Lower the arch into the base', 'Hold it by both piers and come straight down between the shores. Eight tabs drop into the base.', { arch: down('arch'), pierL: down('pierL'), pierR: down('pierR') });

    /* 11 towers, one at a time */
    chapter('The four towers');
    for (const [g, core, leg, s, tall] of [['towL', 'T2', 'T1', -1, 1], ['touL', 'T4', 'T3', -1, 0], ['towR', 'T2', 'T1', 1, 1], ['touR', 'T4', 'T3', 1, 0]]) {
      const on = id => keys(id, c => c[0] * s > 0), y = box(by[g].flatMap(p => corners(p, t)))[0][1]; now[g] = at(g, [0, -t - y, 150]);
      part(on(core)[0], `Hold ${tall ? 'tall' : 'short'} tower core ${core} upright`, tall ? 'Narrow end up.' : 'Narrow end up. It is shorter than T2.');
      on(leg).sort((a, b) => P[b].c[2] - P[a].c[2]).forEach(k => part(k, `Press leaning side ${leg} onto the ${depth(P[k].c[2])}`, 'It leans in at the same angle as the core.'));
      carry(11, `Set the tower on the ${side(s)} ${tall ? 'pier' : 'shore'}`, tall ? 'It plugs into cap P4.' : 'It plugs into platform S6.', { [g]: [at(g, [0, 75, 150]), at(g, [0, 75, 0]), at(g, [0, 0, 0])] });
    }
    /* 12 and 13 upper deck */
    chapter('The upper deck');
    now.deck = at('deck', [0, -t - box(by.deck.flatMap(p => corners(p, t)))[0][1], 150]);
    for (const k of ['U1#1', 'U1#2']) part(k, `Stand ${depth(P[k].c[2])} middle truss U1 on the table`, k === 'U1#1' ? 'Notches up. Hold it, or lean it on a book.' : 'Parallel to the first one, notches up.');
    for (const s of [-1, 1]) for (const z of [-1, 1]) for (const k of keys('U2', c => c[0] * s > 0 && c[2] * z > 0)) part(k, `Key approach truss U2 to the ${side(s)} end, ${depth(z)}`, 'Push it in sideways and glue the key. Keep the truss straight on the table while it dries.');
    const bx = keys('U3').sort((a, b) => Math.abs(P[a].c[0]) - Math.abs(P[b].c[0]) || P[a].c[0] - P[b].c[0]);
    bx.forEach((k, j) => part(k, j ? `Drop crossbeam U3 into the ${nth[Math.ceil(j / 2)]} notches, ${side(P[k].c[0])}` : 'Drop crossbeam U3 into the middle notches', j ? 'Count from the middle.' : 'It bridges both trusses and holds them apart.'));
    chapter('Deck onto the bridge');
    carry(13, 'Lower the upper deck onto the bridge', 'It lands on the towers, the frames and the abutments at the same time. Check every seat before you press.', { deck: [at('deck', [0, 60, 150]), at('deck', [0, 60, 0]), at('deck', [0, 0, 0])] });

    /* 14 to 16 on the finished bridge */
    part('D1#1', 'Press the middle deck D1 onto the trusses', 'The row of small mast slots goes along the back edge. It locks the crossbeams.');
    for (const s of [-1, 1]) part(keys('D2', c => c[0] * s > 0)[0], `Press approach deck D2${s < 0 ? 'L' : 'R'} onto the ${side(s)} side`, 'Mast slots along the back edge again. Push it against D1 without a gap.');
    chapter('Railings');
    for (const z of [-1, 1]) { part(keys('R1', c => c[2] * z > 0)[0], `Press middle railing R1 into the ${depth(z)} edge`, 'Start at one end and work along.'); for (const s of [-1, 1]) part(keys('R2', c => c[0] * s > 0 && c[2] * z > 0)[0], `Press approach railing R2 into the ${depth(z)} edge, ${side(s)}`, 'Start at one end and work along.'); }
    chapter('Tram and masts');
    part('V1#1', 'Stand the first tram half V1 in the deck', 'It is the back half. Do this before the masts. Glue its feet.'); part('V1#2', 'Stand the second tram half V1 in front of it', 'The two halves touch and make one tram.');
    keys('M1').sort((a, b) => P[a].c[0] - P[b].c[0]).forEach((k, j) => part(k, `Press mast M1 number ${j + 1} from the left into the deck`, 'Foot at the back edge, arm towards you. A drop of glue holds it.'));
    chapter('Boats and name plate');
    for (const [n, s] of [[1, 'left'], [2, 'right']]) { part('K1#' + n, `Lay hull K1 on the river, ${s} boat`, 'Line its slot up with the slot in the base.'); part('K2#' + n, `Lay hull K2 on top, ${s} boat`, 'Same direction. The wider hull goes on top.'); part('K3#' + n, `Pin the ${s} boat with sail K3`, 'Its two tabs go through both hulls into the base. Glue the tabs.'); }
    part('N1#1', 'Stand name plate N1 in the front slot', 'Text towards you, a drop of glue on the tabs. The bridge is finished.');
    return { moves, piv, chapters };
  }
  /* pose of a group between two or more stations, e from 0 to 1 */
  function between(way, e) {
    const d = way.slice(1).map((w, i) => Math.hypot(...sub(w.pos, way[i].pos)) + Math.abs(w.deg - way[i].deg) * .9), n = d.reduce((a, b) => a + b, 0) || 1; let q = e * n;
    for (let i = 0; i < d.length; i++) { if (q <= d[i] || i === d.length - 1) { const k = d[i] ? Math.min(1, q / d[i]) : 1, A = way[i], B = way[i + 1]; return { a: A.deg ? A.a : B.a, deg: A.deg + (B.deg - A.deg) * k, pos: mix(A.pos, B.pos, k) }; } q -= d[i]; }
  }
  const travel = way => way.slice(1).reduce((s, w, i) => s + Math.hypot(...sub(w.pos, way[i].pos)) + Math.abs(w.deg - way[i].deg) * .9, 0);
  /* where a point of the finished model sits while its group is at station s */
  const world = (s, piv, p) => add(rot(s.a, s.deg, sub(p, piv)), s.pos);
  return { build, between, travel, rot, world };
});
