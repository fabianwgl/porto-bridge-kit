/* Page logic: 3D stage, assembly timeline, board drawings, file export. Geometry comes from kit.js */
/* a classic script with dynamic imports: it also loads in a sandboxed frame, where module files would need CORS headers */
(async () => {
const [THREE, { OrbitControls }, { RoomEnvironment }] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'), import('three/addons/environments/RoomEnvironment.js')]);

const $ = id => document.getElementById(id), Kit = window.Kit, L = window.KitLayout, N = Kit.sheetCount(L), Guide = window.KitGuide;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get() { try { return JSON.parse(localStorage.getItem('ponte-kit') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('ponte-kit', JSON.stringify(v)); } catch { /* private mode */ } } };
const S = Object.assign({ t: 3, k: 0.15, fit: 0.05 }, store.get());
let kit, meshes = [], T = null, time = 0, playing = false, speed = 1, apart = 0, apartTo = 0, follow = true, picked = null, dirty = true;

/* ---------- stage ---------- */
const canvas = $('view');
const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!window.__capture });
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = .96;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1.6, 20, 6000);
const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .36;
const sun = new THREE.DirectionalLight(0xffeccf, 2.35); sun.position.set(-420, 760, 520); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -760, right: 760, top: 560, bottom: -420, near: 100, far: 2200 });
const big = Math.min(gl.capabilities.maxTextureSize, innerWidth < 700 ? 2048 : 4096); sun.shadow.mapSize.set(big, big); sun.shadow.bias = -.0004; sun.shadow.normalBias = .35; sun.shadow.radius = 2.2;
const rim = new THREE.DirectionalLight(0xbfdcff, .9); rim.position.set(500, 260, -640); scene.add(sun, rim, new THREE.HemisphereLight(0xfff6e8, 0x9a7a52, .5));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.ShadowMaterial({ color: 0x0a2547, opacity: .42 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.minDistance = 120; ctl.maxDistance = 2600; ctl.maxPolarAngle = Math.PI * .495; canvas.style.touchAction = 'pan-y';
const free = on => { follow = !on; $('stage').classList.toggle('free', on); $('reset').hidden = !on; dirty = true; };
ctl.addEventListener('start', () => free(true)); ctl.addEventListener('change', () => dirty = true);
/* plain scrolling moves the page; pinch or Ctrl + scroll zooms */
canvas.addEventListener('wheel', e => { e.stopImmediatePropagation(); if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); free(true); cam.position.sub(ctl.target).multiplyScalar(Math.exp(e.deltaY * .004)).add(ctl.target); dirty = true; }, { passive: false, capture: true });
$('reset').onclick = () => free(false); canvas.addEventListener('dblclick', () => free(false));

/* ---------- wood ---------- */
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
function woodFace() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#f4dfb8'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 46; i++) { const y = rnd() * 1024, h = 12 + rnd() * 70, a = g.createLinearGradient(0, y - h, 0, y + h), q = rnd() > .5 ? '214,176,116' : '255,240,212'; a.addColorStop(0, `rgba(${q},0)`); a.addColorStop(.5, `rgba(${q},${.1 + rnd() * .16})`); a.addColorStop(1, `rgba(${q},0)`); g.fillStyle = a; for (const d of [-1024, 0, 1024]) g.fillRect(0, y - h + d, 1024, 2 * h); }
  for (let i = 0; i < 760; i++) { const y = rnd() * 1024, x = rnd() * 1024, w = 90 + rnd() * 620, b = rnd() * 5 - 2.5; g.strokeStyle = `rgba(${rnd() > .3 ? '150,104,54' : '255,246,226'},${.05 + rnd() * .13})`; g.lineWidth = .6 + rnd() * 1.3; for (const d of [-1024, 0]) { g.beginPath(); g.moveTo(x + d, y); g.bezierCurveTo(x + d + w * .3, y + b, x + d + w * .7, y - b, x + d + w, y); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function woodEdge() { /* laser-burnt three-ply edge */
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 64);
  [[0, '#4b2a14'], [.1, '#7a4a25'], [.3, '#93602f'], [.34, '#5b3518'], [.5, '#74461f'], [.66, '#5b3518'], [.7, '#8d5a2c'], [.9, '#70421f'], [1, '#432410']].forEach(q => a.addColorStop(...q)); g.fillStyle = a; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '30,14,4' : '190,130,74'},${rnd() * .16})`; g.fillRect(rnd() * 256, 0, 1 + rnd() * 2, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const face = new THREE.MeshStandardMaterial({ map: woodFace(), roughness: .78, envMapIntensity: .9 });
const edge = new THREE.MeshStandardMaterial({ map: woodEdge(), roughness: .9 });
const burn = new THREE.MeshStandardMaterial({ color: 0x6b3d1c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const hot = face.clone(); hot.color.set(0xff6a4a); hot.emissive = new THREE.Color(0x7a1204);

/* the triangulator skips points that lie exactly on one line, which leaves hairline gaps in the STL. A shift under 0.001 mm avoids that */
let jit = 1; const jig = p => { jit = (jit * 16807) % 2147483647; const a = jit / 2147483647 * 6.283; return new THREE.Vector2(p[0] + Math.cos(a) * 8e-4, p[1] + Math.sin(a) * 8e-4); };
function solid(outer, holes, t, uvOf) {
  jit = 4711; const sh = new THREE.Shape(outer.map(jig)); sh.holes = holes.map(h => new THREE.Path(h.map(jig)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, steps: 1 }); g.translate(0, 0, -t / 2);
  const P = g.attributes.position, U = g.attributes.uv, m = g.groups[0].count;
  for (let i = 0; i < P.count; i++) if (i < m) { const q = uvOf(P.getX(i), P.getY(i)); U.setXY(i, q[0] / 210, q[1] / 210); } else U.setXY(i, (P.getX(i) + P.getY(i)) / 42, P.getZ(i) / t + .5);
  return g;
}
/* engraving as thin flat ribbons, so it keeps its width when you zoom in */
function ribbons(lines, w, z) {
  const p = []; for (const l of lines) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], n = Math.hypot(c - a, d - b) || 1, x = -(d - b) / n * w / 2, y = (c - a) / n * w / 2; p.push(a + x, b + y, z, a - x, b - y, z, c - x, d - y, z, a + x, b + y, z, c - x, d - y, z, c + x, d + y, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

/* ---------- build everything for one ply thickness ---------- */
const boardsG = new THREE.Group(); scene.add(boardsG);
const M4 = (u, v, n, o) => new THREE.Matrix4().set(u[0], v[0], n[0], o[0], u[1], v[1], n[1], o[1], u[2], v[2], n[2], o[2], 0, 0, 0, 1);
const boardX = s => (s - (N - 1) / 2) * 416 - 200, boardZ = -120;
function rebuild() {
  for (const m of meshes) { m.geometry.dispose(); m.children.forEach(c => c.geometry.dispose()); scene.remove(m); }
  boardsG.children.forEach(c => c.geometry.dispose()); boardsG.clear();
  kit = Kit.build({ t: S.t, fit: S.fit }); const t = S.t; floor.position.y = -t - .05;
  meshes = kit.parts.map((p, i) => {
    const pl = L[p.key], c = Kit.centre(p), sub = a => a.map(([x, y]) => [x - c[0], y - c[1]]);
    const g = solid(sub(p.outer), p.holes.map(sub), t, (x, y) => { const q = Kit.place(pl, [[x, y]], [0, 0])[0]; return [q[0] + pl.s * 137, q[1] + pl.s * 61]; });
    const m = new THREE.Mesh(g, [face, edge]); m.castShadow = m.receiveShadow = true; m.name = p.id + '_' + p.n;
    const lines = [...p.eng, ...p.tag].map(sub); if (lines.length) { const r = new THREE.Mesh(ribbons(lines, .32, t / 2 + .03), burn); r.receiveShadow = true; m.add(r); }
    const { u, v, n, o } = p.f, at = [0, 1, 2].map(k => o[k] + u[k] * c[0] + v[k] * c[1]);
    const fin = M4(u, v, n, at), q1 = new THREE.Quaternion(), p1 = new THREE.Vector3(), s1 = new THREE.Vector3(); fin.decompose(p1, q1, s1);
    const [a, b] = Kit.place({ r: pl.r, x: 0, y: 0 }, [[1, 0], [0, 1]], [0, 0]);
    const flat = M4([a[0], 0, -a[1]], [b[0], 0, -b[1]], [0, 1, 0], [boardX(pl.s) + pl.x, -t / 2, boardZ - pl.y]), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3(); flat.decompose(p0, q0, s1);
    m.userData = { part: p, i, p0, q0, p1, q1, fin }; scene.add(m); return m;
  });
  for (let s = 0; s < N; s++) {
    const all = Kit.sheetData(kit, L, s, 0).map(d => d.outer), outs = all.filter((o, i) => !all.some((q, j) => j !== i && Kit.inside(o[0], q)));
    const g = solid([[0, 0], [400, 0], [400, 300], [0, 300]], outs.map(o => Kit.offset([o], .12, false)[0]), t, (x, y) => [x + s * 137, y + s * 61]);
    const m = new THREE.Mesh(g, [face, edge]); m.rotation.x = -Math.PI / 2; m.position.set(boardX(s), -t / 2, boardZ); m.receiveShadow = m.castShadow = true; boardsG.add(m);
  }
  plan(); planGuide(); if (picked) pick(picked, true); dirty = true;
}

/* ---------- timeline ---------- */
const MOVE = 1.7, A = .95, ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2, soft = x => x * x * (3 - 2 * x), cl = x => Math.max(0, Math.min(1, x));
const len = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(...p[i].map((v, k) => v - p[i - 1][k])); return s; };
function plan() {
  const t = { start: [0], gm: {} }; let now = 2.2;
  for (let k = 1; k <= 16; k++) {
    t.start[k] = now; const ps = meshes.filter(m => m.userData.part.step === k);
    const gs = Object.keys(Kit.GROUPS).filter(g => Kit.groupAt(g, k) !== Kit.groupAt(g, k - 1)), last = k === 11;
    let at = now + .25; if (gs.length && !last) { gs.forEach(g => (t.gm[g] = t.gm[g] || []).push([at, Kit.groupAt(g, k - 1), Kit.groupAt(g, k)])); at += MOVE + .2; }
    const st = ps.length > 1 ? Math.max(.16, Math.min(.75, 5.2 / ps.length)) : 0; let end = at;
    ps.forEach((m, i) => { const u = m.userData; u.at = at + i * st; u.B = .62 + len(u.part.path) / 330; end = Math.max(end, u.at + A + u.B); });
    if (gs.length && last) { gs.forEach(g => (t.gm[g] = t.gm[g] || []).push([end + .1, Kit.groupAt(g, k - 1), Kit.groupAt(g, k)])); end += MOVE + .1; }
    now = end + .55;
  }
  t.start[17] = now; t.end = now + 3.4; const old = T; T = t; time = old ? time / old.end * t.end : t.end;
  $('ticks').innerHTML = t.start.slice(0, 17).map((s, i) => `<i style="flex:${((t.start[i + 1] ?? t.end) - s).toFixed(2)} 1 0"><b></b></i>`).join('');
}
const gOff = (g, at) => { let o = Kit.GROUPS[g][0][1]; for (const [s, a, b] of T.gm[g] || []) if (at >= s) { const e = ease(cl((at - s) / MOVE)); o = a.map((v, k) => v + (b[k] - v) * e); } return o; };
function along(path, u) { const n = len(path); let d = u * n; for (let i = 1; i < path.length; i++) { const l = Math.hypot(...path[i].map((v, k) => v - path[i - 1][k])); if (d <= l || i === path.length - 1) return path[i - 1].map((v, k) => v + (path[i][k] - v) * (l ? Math.min(1, d / l) : 1)); d -= l; } }
const va = new THREE.Vector3();
function pose(at) {
  for (const m of meshes) {
    const u = m.userData, p = u.part, x = at - u.at;
    if (x <= 0) { m.position.copy(u.p0); m.quaternion.copy(u.q0); }
    else {
      const g = gOff(p.group, at), b = x > A ? along(p.path, soft(cl((x - A) / u.B))) : p.path[0]; va.set(...g.map((v, k) => v + b[k])).add(u.p1);
      if (x < A) { const e = ease(x / A); m.position.lerpVectors(u.p0, va, e); m.position.y += Math.sin(Math.PI * e) * 46; m.quaternion.slerpQuaternions(u.q0, u.q1, e); }
      else { m.position.copy(va); m.quaternion.copy(u.q1); }
    }
    if (apart) { const g = Kit.GROUPS[p.group][0][1], f = p.path[0], k = Math.min(1, 62 / (Math.hypot(...f) || 1)); m.position.x += apart * (g[0] * .5 + f[0] * k + (p.f.o[0] + u.p1.x) * .06); m.position.y += apart * (g[1] * .75 + f[1] * k + (p.group === 'top' ? 62 + (p.step - 14) * 16 : 0)); m.position.z += apart * (g[2] + f[2] * k + (p.id === 'A1' ? Math.sign(u.p1.z) * 34 : p.id === 'L1' ? u.p1.z * 2 : 0)); }
  }
  const out = ease(cl((at - T.start[17]) / 1.8)); boardsG.visible = out < 1; boardsG.position.set(0, 0, -out * 1500);
}
/* camera per step: target, distance, azimuth, elevation (degrees) */
const CAM = [[0, 0, -200, 1760, 0, 56], [-60, 0, -110, 1480, 10, 36], [0, 110, -20, 1040, 34, 15], [0, 110, 0, 980, 24, 12], [-60, 95, 0, 1080, -34, 13], [-40, 95, 0, 1040, -26, 20], [0, 105, 0, 1220, 24, 16], [0, 105, 0, 1160, 12, 10], [0, 85, 0, 1260, -24, 18], [0, 80, 0, 1240, -14, 20], [0, 85, 0, 1180, 18, 12], [0, 90, 0, 1160, 30, 16], [0, 130, 0, 1180, 20, 14], [0, 110, 0, 1140, -14, 9], [0, 88, 0, 1150, -24, 27], [0, 100, 0, 1060, -20, 17], [0, 62, 0, 1010, 9, 17], [0, 70, 0, 1090, 25, 13]];
function camAt(at) {
  let k = 0; while (k < 17 && at >= T.start[k + 1]) k++; const a = CAM[Math.max(0, k - 1)], b = CAM[k], e = k ? soft(cl((at - T.start[k]) / 1.6)) : 1, c = b.map((v, i) => a[i] + (v - a[i]) * e);
  c[4] += (at - T.start[k]) * .9 * (k % 2 ? 1 : -1) * (k === 17 ? 0 : 1); const asp = cam.aspect, d = c[3] * Math.max(1, 1.4 / asp) * (apart ? 1 + apart * .34 : 1), az = c[4] * Math.PI / 180, el = c[5] * Math.PI / 180;
  ctl.target.set(c[0], c[1] + apart * 62 - d * .03, c[2]); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(ctl.target); cam.lookAt(ctl.target);
}
let shown = -1;
function hud() {
  let k = 0; while (k < 17 && time >= T.start[k + 1]) k++;
  [...$('ticks').children].forEach((i, j) => { const a = T.start[j], b = T.start[j + 1] ?? T.end; i.firstChild.style.width = cl((time - a) / (b - a)) * 100 + '%'; });
  $('time').value = Math.round(time / T.end * 1000);
  if (k !== shown) {
    shown = k; const st = Kit.STEPS[k], say = $('say');
    say.firstElementChild.textContent = k === 0 ? 'Three flat boards' : k === 17 ? 'Finished model' : `${k}. ${st.t}`;
    say.lastElementChild.textContent = k === 0 ? 'All 100 parts pop out of these sheets.' : k === 17 ? 'Drag to turn it, pinch or Ctrl + scroll to zoom. Press play to build it from the flat boards.' : st.d;
    $('time').setAttribute('aria-valuetext', say.firstElementChild.textContent);
    document.querySelectorAll('#steps li').forEach((l, i) => l.classList.toggle('now', i + 1 === k));
  }
  $('play').textContent = playing ? 'Pause' : time >= T.end ? 'Play' : 'Resume';
}
const seek = t => { time = Math.max(0, Math.min(T.end, t)); dirty = true; hud(); };
let stopAt = null;
const stepNow = () => { let k = 0; while (k < 17 && time >= T.start[k + 1] - .01) k++; return k; };
function play(on) { playing = on; stopAt = null; if (on) { free(false); setApart(false); if (time >= T.end - .01) time = 0; } dirty = true; hud(); }
function setApart(on) { apartTo = on ? 1 : 0; $('apart').setAttribute('aria-pressed', on); if (on) { playing = false; time = T.end; free(false); hud(); } if (still) apart = apartTo; dirty = true; }
$('play').onclick = () => play(!playing);
/* Next plays one step and stops, also when nothing is playing. Back shows the step before, finished */
const endOf = k => k >= 16 ? T.end : T.start[k + 1] - .03;
$('prev').onclick = () => { const k = stepNow(); playing = false; stopAt = null; free(false); setApart(false); seek(k >= 17 ? endOf(15) : k <= 1 ? 0 : endOf(k - 1)); };
$('next').onclick = () => {
  let k = stepNow(); free(false); setApart(false); if (time >= T.end - .01) k = 0; else if (time < T.start[k] + .02 && k) k--;
  k = Math.min(16, k + 1); time = T.start[k]; stopAt = endOf(k); playing = !still; if (still) { time = stopAt; stopAt = null; } seek(time);
};
$('speed').onclick = e => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; e.target.textContent = speed + '×'; };
$('apart').onclick = () => setApart(!apartTo);
$('time').oninput = e => { playing = false; stopAt = null; free(false); setApart(false); seek(e.target.value / 1000 * T.end); };
addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON/.test(e.target.tagName)) return; const g = tab === 'guide'; if (e.key === ' ') { e.preventDefault(); if (g) gplayOn(!gplay); else play(!playing); } if (e.key === 'ArrowRight') $(g ? 'gnext' : 'next').click(); if (e.key === 'ArrowLeft') $(g ? 'gback' : 'prev').click(); });

function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(window.__capture ? 1 : Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; const o = pad(); if (o) cam.setViewOffset(w, h, o / 2, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); dirty = true; }
const ro = new ResizeObserver(size); ro.observe(canvas);
function draw(dt = 0) { if (tab === 'guide') { poseGuide(); if (follow) guideCam(dt); } else { pose(time); if (follow) camAt(time); } gl.render(scene, cam); }

/* ---------- build guide: one hand move at a time ---------- */
let tab = 'kit', G = null, gi = 0, gx = 0, grun = false, gplay = false, rest = 0, gcam = null;
const HOVER = .75, now = face.clone(); now.color.set(0xffa25c); now.emissive = new THREE.Color(0x3a1200);
const ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xf0432c, transparent: true, opacity: .2, depthTest: false, depthWrite: false })); ghost.renderOrder = 5; ghost.visible = false; scene.add(ghost);
const wire = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf0432c, depthTest: false, transparent: true })); wire.renderOrder = 6; ghost.add(wire);
const progress = { get() { try { return +localStorage.getItem('ponte-guide') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('ponte-guide', v); } catch { /* private mode */ } } };
const AX = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) }, qa = new THREE.Quaternion(), vb = new THREE.Vector3();
function planGuide() {
  G = Guide.build(kit); G.when = {}; G.moves.forEach((m, i) => { if (m.kind === 'part') G.when[m.i] = i + 1; m.dur = m.kind === 'part' ? HOVER + .8 + len(kit.parts[m.i].path) / 260 : .4 + Math.max(1.5, Math.min(3.4, Math.max(...Object.values(m.ways).map(Guide.travel)) / 150)); });
  G.sheets = []; gi = Math.min(gi, G.moves.length); if (tab === 'guide') { guideList(); guideShow(); gcam = null; }
}
const sheet = s => G.sheets[s] || (G.sheets[s] = Kit.sheetData(kit, L, s, 0));
/* put one mesh where its group is, plus a shift along its own path */
function seat(o, u, st, g, off) { qa.setFromAxisAngle(AX[st.a], st.deg * Math.PI / 180); const c = G.piv[g]; o.position.copy(u.p1).sub(vb.set(...c)); if (off) o.position.add(vb.set(...off)); o.position.applyQuaternion(qa).add(vb.set(...st.pos)); o.quaternion.copy(qa).multiply(u.q1); }
function poseGuide() {
  if (!gi) { ghost.visible = false; meshes.forEach(m => { m.visible = true; m.scale.setScalar(1); }); pose(0); return; }
  boardsG.visible = false; const M = G.moves[gi - 1], e = M.kind === 'carry' ? soft(cl((gx - .4) / (M.dur - .4))) : 0;
  for (const m of meshes) {
    const u = m.userData, w = G.when[u.i], g = u.part.group; m.visible = w <= gi; if (!m.visible) continue; m.scale.setScalar(1);
    if (w === gi) { const p = u.part.path; seat(m, u, M.at[g], g, along(p, soft(cl((gx - HOVER) / (M.dur - HOVER))))); m.scale.setScalar(.6 + .4 * ease(cl(gx / .35))); }
    else seat(m, u, M.ways?.[g] ? Guide.between(M.ways[g], e) : M.at[g], g);
  }
  ghost.visible = M.kind === 'part' && gx < M.dur - .02; if (ghost.visible) { const u = meshes[M.i].userData; seat(ghost, u, M.at[M.group], M.group); }
}
/* camera: look at the joint being made, with the sub-assembly around it */
const bx = new THREE.Box3(), by = new THREE.Box3(), bz = new THREE.Box3(), boxAt = (m, st, off, out) => { const u = m.userData, o = new THREE.Object3D(); seat(o, u, st, u.part.group, off); o.updateMatrixWorld(); m.geometry.boundingBox || m.geometry.computeBoundingBox(); return out.union(bz.copy(m.geometry.boundingBox).applyMatrix4(o.matrixWorld)); };
const pad = () => tab === 'guide' && innerWidth > 860 ? $('gp').offsetWidth + 24 : 0;
function aim() {
  if (!gi) return { t: new THREE.Vector3(0, 0, boardZ - 150), r: 400, az: 0, el: 62 };
  const M = G.moves[gi - 1]; bx.makeEmpty(); by.makeEmpty(); const c = new THREE.Vector3(), k = new THREE.Vector3(), z = new THREE.Vector3();
  if (M.kind === 'carry') { for (const m of meshes) { const g = m.userData.part.group, w = M.ways[g]; if (w && G.when[m.userData.i] < gi) { boxAt(m, w[0], null, bx); boxAt(m, w[w.length - 1], null, bx); if (w.length > 3) boxAt(m, w[w.length - 2], null, bx); } } bx.getCenter(c); bx.getSize(z); return { t: c, r: Math.max(150, z.length() * .46), az: c.x < -40 ? -24 : 24, el: 24 }; }
  const me = meshes[M.i], p = me.userData.part, st = M.at[M.group], n = Math.hypot(...p.path[0]) || 1, f = Math.min(1, 95 / n); boxAt(me, st, null, bx); bx.getCenter(c); boxAt(me, st, p.path[0].map(v => v * f), bx); bx.getSize(z); const pr = z.length() / 2;
  for (const m of meshes) if (m.userData.part.group === M.group && G.when[m.userData.i] <= gi) boxAt(m, st, null, by); by.getSize(z); const gr = z.length() / 2; by.getCenter(k);
  const onTop = /top|base|boat/.test(M.group), d = new THREE.Vector3(...p.path[0]).applyAxisAngle(AX[st.a], st.deg * Math.PI / 180).normalize();
  if (!onTop) c.lerp(k, .35); return { t: c, r: Math.max(95, Math.min(360, Math.max(pr * 1.12, onTop ? 130 : Math.min(gr * .8, 150)))), az: c.x < -40 ? -26 : 26, el: st.deg ? 46 : M.group === 'base' || d.z < -.5 ? 40 : M.group === 'top' ? 34 : 24 };
}
function guideCam(dt) {
  const a = aim(), k = gcam && !still && !window.__capture ? 1 - Math.exp(-dt * 3.6) : 1; if (!gcam) gcam = { t: a.t.clone(), r: a.r, az: a.az, el: a.el };
  gcam.t.lerp(a.t, k); for (const q of ['r', 'az', 'el']) gcam[q] += (a[q] - gcam[q]) * k;
  const w = canvas.clientWidth || 1, asp = Math.max(.4, (w - pad()) / (canvas.clientHeight || 1)), d = gcam.r / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, asp) * .98, az = gcam.az * Math.PI / 180, el = gcam.el * Math.PI / 180;
  ctl.target.copy(gcam.t); cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(gcam.t); cam.lookAt(gcam.t);
  if (gcam.t.distanceTo(a.t) > .3 || Math.abs(gcam.r - a.r) > .3 || Math.abs(gcam.az - a.az) > .1) dirty = true;
}
const DIR = v => v[1] > .7 ? 'up' : v[1] < -.7 ? 'down' : v[2] > .7 ? 'towards you' : v[2] < -.7 ? 'away from you' : v[0] > 0 ? 'to the right' : 'to the left';
const bd = (p, z) => 'M' + p.map(q => q[0].toFixed(1) + ' ' + (300 - q[1]).toFixed(1)).join('L') + (z ? 'Z' : '');
function guideShow() {
  const n = G.moves.length, M = G.moves[gi - 1]; ghost.geometry.dispose(); wire.geometry.dispose(); meshes.forEach(m => m.material = [face, edge]);
  $('gpos').textContent = gi ? `Move ${gi} of ${n}` : `${n} moves`; $('gslide').max = n; $('gslide').value = gi; $('gback').disabled = !gi; $('gnext').disabled = gi >= n; $('gagain').disabled = !gi; $('gnext').textContent = gi ? 'Next' : 'Start';
  $('gstep').textContent = M ? `${M.ch + 1} of ${G.chapters.length}: ${G.chapters[M.ch]}` : 'Before you start'; $('gtitle').textContent = M ? M.title : 'Pop out parts as you need them';
  $('gtext').textContent = M ? M.text : 'Leave the rest in the boards, so the numbers stay easy to find. Try every joint dry first and keep wood glue near. Left is Porto, right is Gaia.';
  $('gfig').hidden = M?.kind !== 'part'; $('gface').textContent = '';
  if (M?.kind === 'part') {
    const m = meshes[M.i], p = m.userData.part, s = L[p.key].s, all = sheet(s), me = all.find(d => d.part.key === p.key), b = Kit.bounds(me.outer), q = Math.max(b[2] - b[0], b[3] - b[1]) * .05 + 2, path = d => bd(d.outer, 1) + d.holes.map(h => bd(h, 1)).join('');
    m.material = [now, edge]; ghost.geometry = m.geometry.clone(); wire.geometry = new THREE.EdgesGeometry(m.geometry, 30);
    $('gpart').innerHTML = `<b>${esc(p.mark)}</b> ${esc(p.name)}${M.of > 1 ? `<br><span>Piece ${M.nth} of ${M.of}, all the same</span>` : ''}`;
    $('gdraw').innerHTML = `<svg viewBox="${(b[0] - q).toFixed(1)} ${(300 - b[3] - q).toFixed(1)} ${(b[2] - b[0] + 2 * q).toFixed(1)} ${(b[3] - b[1] + 2 * q).toFixed(1)}" role="img" aria-label="Drawing of part ${esc(p.mark)}"><path class="f" fill-rule="evenodd" d="${path(me)}"/><path class="e" d="${[...me.eng, ...me.tag].map(l => bd(l)).join('')}"/></svg>`;
    if ($('gmap').dataset.s !== s + '/' + S.t) { $('gmap').dataset.s = s + '/' + S.t; $('gmap').innerHTML = `<svg viewBox="0 0 400 300" role="img"><path class="f" d="${all.map(d => bd(d.outer, 1)).join('')}"/><path class="on" d=""/></svg><span></span>`; }
    $('gmap').querySelector('.on').setAttribute('d', path(me)); $('gmap').firstChild.setAttribute('aria-label', `Board ${s + 1} with the part marked`); $('gmap').lastChild.textContent = `Board ${s + 1}`;
    const nn = Guide.rot(M.at[p.group].a, M.at[p.group].deg, p.f.n), marks = p.eng.length || p.tag.length;
    $('gface').textContent = (marks ? `Engraved side ${DIR(nn)}${nn[1] > .7 && p.tag.length && p.f.n[1] > .7 ? ', number the right way up for you' : ''}. ` : '') + (p.tag.length ? '' : 'This part has no number: find it by its shape.');
  }
  document.querySelectorAll('#gl button').forEach(b => { const i = +b.dataset.move; b.classList.toggle('done', i < gi); if (i === gi) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  progress.set(gi); dirty = true;
}
/* every move runs by itself, with or without Play */
function go(i, animate) { gi = Math.max(0, Math.min(G.moves.length, i)); rest = 0; free(false); const d = gi ? G.moves[gi - 1].dur : 0; grun = !!gi && animate && !still; gx = grun ? 0 : d; guideShow(); gbar(); }
function gbar() { $('gplay').textContent = gplay ? 'Pause' : 'Play all'; $('gplay').setAttribute('aria-pressed', gplay); }
function gplayOn(on) { gplay = on; if (on && gi >= G.moves.length) gi = 0; if (on) go(gi + 1, true); gbar(); dirty = true; }
$('gnext').onclick = () => { if (gi < G.moves.length) go(gi + 1, true); }; $('gback').onclick = () => { gplay = false; go(gi - 1, false); }; $('gagain').onclick = () => { gplay = false; go(gi, true); }; $('gplay').onclick = () => gplayOn(!gplay);
$('gslide').oninput = e => { gplay = false; go(+e.target.value, false); };
function guideTick(dt) {
  if (grun) { gx += dt * (gplay ? speed : 1); if (gx >= G.moves[gi - 1].dur) { gx = G.moves[gi - 1].dur; grun = false; rest = 0; } dirty = true; }
  else if (gplay) { rest += dt * speed; if (rest > (still ? 2.5 : .6)) { if (gi < G.moves.length) go(gi + 1, true); else { gplay = false; gbar(); } } }
}
function guideList() { let h = ''; G.moves.forEach((m, i) => { if (!i || m.ch !== G.moves[i - 1].ch) h += `${i ? '</ol></li>' : ''}<li><h3>${m.ch + 1}. ${esc(G.chapters[m.ch])}</h3><ol>`; h += `<li><button data-move="${i + 1}"><i>${i + 1}</i><span>${esc(m.title)}</span></button></li>`; }); $('gl').innerHTML = h + '</ol></li>'; }
$('gl').addEventListener('click', e => { const b = e.target.closest('[data-move]'); if (!b) return; gplay = false; go(+b.dataset.move, true); $('tabs').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); });
function setTab(v, first) {
  tab = v; const g = v === 'guide'; document.body.classList.toggle('guide', g); $('tabKit').setAttribute('aria-selected', !g); $('tabGuide').setAttribute('aria-selected', g); $('tabKit').tabIndex = g ? -1 : 0; $('tabGuide').tabIndex = g ? 0 : -1;
  $('kitPage').hidden = g; $('guidePage').hidden = !g; for (const i of ['head', 'say', 'bar']) $(i).hidden = g; for (const i of ['gp', 'gbar']) $(i).hidden = !g;
  playing = false; stopAt = null; gplay = false; grun = false; apart = apartTo = 0; $('apart').setAttribute('aria-pressed', false); free(false);
  if (g) { if (!$('gl').childElementCount) guideList(); gcam = null; go(gi, false); }
  else { ghost.visible = false; meshes.forEach(m => { m.visible = true; m.scale.setScalar(1); }); if (picked) pick(picked, true); else meshes.forEach(m => m.material = [face, edge]); hud(); }
  size(); if (!first) $('tabs').scrollIntoView(); dirty = true;
}
$('tabKit').onclick = () => setTab('kit'); $('tabGuide').onclick = () => setTab('guide'); document.querySelectorAll('[data-guide]').forEach(b => b.onclick = () => setTab('guide'));
$('tabs').addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); setTab(tab === 'kit' ? 'guide' : 'kit'); $(tab === 'kit' ? 'tabKit' : 'tabGuide').focus(); } });

let lastT = 0, seen = true; const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = true; }); io.observe(canvas);
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; if (!T || !seen || window.__capture) return;
  if (tab === 'guide') guideTick(dt);
  if (playing) { time += dt * speed; const z = stopAt ?? T.end; if (time >= z) { time = z; playing = false; stopAt = null; } hud(); dirty = true; }
  if (apart !== apartTo) { apart += Math.sign(apartTo - apart) * dt * 1.1; if (Math.abs(apart - apartTo) < dt * 1.2) apart = apartTo; dirty = true; }
  if (!follow) ctl.update(); if (dirty) { dirty = false; draw(dt); }
}

/* ---------- boards on the page ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f2 = v => v.toFixed(2), dp = (p, z) => 'M' + p.map(q => f2(q[0]) + ' ' + f2(300 - q[1])).join('L') + (z ? 'Z' : '');
const run = (p, z) => { let s = 0; for (let i = z ? 0 : 1; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length]; s += Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); } return s; };
function drawBoards() {
  $('boards').innerHTML = Array.from({ length: N }, (_, s) => {
    const d = Kit.sheetData(kit, L, s, S.k), cut = d.reduce((a, q) => a + run(q.outer, 1) + q.holes.reduce((b, h) => b + run(h, 1), 0), 0);
    return `<figure><svg viewBox="0 0 400 300" role="img" aria-label="Board ${s + 1} with ${d.length} parts">${d.map(q => `<g class="p" data-k="${esc(q.part.key)}"><title>${esc(q.part.id + ' ' + q.part.name)}</title><path class="f" fill-rule="evenodd" d="${dp(q.outer, 1)}${q.holes.map(h => dp(h, 1)).join('')}"/><path class="e" d="${[...q.eng, ...q.tag].map(l => dp(l)).join('')}"/></g>`).join('')}</svg><figcaption><span><b>Board ${s + 1}</b>, ${d.length} parts, ${(cut / 1000).toFixed(1)} m to cut</span><button data-save="svg${s}">SVG</button><button data-copy="${s}">Copy SVG</button></figcaption></figure>`;
  }).join('');
  if (picked) pick(picked, true);
}
function pick(key, keep) {
  picked = keep || picked !== key ? key : null; const id = picked && picked.split('#')[0];
  for (const m of meshes) m.material = [picked && m.userData.part.id === id ? hot : face, edge];
  document.querySelectorAll('.p').forEach(g => g.classList.toggle('on', !!picked && g.dataset.k.split('#')[0] === id));
  const ps = kit.parts.filter(p => p.id === id); $('pick').textContent = ps.length ? `${id}, ${ps[0].name.toLowerCase()}: ${ps.length} ${ps.length > 1 ? 'pieces' : 'piece'}, used in step ${ps[0].step}. It is red in the 3D model.` : 'Nothing selected.'; dirty = true;
}
$('boards').addEventListener('click', e => { const g = e.target.closest('.p'); if (g) pick(g.dataset.k); });
const ray = new THREE.Raycaster(); let down = [0, 0]; canvas.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
canvas.addEventListener('click', e => { if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const h = ray.intersectObjects(meshes.filter(m => m.visible), false)[0]; if (tab === 'guide') { if (h) { const p = h.object.userData.part; toast(`${p.mark}, ${p.name.toLowerCase()}`); } return; } if (h) { const p = h.object.userData.part; pick(p.key); if (picked) toast(`${p.id}, ${p.name.toLowerCase()}, step ${p.step}`); } else if (picked) pick(picked); });
function drawSteps() {
  $('steps').innerHTML = Kit.STEPS.slice(1).map((s, i) => { const c = {}; kit.parts.filter(p => p.step === i + 1).forEach(p => c[p.id] = (c[p.id] || 0) + 1); const l = Object.entries(c).map(([a, b]) => `${b} × ${a}`).join(', '); return `<li><button data-step="${i + 1}"><i>${i + 1}</i><h3>${esc(s.t)}</h3></button><p>${esc(s.d)}</p><small>${l || 'No new parts'}</small></li>`; }).join('');
}
$('steps').addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (!b) return; free(false); setApart(false); seek(T.start[+b.dataset.step]); playing = !still; hud(); $('stage').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); });

/* ---------- files ---------- */
const enc = new TextEncoder();
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const out = [], dir = []; let off = 0;
  for (const [name, data] of files) {
    const n = enc.encode(name), b = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data), h = new DataView(new ArrayBuffer(30)), c = crc(b);
    const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5821, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, n.length, true); };
    h.setUint32(0, 0x04034b50, true); common(h, 4); out.push(h, n, b); const d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); common(d, 6); d.setUint32(42, off, true); dir.push(d, n); off += 30 + n.length + b.length;
  }
  const sz = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, sz, true); e.setUint32(16, off, true);
  return new Blob([...out, ...dir, e], { type: 'application/zip' });
}
/* binary STL in millimetres, z up, every part its own closed solid */
function stl() {
  const tri = meshes.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0), b = new DataView(new ArrayBuffer(84 + tri * 50)); b.setUint32(80, tri, true); let o = 84; const a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (const m of meshes) { const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { [a, c, d].forEach((v, k) => { v.fromBufferAttribute(P, i + k).applyMatrix4(m.userData.fin); v.set(v.x, -v.z, v.y + S.t); }); n.subVectors(c, a).cross(e.subVectors(d, a)).normalize(); for (const v of [n, a, c, d]) { b.setFloat32(o, v.x, true); b.setFloat32(o + 4, v.y, true); b.setFloat32(o + 8, v.z, true); o += 12; } o += 2; } }
  return b.buffer;
}
async function glb() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'); const g = new THREE.Group(); g.name = 'Ponte_Luis_I_kit'; g.scale.setScalar(.001);
  const eng = burn.clone(); eng.polygonOffset = false;
  for (const m of meshes) { const c = new THREE.Mesh(m.geometry, [face, edge]); c.name = m.name + '_' + m.userData.part.name.replace(/[^a-z]+/gi, '_'); c.applyMatrix4(m.userData.fin); m.children.forEach(r => { const k = new THREE.Mesh(r.geometry, eng); k.name = c.name + '_engraving'; c.add(k); }); g.add(c); }
  const s = new THREE.Scene(); s.add(g); return new GLTFExporter().parseAsync(s, { binary: true });
}
/* small coupon: five slots and one tab, to find the right thickness setting */
function testSvg() {
  const w = 78, ws = [-.2, -.1, 0, .1, .2].map(d => S.t + d), k = S.k / 2, R = (x, y, a, b, g) => `M${f2(x - g)} ${f2(y - g)}h${f2(a + 2 * g)}v${f2(b + 2 * g)}h${f2(-a - 2 * g)}Z`, E = [];
  ws.forEach((v, i) => Kit.text(v.toFixed(2), 10 + i * 14.5, 5, 3).forEach(l => E.push('M' + l.map(q => f2(q[0]) + ' ' + f2(24 - q[1])).join('L'))));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 26}mm" height="30mm" viewBox="-3 -3 ${w + 26} 30">\n<g id="ENGRAVE" fill="none" stroke="#0000ff" stroke-width="0.1"><path d="${E.join('')}"/></g>\n<g id="CUT" fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${ws.map((v, i) => R(10 + i * 14.5 - v / 2, 4 - .085, v, 8.17, -k)).join('')}"/><path d="${R(0, 0, w, 24, k)}"/><path d="M${f2(82 - k)} ${f2(6 - k)}h${f2(4)}v-6h${f2(8 + 2 * k)}v6h4v${f2(18 + 2 * k)}h${f2(-16 - 2 * k)}Z"/></g>\n</svg>\n`;
}
const svgs = () => Array.from({ length: N }, (_, i) => [`boards-svg/board-${i + 1}.svg`, Kit.svg(kit, L, i, { kerf: S.k })]), dxfs = () => Array.from({ length: N }, (_, i) => [`boards-dxf/board-${i + 1}.dxf`, Kit.dxf(kit, L, i, { kerf: S.k })]);
const spanOf = i => { const b = Kit.sheetData(kit, L, i, S.k).map(d => Kit.bounds(d.outer)); return (Math.max(...b.map(q => q[2])) - Math.min(...b.map(q => q[0]))).toFixed(1) + ' x ' + (Math.max(...b.map(q => q[3])) - Math.min(...b.map(q => q[1]))).toFixed(1); };
const guide = () => `PONTE LUÍS I PLYWOOD KIT\nBoards: 3 pieces, 400 x 300 mm, ${S.t.toFixed(2)} mm ply. Kerf in the files: ${S.k.toFixed(2)} mm (lines already shifted by half).\nRed or CUT layers: cut through, inside lines first. Blue or ENGRAVE layer: engrave.\nUnits: millimetres. The board edge is not drawn: in the DXF of board 1 the cut lines span about ${spanOf(0)} mm.\nNo part sits inside the waste of another part, so inside lines can always go first.\nLetters after a part number: L left, R right, F front, B back, seen from the name plate side.\nCut fit-test.svg first.\n\n` + Kit.STEPS.slice(1).map((s, i) => `${i + 1}. ${s.t}\n   ${s.d}`).join('\n') + '\n';
const make = {
  all: async () => ['ponte-luis-i-kit.zip', zip([...svgs(), ...dxfs(), ['fit-test.svg', testSvg()], ['model/ponte-luis-i.glb', await glb()], ['model/ponte-luis-i.stl', stl()], ['READ-ME.txt', guide()]])],
  glb: async () => ['ponte-luis-i-glb.zip', zip([['ponte-luis-i.glb', await glb()]])], stl: () => ['ponte-luis-i.stl', new Blob([stl()])], dxf: () => ['ponte-luis-i-dxf.zip', zip(dxfs())], test: () => ['fit-test.svg', testSvg()]
};
for (let i = 0; i < N; i++) make['svg' + i] = () => [`board-${i + 1}.svg`, svgs()[i][1]];
let dl = null, tt; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3600); };
const ready = window.claude?.use ? window.claude.use('downloads').catch(() => null).then(d => { dl = d; if (!d) document.querySelectorAll('[data-save]').forEach(b => b.hidden = true); document.body.dataset.nosave = d ? '' : '1'; }) : null;
addEventListener('click', async e => {
  const c = e.target.closest('[data-copy]'); if (c) { try { await navigator.clipboard.writeText(svgs()[+c.dataset.copy][1]); toast(`Board ${+c.dataset.copy + 1} copied as SVG text`); } catch { toast('The browser refused the copy'); } return; }
  const b = e.target.closest('[data-save]'); if (!b) return; b.disabled = true;
  try {
    if (ready && !dl) await ready; const [filename, data] = await make[b.dataset.save]();
    if (dl) { await dl.save({ filename, data }); toast(filename + ' saved'); }
    else if (!ready) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); }
  } catch (x) { if (x?.code !== 'declined') toast(x?.code === 'rate_limited' ? 'Another save is still open' : 'Saving does not work in this view. Use Copy SVG.'); }
  b.disabled = false;
});

