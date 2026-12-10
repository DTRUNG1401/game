/* Hệ thống hạt (lửa, tia lửa, bụi) + đom đóm/bụi phấn quanh môi trường. */
import * as THREE from '../lib/three.module.min.js';

const PVERT = `
attribute float size; attribute vec4 color; varying vec4 vColor; uniform float scale;
void main(){
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.0, size * scale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const PFRAG = `
precision mediump float; varying vec4 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.15, d) * vColor.a;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor.rgb, a);
}`;

export const pointScale = { value: 800 }; // cập nhật khi đổi cỡ màn hình

export class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.siz = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.c0 = new Float32Array(max * 4); this.c1 = new Float32Array(max * 4);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const m = new THREE.ShaderMaterial({
      uniforms: { scale: pointScale }, vertexShader: PVERT, fragmentShader: PFRAG,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  emit(o) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z;
    this.vel[i * 3] = o.vx || 0; this.vel[i * 3 + 1] = o.vy || 0; this.vel[i * 3 + 2] = o.vz || 0;
    this.life[i] = this.maxLife[i] = o.life || 1;
    this.s0[i] = o.s0 ?? 0.3; this.s1[i] = o.s1 ?? 0;
    const a = o.c0 || [1, 1, 1, 1], b = o.c1 || [1, 1, 1, 0];
    for (let k = 0; k < 4; k++) { this.c0[i * 4 + k] = a[k]; this.c1[i * 4 + k] = b[k]; }
    this.grav[i] = o.g || 0; this.drag[i] = o.drag || 0;
  }
  update(dt) {
    for (let i = 0; i < this.n;) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.copy(this.n - 1, i); this.n--; continue; }
      const t = 1 - this.life[i] / this.maxLife[i];
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 2] *= dr; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.siz[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
  copy(from, to) {
    if (from === to) return;
    for (let k = 0; k < 3; k++) { this.pos[to * 3 + k] = this.pos[from * 3 + k]; this.vel[to * 3 + k] = this.vel[from * 3 + k]; }
    for (let k = 0; k < 4; k++) { this.col[to * 4 + k] = this.col[from * 4 + k]; this.c0[to * 4 + k] = this.c0[from * 4 + k]; this.c1[to * 4 + k] = this.c1[from * 4 + k]; }
    for (const a of ['siz', 'life', 'maxLife', 's0', 's1', 'grav', 'drag']) this[a][to] = this[a][from];
  }
}

// Đom đóm + bụi phấn trôi trong không khí (tính trên GPU)
export function makeAmbient(scene, count, area) {
  const base = new Float32Array(count * 3), seed = new Float32Array(count), kind = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    base[i * 3] = area.x0 + Math.random() * (area.x1 - area.x0);
    base[i * 3 + 1] = 0.4 + Math.random() * 3.2;
    base[i * 3 + 2] = area.z0 + Math.random() * (area.z1 - area.z0);
    seed[i] = Math.random(); kind[i] = i % 3 === 0 ? 1 : 0; // 1 = đom đóm sáng, 0 = bụi phấn
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(base, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { scale: pointScale, time: { value: 0 } },
    vertexShader: `
      attribute float seed; attribute float kind; uniform float time, scale; varying float vA; varying float vK;
      void main(){
        vec3 p = position;
        p.x += sin(time * 0.31 + seed * 40.0) * 1.3 + sin(time * 0.9 + seed * 9.0) * 0.2;
        p.y += sin(time * 0.52 + seed * 23.0) * 0.5;
        p.z += cos(time * 0.27 + seed * 31.0) * 1.3;
        vK = kind;
        vA = kind > 0.5 ? 0.35 + 0.65 * pow(0.5 + 0.5 * sin(time * (1.5 + seed * 2.0) + seed * 50.0), 2.0) : 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = max(1.0, (kind > 0.5 ? 0.17 : 0.07) * scale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      precision mediump float; varying float vA; varying float vK;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d) * vA;
        vec3 c = vK > 0.5 ? vec3(1.0, 0.92, 0.45) : vec3(1.0, 0.95, 0.8);
        gl_FragColor = vec4(c, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  scene.add(pts);
  return m;
}
