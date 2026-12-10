/* Mô hình 3D các quái (Sói Bóng, Dơi Bóng, Gấu Giáp Đêm, Sói Chúa), dựng từ khối cơ bản cùng kiểu hero3d.js:
   thân tím đen, viền đen kiểu hoạt hình, mắt đỏ phát sáng. Mỗi rig có: root, update(s), setFlash(on), fade(k).
   s = { dt, time, ph (pha bước), move 0..1, state: 'idle'|'walk'|'attack'|'hit'|'dead', u (tiến độ đòn 0..1), hit 0..1, dead 0..1 }.
   Muốn thay bằng file .glb: giữ giao diện này, tạo rig mới trả về cùng các hàm. */
import * as THREE from '../lib/three.module.min.js';
import { glowTex } from './visuals.js';

const lerp = (a, b, t) => a + (b - a) * t;
const ss = (t) => t * t * (3 - 2 * t);
function kf(u, pts) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return lerp(v0, v1, ss((u - u0) / (u1 - u0))); }
  return pts[pts.length - 1][1];
}
const BODY = 0x2b2040, DARK = 0x191226, PURPLE = 0x6a3d9a, STEEL = 0x4b4a6e;

function kit() {
  const mats = [], outline = new THREE.MeshBasicMaterial({ color: 0x0c0814, side: THREE.BackSide });
  const lit = (c) => { const m = new THREE.MeshLambertMaterial({ color: c, emissive: 0x000000 }); mats.push(m); return m; };
  const part = (geo, color, o = {}) => {
    const m = new THREE.Mesh(geo, o.basic ? new THREE.MeshBasicMaterial({ color }) : lit(color));
    if (!o.noOutline) { const ol = new THREE.Mesh(geo, outline); ol.scale.setScalar(o.ol || 1.1); m.add(ol); }
    if (o.s) m.scale.set(...o.s);
    return m;
  };
  const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };
  const grp = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
  // mắt đỏ phát sáng (+ vầng sáng)
  const eye = (parent, x, y, z, r = 0.06) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); e.position.set(x, y, z);
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff2a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); h.scale.setScalar(r * 7); e.add(h); parent.add(e); return e;
  };
  return { mats, outline, part, at, grp, eye };
}
function wrap(root, mats, outline, extra) {
  root.traverse((c) => { c.frustumCulled = false; if (c.isMesh && !c.material.side) c.castShadow = true; });
  return {
    root, mats,
    setFlash(on) { for (const m of mats) m.emissive.setScalar(on ? 1 : 0); },
    fade(k) { const t = k < 1; for (const m of [...mats, outline]) { m.transparent = t; m.opacity = k; } },
    ...extra,
  };
}