/* ---------- settings ---------- */
const show = () => { $('t').value = S.t; $('k').value = S.k; $('fit').value = S.fit; $('tO').textContent = (+S.t).toFixed(2) + ' mm'; $('kO').textContent = (+S.k).toFixed(2) + ' mm'; };
let wait; const change = full => { S.t = +$('t').value; S.k = +$('k').value; S.fit = +$('fit').value; show(); store.set(S); clearTimeout(wait); wait = setTimeout(() => { if (full) rebuild(); drawBoards(); if (document.body.dataset.nosave) document.querySelectorAll('[data-save]').forEach(b => b.hidden = true); hud(); }, 160); };
$('t').oninput = $('fit').onchange = () => change(true); $('k').oninput = () => change(false);

function boot(d) {
  if (d?.S) Object.assign(S, d.S); show(); size(); rebuild(); if (d?.f != null) time = d.f * T.end; drawBoards(); drawSteps(); $('load').remove(); hud(); gi = Math.min(G.moves.length, d?.gi ?? progress.get()); if (d?.tab === 'guide') setTab('guide', true); dirty = true;
  window.__kit = { seek: t => { time = t; hud(); draw(); }, end: () => T.end, starts: () => T.start, size, make, draw, apart: a => { apart = apartTo = a; draw(); }, cam: c => { free(!!c); if (c) { ctl.target.set(...c.t); cam.position.set(...c.p); cam.lookAt(ctl.target); } draw(); }, tab: setTab, guide: (i, x) => { go(i, false); if (x != null) gx = x * (G.moves[gi - 1]?.dur || 0); gcam = null; draw(); return G.moves[gi - 1]?.title; }, state: () => ({ tab, gi, gx, grun, gplay, n: G.moves.length, time, playing }) };
  requestAnimationFrame(loop);
}
window.claude?.hot?.snapshot?.(() => ({ S, f: T ? time / T.end : 1, tab, gi }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
})().catch(e => { console.error(e); const l = document.getElementById('load'); if (l) l.textContent = 'The 3D view could not start in this browser. It needs WebGL.'; });
