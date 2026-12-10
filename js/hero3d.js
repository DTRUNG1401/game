/* Mô hình 3D của Trung (dựng từ khối hình, có xương: hông, thân, đầu, 2 tay 2 đoạn, 2 chân 2 đoạn, áo choàng, kiếm).
   Hoạt ảnh chạy bằng mã: chạy, tư thế chiến đấu, 3 kiểu chém, tung chiêu, bay. Thay bằng mô hình/ảnh khác chỉ cần giữ giao diện HeroRig. */
import * as THREE from '../lib/three.module.min.js';
import { glowTex } from './visuals.js';

const lerp = (a, b, t) => a + (b - a) * t;
const ss = (t) => t * t * (3 - 2 * t);
// nội suy mượt qua các mốc [u, giá trị]
function kf(u, pts) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return lerp(v0, v1, ss((u - u0) / (u1 - u0))); }
  return pts[pts.length - 1][1];
}

export class HeroRig {
  constructor() {
    this.mats = []; this.cur = {};
    const lit = (color) => { const m = new THREE.MeshLambertMaterial({ color, emissive: 0x000000 }); this.mats.push(m); return m; };
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1a1220, side: THREE.BackSide });
    // một bộ phận có viền đen (kiểu hoạt hình): viền là bản sao phóng to, vẽ mặt trong
    const part = (geo, color, o = {}) => {
      const m = new THREE.Mesh(geo, o.basic ? new THREE.MeshBasicMaterial({ color }) : lit(color));
      if (!o.noOutline) { const ol = new THREE.Mesh(geo, outlineMat); ol.scale.setScalar(o.ol || 1.12); m.add(ol); }
      return m;
    };
    const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };
    const grp = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
    const SKIN = 0xf0c8a0, TUNIC = 0xf7f3e8, TRIM = 0xe8b84a, DARK = 0x2a2438, BOOT = 0x6a4020, HAIR = 0x241c30, RED = 0xd8473b;

    this.root = new THREE.Group(); this.yaw = grp(0, 0, 0, this.root); this.model = grp(0, 0, 0, this.yaw); this.model.scale.setScalar(1.25);
    this.hips = grp(0, 0.87, 0, this.model);
    this.hips.add(at(part(new THREE.BoxGeometry(0.38, 0.2, 0.26), DARK), 0, 0.02, 0));
    // chân
    const leg = (sx) => {
      const hip = grp(sx * 0.15, -0.02, 0, this.hips);
      hip.add(at(part(new THREE.CapsuleGeometry(0.1, 0.18, 4, 10), DARK), 0, -0.19, 0));
      const knee = grp(0, -0.38, 0, hip);
      knee.add(at(part(new THREE.CapsuleGeometry(0.085, 0.2, 4, 10), TUNIC), 0, -0.19, 0));
      const foot = grp(0, -0.38, 0, knee);
      foot.add(at(part(new THREE.BoxGeometry(0.2, 0.14, 0.32), BOOT), 0, -0.04, 0.05));
      return { hip, knee };
    };
    this.legL = leg(1); this.legR = leg(-1);
    // thân
    this.torso = grp(0, 0.06, 0, this.hips); this.torso.rotation.order = 'YXZ';
    const chest = part(new THREE.CapsuleGeometry(0.2, 0.2, 4, 12), TUNIC); chest.scale.set(1.15, 1, 0.85); this.torso.add(at(chest, 0, 0.27, 0));
    this.torso.add(at(part(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 14), TRIM), 0, 0.02, 0));
    const hem = part(new THREE.CylinderGeometry(0.255, 0.27, 0.06, 16), TRIM); this.torso.add(at(hem, 0, 0.1, 0));   // viền vàng gấu áo
    const scarf = part(new THREE.TorusGeometry(0.19, 0.055, 8, 16), RED); scarf.rotation.x = Math.PI / 2; this.torso.add(at(scarf, 0, 0.56, 0));
    // đèn lồng bên hông (sáng)
    const lampBox = part(new THREE.BoxGeometry(0.1, 0.13, 0.1), 0xffd35a, { basic: true, ol: 1.25 }); this.torso.add(at(lampBox, 0.27, 0.02, 0.06));
    const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd060, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, transparent: true, opacity: 0.8 }));
    lampGlow.scale.setScalar(0.9); lampBox.add(lampGlow);
    // áo choàng
    this.cape = grp(0, 0.56, -0.16, this.torso);
    const capeGeo = new THREE.PlaneGeometry(0.5, 0.72); capeGeo.translate(0, -0.36, 0);
    const capeM = new THREE.Mesh(capeGeo, lit(RED)); capeM.material.side = THREE.DoubleSide; this.cape.add(capeM);
    // đầu
    this.head = grp(0, 0.62, 0, this.torso); this.head.rotation.order = 'YXZ';
    this.head.add(at(part(new THREE.SphereGeometry(0.3, 20, 16), SKIN), 0, 0.3, 0));
    const hair = part(new THREE.SphereGeometry(0.33, 20, 16, 0, 6.283, 0, 1.75), HAIR); this.head.add(at(hair, 0, 0.33, -0.02));
    this.head.add(at(part(new THREE.SphereGeometry(0.11, 10, 8), HAIR), 0, 0.62, -0.24));  // búi tóc
    for (const sx of [-1, 1]) {
      const eye = part(new THREE.SphereGeometry(0.05, 8, 8), 0x1a1220, { noOutline: true }); this.head.add(at(eye, sx * 0.11, 0.28, 0.27));
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); this.head.add(at(sh, sx * 0.11 + 0.015, 0.3, 0.31));
    }
    // tay (hai đoạn)
    const arm = (sx) => {
      const sh = grp(sx * 0.3, 0.5, 0, this.torso);
      sh.add(at(part(new THREE.CapsuleGeometry(0.075, 0.16, 4, 10), TUNIC), 0, -0.17, 0));
      const el = grp(0, -0.31, 0, sh);
      el.add(at(part(new THREE.CapsuleGeometry(0.07, 0.16, 4, 10), TRIM), 0, -0.17, 0));
      const hand = grp(0, -0.34, 0, el); hand.add(part(new THREE.SphereGeometry(0.085, 10, 8), SKIN));
      return { sh, el, hand };
    };
    this.armL = arm(1); this.armR = arm(-1);
    // kiếm trong tay phải: lưỡi hướng ra trước
    this.sword = grp(0, 0, 0, this.armR.hand); this.sword.rotation.x = Math.PI / 2;  // trục kiếm +z -> hướng ra trước khi tay buông
    const rot = grp(0, 0, 0, this.sword);
    rot.add(at(part(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), BOOT), 0, 0, 0).rotateX(Math.PI / 2));
    rot.add(at(part(new THREE.BoxGeometry(0.26, 0.06, 0.07), TRIM), 0, 0, 0.13));
    const blade = part(new THREE.BoxGeometry(0.11, 0.035, 1.05), 0xffe08a, { basic: true, ol: 1.18 }); rot.add(at(blade, 0, 0, 0.68));
    const tip = part(new THREE.ConeGeometry(0.055, 0.2, 4), 0xfff2b0, { basic: true, ol: 1.2 }); tip.rotation.x = Math.PI / 2; rot.add(at(tip, 0, 0, 1.3));
    this.bladeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc040, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, transparent: true, opacity: 0.7 }));
    this.bladeGlow.scale.setScalar(1.6); rot.add(at(this.bladeGlow, 0, 0, 0.75));
    this.root.traverse((c) => { c.frustumCulled = false; if (c.isMesh) c.castShadow = true; });
    this.faceYaw = 0;
  }

  setFlash(on) { for (const m of this.mats) m.emissive.setScalar(on ? 1 : 0); }

  // s: { dt, face{x,z}, ph, run 0..1, combat 0..1, swing {i,u}|null, cast u|null, fly 0..1, hurt 0..1, time }
  update(s) {
    const t = {}, { ph, run, combat, time } = s, sn = Math.sin(ph), cs = Math.cos(ph), br = Math.sin(time * 2.6);
    const idle = 1 - run;
    // ---- Nền: đứng yên / tư thế chiến đấu / chạy
    t.hipsY = Math.abs(sn) * 0.07 * run - 0.04 * combat * idle + Math.abs(Math.sin(time * 9)) * 0.025 * combat * idle;
    t.rootZ = 0;
    t.torsoX = lerp(0.03 * br + 0.12 * combat, 0.26, run); t.torsoY = lerp(-0.25 * combat, sn * 0.2, run); t.torsoZ = 0;
    t.headX = -0.06 - 0.1 * run; t.headY = lerp(0.2 * combat, 0, run);
    t.thL = lerp(0.12 * combat, sn * 0.95, run); t.thR = lerp(-0.22 * combat, -sn * 0.95, run);
    t.shL = lerp(0.15 + 0.3 * combat, Math.max(0, -cs) * 1.1, run); t.shR = lerp(0.15 + 0.35 * combat, Math.max(0, cs) * 1.1, run);
    t.aRf = lerp(0.35 + 0.65 * combat, 0.7 - sn * 0.2, run); t.aRz = -0.28; t.eR = lerp(0.8 + 0.5 * combat, 1.2, run);
    t.aLf = lerp(0.15 + 0.5 * combat, sn * 0.85, run); t.aLz = 0.15; t.eL = lerp(0.3 + 0.9 * combat, 0.7, run);
    t.cape = 0.12 + 0.75 * run + Math.sin(time * 5 + ph) * 0.08 * run + Math.sin(time * 2) * 0.03;
    // ---- Chém: 3 kiểu (ngang phải->trái, ngang trái->phải, bổ từ trên xuống)
    if (s.swing) {
      const { i, u } = s.swing, g = i === 1 ? -1 : 1;
      if (i < 2) {
        t.torsoY = g * 0.95 * kf(u, [[0, 0], [0.3, -1], [0.62, 1], [1, 0.1]]);
        t.torsoX = kf(u, [[0, 0.1], [0.3, -0.1], [0.62, 0.3], [1, 0.1]]);
        t.aRf = kf(u, [[0, 0.9], [0.3, 1.35], [0.62, 1.5], [1, 0.9]]); t.aRz = -kf(u, [[0, 0.3], [0.3, 0.8], [0.62, 0.25], [1, 0.3]]) * g;
        t.eR = kf(u, [[0, 1.2], [0.3, 1.5], [0.62, 0.15], [1, 1]]);
        t.aLf = kf(u, [[0, 0.5], [0.3, 0.2], [0.62, 0.9], [1, 0.5]]); t.eL = 1.1;
        t.thL = kf(u, [[0, 0.1], [0.3, -0.2], [0.62, 0.55], [1, 0.1]]); t.thR = kf(u, [[0, -0.2], [0.3, 0.15], [0.62, -0.5], [1, -0.2]]);
        t.shL = kf(u, [[0, 0.3], [0.62, 0.5], [1, 0.3]]); t.shR = 0.5;
        t.rootZ = kf(u, [[0, 0], [0.3, -0.08], [0.62, 0.22], [1, 0]]);
      } else {
        t.torsoX = kf(u, [[0, 0.1], [0.38, -0.5], [0.58, 0.6], [1, 0.15]]); t.torsoY = 0;
        t.aRf = kf(u, [[0, 0.9], [0.38, 3.0], [0.58, 1.0], [0.8, 0.9], [1, 0.9]]); t.aRz = -0.12;
        t.eR = kf(u, [[0, 1.2], [0.38, 0.5], [0.58, 0.1], [1, 1]]);
        t.aLf = kf(u, [[0, 0.5], [0.38, 2.7], [0.58, 1.0], [1, 0.5]]); t.eL = kf(u, [[0, 1], [0.38, 0.5], [0.58, 0.2], [1, 0.8]]); t.aLz = 0;
        t.thL = kf(u, [[0, 0.1], [0.38, -0.1], [0.58, 0.95], [1, 0.1]]); t.shL = kf(u, [[0, 0.3], [0.58, 0.9], [1, 0.3]]);
        t.thR = kf(u, [[0, -0.2], [0.38, 0.1], [0.58, -0.7], [1, -0.2]]); t.shR = kf(u, [[0, 0.3], [0.58, 0.5], [1, 0.3]]);
        t.rootZ = kf(u, [[0, 0], [0.38, -0.12], [0.58, 0.45], [1, 0.05]]); t.hipsY = -kf(u, [[0, 0], [0.58, 0.14], [1, 0]]);
      }
      t.cape += 0.3 * Math.sin(Math.min(1, u) * Math.PI);
    }
    // ---- Tia sáng: tay trái đẩy thẳng ra trước, kiếm ra sau
    if (s.cast != null) {
      const u = s.cast;
      t.aLf = kf(u, [[0, 0.5], [0.3, 0.3], [0.42, 1.55], [1, 1.55]]); t.eL = kf(u, [[0, 1.2], [0.3, 2.0], [0.42, 0.05], [1, 0.05]]); t.aLz = 0;
      t.aRf = 0.3; t.aRz = -0.7; t.eR = 0.6; t.torsoY = 0.3; t.torsoX = kf(u, [[0, 0.1], [0.3, -0.1], [0.5, 0.2], [1, 0.15]]);
      t.thL = 0.5; t.thR = -0.45; t.shL = 0.5; t.shR = 0.4; t.rootZ = kf(u, [[0, 0], [0.4, -0.08], [0.5, 0.1], [1, 0.05]]);
    }
    // ---- Bay (Bừng Sáng): dang tay, chân buông
    if (s.fly > 0) {
      const f = s.fly, fl = Math.sin(time * 4) * 0.05;
      t.aRz = lerp(t.aRz, -1.15, f); t.aLz = lerp(t.aLz, 1.15, f); t.aRf = lerp(t.aRf, 0.15, f); t.aLf = lerp(t.aLf, 0.15, f); t.eR = lerp(t.eR, 0.2, f); t.eL = lerp(t.eL, 0.2, f);
      t.thL = lerp(t.thL, 0.25 + fl, f); t.thR = lerp(t.thR, -0.1 - fl, f); t.shL = lerp(t.shL, 0.7, f); t.shR = lerp(t.shR, 0.5, f);
      t.aRf = lerp(t.aRf, 0.9, f); t.aRz = lerp(t.aRz, -0.3, f); t.eR = lerp(t.eR, 0.3, f); t.swordX = f * 1.5;   // kiếm chỉa thẳng xuống vòng ngắm
      t.torsoX = lerp(t.torsoX, -0.12, f); t.headX = lerp(t.headX, -0.25, f); t.cape = lerp(t.cape, 0.5, f); t.hipsY += Math.sin(time * 3) * 0.04 * f;
    }
    // ---- Chỉa kiếm ra trước (Tia sáng / Phản quang)
    if (s.point > 0) {
      const p = s.point;
      t.aRf = lerp(t.aRf, 0.55, p); t.aRz = lerp(t.aRz, -0.1, p); t.eR = lerp(t.eR, 0.15, p); t.aLf = lerp(t.aLf, -0.3, p); t.aLz = lerp(t.aLz, 0.9, p); t.eL = lerp(t.eL, 0.3, p);
      t.torsoY = lerp(t.torsoY, -0.15, p); t.torsoX = lerp(t.torsoX, 0.12, p); t.thL = lerp(t.thL, 0.35, p); t.thR = lerp(t.thR, -0.5, p); t.shL = lerp(t.shL, 0.4, p); t.shR = lerp(t.shR, 0.6, p);
    }
    // ---- Trúng đòn
    if (s.hurt > 0) { t.torsoX -= 0.5 * s.hurt; t.headX -= 0.3 * s.hurt; t.aRf += 0.4 * s.hurt; }

    // ---- Áp dụng, làm mượt (khi chém thì bám sát mốc hơn)
    const rate = s.swing || s.cast != null || s.point > 0 ? 50 : 18, k = 1 - Math.exp(-s.dt * rate);
    for (const key in t) this.cur[key] = this.cur[key] === undefined || s.dt === 0 ? t[key] : this.cur[key] + (t[key] - this.cur[key]) * k;
    const c = this.cur; this.sword.rotation.x = Math.PI / 2 + (c.swordX || 0);
    this.hips.position.set(0, 0.87 + c.hipsY, c.rootZ);
    this.torso.rotation.set(c.torsoX, c.torsoY, c.torsoZ); this.head.rotation.set(c.headX, c.headY, 0);
    this.legL.hip.rotation.x = -c.thL; this.legR.hip.rotation.x = -c.thR; this.legL.knee.rotation.x = c.shL; this.legR.knee.rotation.x = c.shR;
    this.armR.sh.rotation.set(-c.aRf, 0, c.aRz); this.armR.el.rotation.x = -c.eR;
    this.armL.sh.rotation.set(-c.aLf, 0, c.aLz); this.armL.el.rotation.x = -c.eL;
    this.cape.rotation.x = c.cape;
    // quay mặt về hướng nhìn (mượt)
    const target = Math.atan2(s.face.x, s.face.z); let d = target - this.faceYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.faceYaw += d * (s.dt === 0 ? 1 : 1 - Math.exp(-s.dt * (s.swing || s.cast != null ? 40 : 16)));
    this.yaw.rotation.y = this.faceYaw;
  }
}