// ---------------------------------------------------------------- Sói (và Sói Chúa)
export function makeWolf(boss = false) {
  const { mats, outline, part, at, grp, eye } = kit();
  const root = new THREE.Group(), sc = boss ? 1.9 : 1.1, model = grp(0, 0, 0, root); model.scale.setScalar(sc);
  const bodyG = grp(0, 0.85, 0, model);
  bodyG.add(part(new THREE.SphereGeometry(0.55, 14, 12), BODY, { s: [0.62, 0.58, 1.1] }));
  bodyG.add(at(part(new THREE.SphereGeometry(0.5, 12, 10), BODY, { s: [0.7, 0.7, 0.7] }), 0, 0.06, 0.5));
  for (let i = 0; i < (boss ? 7 : 5); i++) { const sp = part(new THREE.ConeGeometry(0.09, boss ? 0.34 : 0.24, 5), PURPLE); sp.position.set(0, 0.5 - i * 0.015, 0.55 - i * 0.2); sp.rotation.x = -0.3; bodyG.add(sp); }
  if (boss) { const mane = part(new THREE.SphereGeometry(0.46, 12, 10), 0x3a1a5a, { s: [0.75, 0.75, 0.6] }); bodyG.add(at(mane, 0, 0.12, 0.62)); }
  const head = grp(0, 0.2, 0.92, bodyG);
  head.add(part(new THREE.SphereGeometry(0.3, 12, 10), BODY, { s: [0.9, 0.8, 1] }));
  head.add(at(part(new THREE.BoxGeometry(0.22, 0.14, 0.36), DARK), 0, -0.05, 0.3));
  const jaw = grp(0, -0.12, 0.18, head); jaw.add(at(part(new THREE.BoxGeometry(0.2, 0.06, 0.3), DARK), 0, 0, 0.12));
  for (const sx of [-1, 1]) {
    const ear = part(new THREE.ConeGeometry(0.1, 0.3, 5), BODY); ear.position.set(sx * 0.15, 0.3, -0.05); ear.rotation.z = -sx * 0.25; head.add(ear);
    eye(head, sx * 0.13, 0.08, 0.2, boss ? 0.075 : 0.06);
    const fang = part(new THREE.ConeGeometry(0.03, 0.1, 4), 0xeeeeee, { noOutline: true }); fang.position.set(sx * 0.07, -0.1, 0.42); fang.rotation.x = Math.PI; head.add(fang);
  }
  if (boss) for (const sx of [-1, 1]) { const horn = part(new THREE.ConeGeometry(0.07, 0.5, 5), 0xb09ad0); horn.position.set(sx * 0.2, 0.42, -0.08); horn.rotation.z = -sx * 0.5; head.add(horn); }
  const tail = grp(0, 0.12, -0.9, bodyG); tail.add(at(part(new THREE.CapsuleGeometry(0.09, 0.6, 4, 8), BODY), 0, 0, -0.32).rotateX(Math.PI / 2 + 0.3));
  const leg = (x, z) => {
    const hip = grp(x, -0.22, z, bodyG); hip.add(at(part(new THREE.CapsuleGeometry(0.09, 0.2, 4, 8), BODY), 0, -0.17, 0));
    const knee = grp(0, -0.34, 0, hip); knee.add(at(part(new THREE.CapsuleGeometry(0.075, 0.2, 4, 8), DARK), 0, -0.17, 0));
    const paw = grp(0, -0.34, 0, knee); paw.add(at(part(new THREE.BoxGeometry(0.16, 0.08, 0.24), DARK), 0, -0.03, 0.05)); return { hip, knee };
  };
  const L = { fl: leg(0.24, 0.5), fr: leg(-0.24, 0.5), bl: leg(0.24, -0.5), br: leg(-0.24, -0.5) };
  return wrap(root, mats, outline, {
    update(s) {
      const { time, ph } = s, w = s.move, br = Math.sin(time * 2.2);
      let by = 0.85 + Math.abs(Math.sin(ph)) * 0.05 * w + br * 0.012, bx = 0, hx = 0.05 * br, jw = 0, tl = 0.3 + Math.sin(time * 3) * 0.15, tz = 0;
      const sw = Math.sin(ph) * 0.75 * w, kn = Math.max(0, Math.cos(ph)) * 0.8 * w;
      let f = { fl: sw, br: sw, fr: -sw, bl: -sw }, k = { fl: kn, br: kn, fr: Math.max(0, -Math.cos(ph)) * 0.8 * w, bl: Math.max(0, -Math.cos(ph)) * 0.8 * w };
      if (s.state === 'attack') {            // vồ: thụp xuống -> bật người ra trước -> gập lại
        const u = s.u;
        by = kf(u, [[0, 0.85], [0.4, 0.5], [0.55, 0.9], [1, 0.8]]); bx = kf(u, [[0, 0], [0.4, 0.25], [0.55, -0.35], [1, 0]]);
        hx = kf(u, [[0, 0], [0.4, 0.3], [0.55, -0.4], [1, 0]]); jw = kf(u, [[0, 0], [0.45, 0.1], [0.55, 0.8], [0.85, 0.5], [1, 0]]); tl = kf(u, [[0, 0.3], [0.4, 0.9], [1, 0.3]]);
        const fr = kf(u, [[0, 0], [0.4, -0.5], [0.55, 1.1], [1, 0]]), bk = kf(u, [[0, 0], [0.4, 0.5], [0.55, -1.0], [1, 0]]), kk = kf(u, [[0, 0.2], [0.4, 1.3], [0.55, 0.1], [1, 0.3]]);
        f = { fl: fr, fr, bl: bk, br: bk }; k = { fl: kk, fr: kk, bl: kk, br: kk };
      }
      if (s.state === 'hit') { bx = -0.4 * s.hit; hx = -0.4 * s.hit; by -= 0.05 * s.hit; jw = 0.5 * s.hit; }
      if (s.state === 'dead') { by = lerp(by, 0.45, s.dead); bx = -0.5 * s.dead; }
      bodyG.position.y = by; bodyG.rotation.x = bx; head.rotation.x = hx; jaw.rotation.x = jw; tail.rotation.x = -tl;
      for (const n in L) { L[n].hip.rotation.x = -f[n]; L[n].knee.rotation.x = k[n]; }
      model.scale.setScalar(sc * (s.state === 'dead' ? 1 - 0.5 * s.dead : 1));
    },
  });
}

