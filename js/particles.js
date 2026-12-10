/* Hạt sáng (vàng) cho góc nhìn từ trên xuống. Kích thước tính theo đơn vị thế giới. */
import * as THREE from '../lib/three.module.min.js';

const VERT = `
attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale;
void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, size * scale / -mv.z); gl_Position = projectionMatrix * mv; }`;
const FRAG = `
precision mediump float; varying vec4 vC;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d) * vC.a; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, a); }`;

export const pointScale = { value: 60 }; // pixel mỗi đơn vị ở khoảng cách 1, cập nhật khi đổi cỡ màn hình

export class Particles {
  constructor(scene, max, { additive = true } = {}) {
    this.max = max; this.n = 0;
    const f = (k) => new Float32Array(max * k);
    this.pos = f(3); this.col = f(4); this.siz = f(1); this.vel = f(3); this.life = f(1); this.maxLife = f(1);
    this.c0 = f(4); this.c1 = f(4); this.s0 = f(1); this.s1 = f(1); this.drag = f(1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const m = new THREE.ShaderMaterial({ uniforms: { scale: pointScale }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false;
    scene.add(this.points);
  }
  // o: x, z, vx, vz, life, s0, s1, c0, c1, drag
  emit(o) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y ?? 0.9; this.pos[i * 3 + 2] = o.z;
    this.vel[i * 3] = o.vx || 0; this.vel[i * 3 + 1] = o.vz || 0; this.vel[i * 3 + 2] = o.vy || 0;
    this.life[i] = this.maxLife[i] = o.life || 1;
    this.s0[i] = o.s0 ?? 0.2; this.s1[i] = o.s1 ?? 0; this.drag[i] = o.drag || 0;
    const a = o.c0 || [1, 0.85, 0.4, 1], b = o.c1 || [1, 0.6, 0.15, 0];
    for (let k = 0; k < 4; k++) { this.c0[i * 4 + k] = a[k]; this.c1[i * 4 + k] = b[k]; }
  }
  update(dt) {
    for (let i = 0; i < this.n;) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(--this.n, i); continue; }
      const t = 1 - this.life[i] / this.maxLife[i], dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 1] *= dr; this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 2] * dt;
      this.siz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    for (const a of ['position', 'color', 'size']) this.geo.attributes[a].needsUpdate = true;
  }
  copy(from, to) {
    if (from === to) return;
    for (let k = 0; k < 3; k++) this.pos[to * 3 + k] = this.pos[from * 3 + k];
    for (let k = 0; k < 3; k++) this.vel[to * 3 + k] = this.vel[from * 3 + k];
    for (let k = 0; k < 4; k++) { this.col[to * 4 + k] = this.col[from * 4 + k]; this.c0[to * 4 + k] = this.c0[from * 4 + k]; this.c1[to * 4 + k] = this.c1[from * 4 + k]; }
    for (const a of ['siz', 'life', 'maxLife', 's0', 's1', 'drag']) this[a][to] = this[a][from];
  }
  // Tiện ích: nổ hạt vàng quanh một điểm
  burst(x, z, n, speed, { life = 0.6, size = 0.22, c0, c1, drag = 2 } = {}) {
    for (let i = 0; i < n; i++) {
      const th = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.7);
      this.emit({ x, z, vx: Math.cos(th) * s, vz: Math.sin(th) * s, life: life * (0.6 + Math.random() * 0.6), s0: size * (0.6 + Math.random() * 0.6), s1: 0, c0, c1, drag });
    }
  }
}
