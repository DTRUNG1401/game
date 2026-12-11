/* Hậu kỳ kiểu HD-2D: làm mờ tilt-shift (rõ ở giữa, mờ phía trên/dưới), bloom, chỉnh màu ấm, vignette. */
import * as THREE from '../lib/three.module.min.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 res;
uniform float focusY, focusW, blurPx, bloomPx, bloomK, bloomThr, flash, time, keep;
uniform vec3 tint;
varying vec2 vUv;
void main(){
  vec3 col = texture2D(tDiffuse, vUv).rgb;
  // --- tilt-shift: càng xa dải nét càng mờ
  float d = abs(vUv.y - focusY);
  float k = smoothstep(focusW, focusW + 0.40, d);
  float rad = blurPx * k;
  vec3 base = col;
  if (rad > 0.3) {
    vec3 acc = col; float ws = 1.0;
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 16.0);
      float th = fi * 2.39996;
      vec2 o = vec2(cos(th), sin(th)) * r * rad / res;
      acc += texture2D(tDiffuse, vUv + o).rgb; ws += 1.0;
    }
    base = acc / ws;
  }
  // --- bloom (lấy phần sáng rồi làm nhòe)
  vec3 bl = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float r = 0.25 + 0.75 * sqrt((fi + 0.5) / 12.0);
    float th = fi * 2.39996 + 0.9;
    vec3 s = texture2D(tDiffuse, vUv + vec2(cos(th), sin(th)) * r * bloomPx / res).rgb;
    bl += max(s - vec3(bloomThr), 0.0);
  }
  base += bl / 12.0 * bloomK;
  // --- chỉnh màu: bão hòa nhẹ, tương phản, ấm
  float l = dot(base, vec3(0.299, 0.587, 0.114));
  base = mix(vec3(l), base, 1.16);
  base = (base - 0.5) * 1.07 + 0.5;
  float lm = max(base.r, max(base.g, base.b));   // nguồn sáng (lửa, đèn) giữ nguyên độ sáng khi trời tối
  base *= mix(tint, vec3(1.05, 1.0, 0.93), smoothstep(0.7, 1.2, lm) * keep);
  // --- vignette
  vec2 q = vUv - 0.5;
  float v = smoothstep(0.95, 0.30, length(q * vec2(1.0, 1.15)));
  base *= mix(0.62, 1.0, v);
  base += flash * vec3(1.0, 0.72, 0.4);
  gl_FragColor = vec4(base, 1.0);
}`;

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: true });
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.u = {
      tDiffuse: { value: this.rt.texture }, res: { value: new THREE.Vector2(1, 1) },
      focusY: { value: 0.45 }, focusW: { value: 0.14 }, blurPx: { value: 6 },
      bloomPx: { value: 9 }, bloomK: { value: 0.8 }, bloomThr: { value: 0.78 }, flash: { value: 0 }, time: { value: 0 },
      tint: { value: new THREE.Vector3(1.05, 1.0, 0.93) }, keep: { value: 0 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(g, this.mat);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
  }
  setSize(w, h, pr) {
    const pw = Math.floor(w * pr), ph = Math.floor(h * pr);
    this.rt.setSize(pw, ph);
    this.u.res.value.set(pw, ph);
    this.u.blurPx.value = ph * 0.0125;
    this.u.bloomPx.value = ph * 0.017;
  }
  render(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
  }
}