// ---------------------------------------------------------------- Dơi Bóng
export function makeBat() {
  const { mats, outline, part, at, grp, eye } = kit();
  const root = new THREE.Group(), model = grp(0, 1.9, 0, root), body = grp(0, 0, 0, model);
  body.add(part(new THREE.SphereGeometry(0.26, 12, 10), BODY, { s: [0.95, 0.95, 1.15] }));
  const head = grp(0, 0.08, 0.3, body); head.add(part(new THREE.SphereGeometry(0.19, 12, 10), BODY));
  for (const sx of [-1, 1]) {
    const ear = part(new THREE.ConeGeometry(0.07, 0.26, 5), PURPLE); ear.position.set(sx * 0.1, 0.2, 0); ear.rotation.z = -sx * 0.2; head.add(ear);
    eye(head, sx * 0.08, 0.04, 0.15, 0.05);
    const fang = part(new THREE.ConeGeometry(0.025, 0.09, 4), 0xeeeeee, { noOutline: true }); fang.position.set(sx * 0.05, -0.12, 0.14); fang.rotation.x = Math.PI; head.add(fang);
  }
  const wingMat = new THREE.MeshLambertMaterial({ color: 0x3a2352, side: THREE.DoubleSide, emissive: 0x000000 }); mats.push(wingMat);
  // màng cánh: tam giác kéo ra ngoài, có 3 gọng
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.05, 0.2, 0, 0.05, -0.25, 0.7, 0.35, 0.05, 0.7, 0.35, 0.05, 0, 0.05, -0.25, 1.1, 0.0, -0.3, 0.7, 0.35, 0.05, 1.1, 0.0, -0.3, 1.45, 0.25, -0.1], 3)); wg.computeVertexNormals();
  const wing = (sx) => {
    const g = grp(sx * 0.18, 0.05, 0, body), m = new THREE.Mesh(wg, wingMat); m.scale.x = sx; g.add(m);
    const bone = part(new THREE.CylinderGeometry(0.025, 0.02, 1.45, 5), PURPLE, { ol: 1.3 }); bone.position.set(sx * 0.72, 0.2, 0); bone.rotation.z = sx * -1.35; g.add(bone); return g;
  };
  const wl = wing(1), wr = wing(-1);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x2a1040 })); orb.position.set(0, 0.0, 0.62); orb.visible = false;
  const og = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xaa2a6a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); og.scale.setScalar(1.1); orb.add(og); body.add(orb);
  return wrap(root, mats, outline, {
    update(s) {
      const { time } = s, f = s.state === 'attack' ? 9 : 14;
      let flap = Math.sin(time * f) * 0.75, y = 1.9 + Math.sin(time * 2.4) * 0.12, bx = 0.15 * s.move;
      orb.visible = false;
      if (s.state === 'attack') { const u = s.u; flap = Math.sin(time * 9) * 0.45 + 0.35; bx = kf(u, [[0, 0], [0.6, -0.4], [0.7, 0.3], [1, 0]]); orb.visible = u < 0.62; orb.scale.setScalar(kf(u, [[0, 0.2], [0.6, 1.2]])); }
      if (s.state === 'hit') { bx = -0.7 * s.hit; y -= 0.15 * s.hit; }
      if (s.state === 'dead') { flap = 1.2; y = lerp(y, 0.5, s.dead); bx = 1.0 * s.dead; }
      model.position.y = y; body.rotation.x = bx; wl.rotation.z = flap; wr.rotation.z = -flap; head.rotation.x = -bx * 0.5;
      model.scale.setScalar(s.state === 'dead' ? 1 - 0.6 * s.dead : 1);
    },
  });
}

// ---------------------------------------------------------------- Gấu Giáp Đêm
export function makeBear() {
  const { mats, outline, part, at, grp, eye } = kit();
  const root = new THREE.Group(), model = grp(0, 0, 0, root); model.scale.setScalar(1.25);
  const bodyG = grp(0, 1.15, 0, model);
  bodyG.add(part(new THREE.SphereGeometry(0.75, 16, 12), BODY, { s: [1, 0.88, 1.15] }));
  bodyG.add(at(part(new THREE.SphereGeometry(0.5, 12, 10), BODY, { s: [1.1, 0.8, 0.8] }), 0, 0.3, 0.55));  // bướu vai
  for (let i = 0; i < 3; i++) { const pl = part(new THREE.BoxGeometry(1.0 - i * 0.12, 0.12, 0.42), STEEL); pl.position.set(0, 0.72 - i * 0.04, 0.5 - i * 0.5); pl.rotation.x = -0.15; bodyG.add(pl); const sp = part(new THREE.ConeGeometry(0.1, 0.3, 5), PURPLE); sp.position.set(0, 0.9 - i * 0.04, 0.5 - i * 0.5); bodyG.add(sp); }
  const head = grp(0, 0.35, 0.9, bodyG);
  head.add(part(new THREE.SphereGeometry(0.4, 14, 12), BODY));
  head.add(at(part(new THREE.BoxGeometry(0.3, 0.2, 0.3), DARK), 0, -0.1, 0.35));
  const helm = part(new THREE.BoxGeometry(0.62, 0.14, 0.5), STEEL); helm.position.set(0, 0.3, 0.02); head.add(helm);
  for (const sx of [-1, 1]) { head.add(at(part(new THREE.SphereGeometry(0.13, 8, 8), BODY), sx * 0.3, 0.32, -0.08)); eye(head, sx * 0.17, 0.1, 0.3, 0.07); }
  const arm = (sx) => {
    const sh = grp(sx * 0.7, 0.35, 0.45, bodyG);
    const pad = part(new THREE.BoxGeometry(0.42, 0.18, 0.42), STEEL); pad.position.y = 0.1; sh.add(pad);
    sh.add(at(part(new THREE.CapsuleGeometry(0.2, 0.3, 4, 10), BODY), 0, -0.25, 0));
    const el = grp(0, -0.5, 0, sh); el.add(at(part(new THREE.CapsuleGeometry(0.22, 0.3, 4, 10), DARK), 0, -0.25, 0));
    const fist = part(new THREE.SphereGeometry(0.27, 10, 8), STEEL); fist.position.y = -0.58; el.add(fist);
    for (let i = -1; i <= 1; i++) { const c = part(new THREE.ConeGeometry(0.04, 0.16, 4), 0xdddddd, { noOutline: true }); c.position.set(i * 0.1, -0.78, 0.08); c.rotation.x = Math.PI; el.add(c); }
    return { sh, el };
  };
  const aL = arm(1), aR = arm(-1);
  const leg = (x, z) => { const hip = grp(x, -0.5, z, bodyG); hip.add(at(part(new THREE.CapsuleGeometry(0.2, 0.25, 4, 10), BODY), 0, -0.27, 0)); hip.add(at(part(new THREE.BoxGeometry(0.34, 0.14, 0.44), DARK), 0, -0.55, 0.06)); return hip; };
  const lL = leg(0.38, -0.45), lR = leg(-0.38, -0.45);
  return wrap(root, mats, outline, {
    update(s) {
      const { time, ph } = s, w = s.move, sn = Math.sin(ph);
      let by = 1.15 + Math.abs(sn) * 0.05 * w + Math.sin(time * 1.6) * 0.02, bx = 0.05 * w, bz = sn * 0.07 * w, hx = 0;
      let af = -sn * 0.5 * w + 0.1, el = 0.25, lf = sn * 0.45 * w;
      if (s.state === 'attack') {          // giơ hai tay qua đầu rồi đập xuống
        const u = s.u;
        af = kf(u, [[0, 0.1], [0.65, 3.0], [0.72, 3.0], [0.82, 0.4], [1, 0.1]]); el = kf(u, [[0, 0.25], [0.65, 0.3], [0.82, 0.1], [1, 0.25]]);
        bx = kf(u, [[0, 0], [0.65, -0.3], [0.82, 0.45], [1, 0.05]]); by -= kf(u, [[0, 0], [0.65, -0.1], [0.82, 0.3], [1, 0]]); hx = kf(u, [[0, 0], [0.65, -0.3], [0.82, 0.4], [1, 0]]);
      }
      if (s.state === 'hit') { bx = -0.25 * s.hit; bz = 0.12 * s.hit; hx = -0.3 * s.hit; }
      if (s.state === 'dead') { by = lerp(by, 0.55, s.dead); bx = 0.7 * s.dead; af = lerp(af, 1.2, s.dead); }
      bodyG.position.y = by; bodyG.rotation.set(bx, 0, bz); head.rotation.x = hx;
      aL.sh.rotation.x = -af; aR.sh.rotation.x = -af; aL.el.rotation.x = -el; aR.el.rotation.x = -el; lL.rotation.x = -lf; lR.rotation.x = lf;
      model.scale.setScalar(1.25 * (s.state === 'dead' ? 1 - 0.45 * s.dead : 1));
    },
  });
}

export const RIGS = { wolf: () => makeWolf(false), bat: makeBat, bear: makeBear, wolfKing: () => makeWolf(true) };
