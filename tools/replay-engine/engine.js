// AZ SPORT — 3D tactical replay engine (three.js + Mixamo "Shannon" Ch38)
import * as THREE from 'three';
import { FBXLoader } from './lib/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from './lib/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from './lib/jsm/utils/BufferGeometryUtils.js';

export const W = 1920, H = 1080;
export const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1410);
scene.fog = new THREE.Fog(0x16201b, 60, 175);
export const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 400);
// إضاءة ملء ناعمة من جهة الكاميرا: تمنع الوجوه المعتمة عكس الشمس (تؤثر على القريب فقط)
export const fill = new THREE.PointLight(0xfff0e2, 26, 16, 1.3); fill.position.set(0.5, 1.1, 0.2); camera.add(fill); scene.add(camera);

// ---------- light: Lusail, 13:00 local, high sun ----------
const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x2a4a22, 0.32); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.set(30, 60, -25); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 160 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.target.position.set(44, 0, 0); scene.add(sun, sun.target);

const TL = new THREE.TextureLoader();
const tex = (u, rep) => { const t = TL.load(u); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = 8; return t; };

// ---------- pitch: real grass detail + painted stripes and lines (FIFA 105 x 68) ----------
function pitchTexture() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 2654; const g = c.getContext('2d');
  const sx = c.width / 120, sy = c.height / 78;     // canvas covers x∈[-60,60], z∈[-39,39]
  const X = x => (x + 60) * sx, Z = z => (z + 39) * sy;
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? 'rgb(255,255,255)' : 'rgb(214,214,214)'; g.fillRect(X(-60 + i * 5), 0, 5 * sx + 1, c.height); }
  g.strokeStyle = '#fff'; g.lineWidth = 0.12 * sx; g.lineCap = 'round';
  const L = (a, b, c2, d) => { g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(c2), Z(d)); g.stroke(); };
  const R = (x0, z0, x1, z1) => { L(x0, z0, x1, z0); L(x1, z0, x1, z1); L(x1, z1, x0, z1); L(x0, z1, x0, z0); };
  R(-52.5, -34, 52.5, 34); L(0, -34, 0, 34);
  g.beginPath(); g.ellipse(X(0), Z(0), 9.15 * sx, 9.15 * sy, 0, 0, 7); g.stroke();
  for (const s of [-1, 1]) {
    R(s * 52.5, -20.16, s * (52.5 - 16.5), 20.16); R(s * 52.5, -9.16, s * (52.5 - 5.5), 9.16);
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(s * 41.5), Z(0), 0.15 * sx, 0.15 * sy, 0, 0, 7); g.fill();
    g.beginPath(); const a0 = Math.acos(5.5 / 9.15);
    if (s > 0) g.ellipse(X(41.5), Z(0), 9.15 * sx, 9.15 * sy, 0, Math.PI - a0, Math.PI + a0);
    else g.ellipse(X(-41.5), Z(0), 9.15 * sx, 9.15 * sy, 0, -a0, a0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const grassDetail = tex('assets/grass_tile.jpg', [60, 39]);
const pitchMat = new THREE.MeshStandardMaterial({ map: grassDetail, roughness: 0.92, metalness: 0 });
const lineTex = pitchTexture();
pitchMat.onBeforeCompile = (sh) => {
  sh.uniforms.uPaint = { value: lineTex };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPUv;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPUv = uv;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPaint; varying vec2 vPUv;')
    .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 P = texture2D(uPaint, vPUv);
      float isLine = step(0.985, min(P.r, min(P.g, P.b))) * step(0.5, 1.0 - abs(P.r - 0.84)*6.0);
      diffuseColor.rgb *= mix(0.86, 1.0, P.r);
      float white = smoothstep(0.97, 1.0, P.g) * step(P.r, 1.01);`);
};
const pitch = new THREE.Mesh(new THREE.PlaneGeometry(120, 78), pitchMat);
pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true; scene.add(pitch);
// lines as a separate crisp layer (alpha from painted canvas)
function lineLayer() {
  const c = document.createElement('canvas'); c.width = 8192; c.height = 5308; const g = c.getContext('2d');
  const sx = c.width / 120, sy = c.height / 78, X = x => (x + 60) * sx, Z = z => (z + 39) * sy;
  g.strokeStyle = '#fff'; g.lineWidth = 0.12 * sx;
  const L = (a, b, c2, d) => { g.beginPath(); g.moveTo(X(a), Z(b)); g.lineTo(X(c2), Z(d)); g.stroke(); };
  const R = (x0, z0, x1, z1) => { L(x0, z0, x1, z0); L(x1, z0, x1, z1); L(x1, z1, x0, z1); L(x0, z1, x0, z0); };
  R(-52.5, -34, 52.5, 34); L(0, -34, 0, 34); g.beginPath(); g.ellipse(X(0), Z(0), 9.15 * sx, 9.15 * sy, 0, 0, 7); g.stroke();
  for (const s of [-1, 1]) {
    R(s * 52.5, -20.16, s * 36, 20.16); R(s * 52.5, -9.16, s * 47, 9.16);
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(s * 41.5), Z(0), 0.11 * sx, 0.11 * sy, 0, 0, 7); g.fill();
    const a0 = Math.acos(5.5 / 9.15); g.beginPath();
    if (s > 0) g.ellipse(X(41.5), Z(0), 9.15 * sx, 9.15 * sy, 0, Math.PI - a0, Math.PI + a0); else g.ellipse(X(-41.5), Z(0), 9.15 * sx, 9.15 * sy, 0, -a0, a0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 78), new THREE.MeshStandardMaterial({ map: t, color: 0xd6dbd2, transparent: true, opacity: 0.92, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.receiveShadow = true; scene.add(m);
}
lineLayer();
// mowing stripes come from the painted canvas (multiply)
pitchMat.onBeforeCompile = (sh) => {
  sh.uniforms.uPaint = { value: lineTex };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPUv = uv;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPaint; varying vec2 vPUv;')
    .replace('#include <map_fragment>', `#include <map_fragment>
      // ---- broadcast grass: mow stripes that flip with view angle + multi-scale wear/colour variation ----
      float st = step(0.9, texture2D(uPaint, vPUv).g) * 2.0 - 1.0;            // +1 / -1 band
      vec3 Vd = normalize(cameraPosition - vGW);
      float sheen = st * (0.055 + 0.075 * Vd.z * sign(vGW.z + 0.001));        // grass laid toward / away from camera
      float n1 = gnoise(vGW.xz * 0.18), n2 = gnoise(vGW.xz * 1.3 + 7.0), n3 = gnoise(vGW.xz * 9.0 + 3.0);
      float patchv = (n1 - 0.5) * 0.10 + (n2 - 0.5) * 0.06 + (n3 - 0.5) * 0.05;
      // goal-mouth & centre wear (lighter, yellower)
      float wear = exp(-pow(abs(abs(vGW.x) - 50.5) / 4.5, 2.0) - pow(vGW.z / 6.0, 2.0)) * 0.55 + exp(-dot(vGW.xz, vGW.xz) / 30.0) * 0.25;
      diffuseColor.rgb *= (0.95 + sheen + patchv);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.10, 0.80), wear * (0.5 + n2 * 0.5));
      diffuseColor.rgb *= vec3(0.97, 1.0, 0.95);
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11))), diffuseColor.rgb, 0.93) * 0.92;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 gq = vGW.xz * 42.0; float e = 0.05; float h0 = gnoise(gq);
        vec2 dn = vec2(gnoise(gq + vec2(e, 0.0)) - h0, gnoise(gq + vec2(0.0, e)) - h0) / e;
        float fade = 1.0 - smoothstep(6.0, 22.0, length(cameraPosition - vGW));
        normal = normalize(normal + (viewMatrix * vec4(-dn.x * 0.10 * fade, 0.0, -dn.y * 0.10 * fade, 0.0)).xyz); }
      diffuseColor.rgb *= 0.93 + 0.07 * gnoise(vGW.xz * 42.0);`);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('uniform sampler2D uPaint; varying vec2 vPUv;', `uniform sampler2D uPaint; varying vec2 vPUv; varying vec3 vGW;
    float ghash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float gnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(ghash(i), ghash(i + vec2(1, 0)), f.x), mix(ghash(i + vec2(0, 1)), ghash(i + vec2(1, 1)), f.x), f.y); }`);
};

// ---------- surroundings: dark track + crowd ring ----------
const apron = new THREE.Mesh(new THREE.PlaneGeometry(240, 200), new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1 }));
apron.rotation.x = -Math.PI / 2; apron.position.y = -0.01; apron.receiveShadow = true; scene.add(apron);
export const CROWD_PAL = { a: ['#0f6e40', '#f2f2ee', '#0f6e40', '#1b8a52'], b: ['#75aadb', '#f4f4f4', '#75aadb', '#1d2a44'] };
function crowdCanvas() {   // procedural stand: tiers of fans in both nations' colours (no photos, no brands)
  const c = document.createElement('canvas'); c.width = 4096; c.height = 1024; const g = c.getContext('2d');
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grd = g.createLinearGradient(0, 0, 0, 1024); grd.addColorStop(0, '#0c1110'); grd.addColorStop(1, '#1a211d'); g.fillStyle = grd; g.fillRect(0, 0, 4096, 1024);
  const rows = 46, rh = 1024 / rows, skins = ['#c99a7a', '#a87554', '#7a5136', '#e0b394', '#5e3c28'];
  for (let r = 0; r < rows; r++) {
    const y = r * rh; g.fillStyle = r % 2 ? '#141a17' : '#101512'; g.fillRect(0, y + rh * 0.62, 4096, rh * 0.38);   // seat row
    for (let x = 0; x < 4096; x += 9 + R() * 4) {
      if ((x % 512) < 26) continue;   // aisle stairs
      const side = (x / 4096 + R() * 0.12) < 0.55 ? CROWD_PAL.a : CROWD_PAL.b;
      if (R() < 0.07) continue;      // empty seat
      const sh = side[Math.floor(R() * side.length)], w = 6 + R() * 3, h = rh * (0.45 + R() * 0.15);
      g.fillStyle = sh; g.fillRect(x, y + rh * 0.62 - h * 0.55, w, h * 0.7);          // torso
      g.fillStyle = skins[Math.floor(R() * skins.length)]; g.beginPath(); g.arc(x + w / 2, y + rh * 0.62 - h * 0.62, w * 0.36, 0, 6.283); g.fill();  // head
      if (R() < 0.05) { g.fillStyle = side[0]; g.fillRect(x - 4, y - rh * 0.3, 14, rh * 0.5); }   // raised scarf / flag
    }
  }
  for (let x = 0; x < 4096; x += 512) { g.fillStyle = '#2a302c'; g.fillRect(x, 0, 22, 1024); }
  g.fillStyle = 'rgba(0,0,0,0.0)';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// ---------- v9 3D grass blades around the action (world-anchored tiling field that follows the ball) ----------
export const GRASS_U = { uCenter: { value: new THREE.Vector2(0, 0) }, uR: { value: 4.5 } };
{
  const N = 150000, R = GRASS_U.uR.value;
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.0022, 0, 0, 0.0022, 0, 0, 0.0005, 0.024, 0.003, -0.0005, 0.024, 0.003], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.3, 1, 0, 0.3, 1, 0, 0.6, 0.8, 0, 0.6, 0.8], 3));
  blade.setIndex([0, 1, 2, 0, 2, 3]);
  const ig = new THREE.InstancedBufferGeometry().copy(blade); ig.instanceCount = N;
  const off = new Float32Array(N * 4); let s = 3; const Rr = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { off[i * 4] = (Rr() * 2 - 1) * R; off[i * 4 + 1] = (Rr() * 2 - 1) * R; off[i * 4 + 2] = Rr() * 6.283; off[i * 4 + 3] = 0.7 + Rr() * 0.6; }
  ig.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  const gm = new THREE.MeshStandardMaterial({ color: 0x4c8a32, roughness: 0.85, side: THREE.DoubleSide });
  gm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, GRASS_U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aOff; uniform vec2 uCenter; uniform float uR; varying float vTip; varying float vVar;')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
        float c = cos(aOff.z), sn = sin(aOff.z); transformed.xz = mat2(c, -sn, sn, c) * transformed.xz; transformed.y *= aOff.w;
        vec2 w = uCenter + mod(aOff.xy - uCenter + uR, 2.0 * uR) - uR;
        float d = length(w - uCenter) / uR; transformed *= 1.0 - smoothstep(0.35, 1.0, d);
        transformed.xz += w; vTip = position.y / 0.024; vVar = fract(aOff.z * 7.31);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip; varying float vVar;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.8, 1.12, vTip) * (0.88 + 0.24 * vVar);'); };
  const grass = new THREE.Mesh(ig, gm); grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);
}
// ---------- 3D stadium bowl (v6): stepped concrete tiers + instanced, lit, gently moving fans + roof canopy ----------
export const CROWD_U = { uTime: { value: 0 } };
{
  const EZ = 0.70;                                   // ellipse squash (z / x)
  const concrete = new THREE.MeshStandardMaterial({ color: 0x3a3f3c, roughness: 0.95, metalness: 0 });
  const seatA = new THREE.MeshStandardMaterial({ color: 0x1d2a24, roughness: 0.8 });
  // tiers: [r0 (x radius at front), rows, rowDepth, rowRise, baseY]
  const tiers = [[62, 26, 0.85, 0.42, 1.1], [87, 22, 0.9, 0.55, 15.5]];
  const fanPos = [], fanRot = [], fanSide = [];
  let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [r0, rows, dep, rise, y0] of tiers) {
    // stepped profile around the ellipse
    for (let k = 0; k < rows; k++) {
      const r = r0 + k * dep, y = y0 + k * rise;
      const step = new THREE.Mesh(new THREE.CylinderGeometry(r + dep, r + dep, rise, 160, 1, true), concrete);
      step.scale.set(1, 1, EZ); step.position.y = y + rise / 2; step.material.side = THREE.DoubleSide; scene.add(step);
      const tread = new THREE.Mesh(new THREE.RingGeometry(r, r + dep, 160, 1), k % 2 ? seatA : concrete);
      tread.rotation.x = -Math.PI / 2; tread.scale.set(1, EZ, 1); tread.position.y = y + rise; tread.receiveShadow = true; scene.add(tread);
      // fans on this row
      const circ = Math.PI * (r * (1 + EZ));          // approx ellipse perimeter
      const n = Math.floor(circ / 0.62);
      for (let i = 0; i < n; i++) {
        const a = (i + R() * 0.35) / n * Math.PI * 2;
        if (((a / (Math.PI * 2) * 24) % 1) < 0.035) continue;   // aisles
        if (R() < 0.06) continue;                                // empty seats
        const x = Math.cos(a) * (r + dep * 0.45), z = Math.sin(a) * (r + dep * 0.45) * EZ;
        fanPos.push(x, y + rise, z); fanRot.push(Math.atan2(-x, -z)); fanSide.push(Math.cos(a) < 0.1 ? 0 : 1);
      }
    }
  }
  const N = fanPos.length / 3;
  const torsoG = (() => { const body = new THREE.CapsuleGeometry(0.17, 0.36, 3, 8); body.scale(1.15, 1, 0.75); body.translate(0, 0.5, 0);
    const armL = new THREE.CapsuleGeometry(0.055, 0.38, 2, 6); armL.translate(-0.235, 0.52, 0.02);
    const armR = new THREE.CapsuleGeometry(0.055, 0.38, 2, 6); armR.translate(0.235, 0.52, 0.02);
    const legs = new THREE.BoxGeometry(0.3, 0.22, 0.42); legs.translate(0, 0.16, 0.12);
    for (const g of [body, armL, armR, legs]) { g.deleteAttribute('uv'); }
    return mergeGeometries([body, armL, armR, legs]); })();
  const headG = new THREE.SphereGeometry(0.115, 10, 8); headG.translate(0, 1.0, 0);
  const crowdMat = (isHead) => { const m = new THREE.MeshStandardMaterial({ roughness: isHead ? 0.6 : 0.85 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uTime = CROWD_U.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float id = float(gl_InstanceID); float ph = fract(sin(id * 12.9898) * 43758.5453);
          float excite = step(0.72, fract(sin(id * 4.13) * 921.7));
          float bob = sin(uTime * (2.0 + ph * 3.0) + ph * 6.283) * (0.03 + excite * 0.11);
          transformed.y += max(bob, -0.02) + excite * 0.06 * max(0.0, sin(uTime * 1.3 + ph * 9.0));
          transformed.x += sin(uTime * 0.9 + ph * 20.0) * 0.025;
          // arms: excited fans raise them overhead (clap / wave), others rest
          float arm = step(0.2, abs(position.x)) * step(0.28, position.y);
          float up = excite * (0.6 + 0.4 * sin(uTime * (3.0 + ph * 2.0) + ph * 7.0));
          transformed.y += arm * up * (position.y - 0.28) * 0.95;
          transformed.x -= arm * up * sign(position.x) * (position.y - 0.28) * 0.25;`); };
    return m; };
  const torsos = new THREE.InstancedMesh(torsoG, crowdMat(false), N), heads = new THREE.InstancedMesh(headG, crowdMat(true), N);
  const M = new THREE.Matrix4(), Qq = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const skins = [0xc99a7a, 0xa87554, 0x7a5136, 0xe0b394, 0x5e3c28, 0x8d5f43];
  for (let i = 0; i < N; i++) {
    Pp.set(fanPos[i * 3], fanPos[i * 3 + 1], fanPos[i * 3 + 2]); Qq.setFromAxisAngle(Y, fanRot[i]);
    const sc = 0.9 + R() * 0.22; S.set(sc, sc * (0.92 + R() * 0.16), sc); M.compose(Pp, Qq, S);
    torsos.setMatrixAt(i, M); heads.setMatrixAt(i, M);
    const pal = (fanSide[i] ? CROWD_PAL.b : CROWD_PAL.a); const pick = R();
    col.set(pick < 0.78 ? pal[Math.floor(R() * pal.length)] : ['#2b2b2b', '#e8e2d6', '#4a4f5a', '#7a2230'][Math.floor(R() * 4)]);
    col.offsetHSL(0, -0.05 + R() * 0.1, -0.06 + R() * 0.1); torsos.setColorAt(i, col);
    col.setHex(skins[Math.floor(R() * skins.length)]); heads.setColorAt(i, col);
  }
  torsos.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  CROWD_U.recolor = (pa, pb) => { let s2 = 5; const R2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) { const pal = fanSide[i] ? pb : pa; const pick = R2();
      col.set(pick < 0.8 ? pal[Math.floor(R2() * pal.length)] : ['#2b2b2b', '#e8e2d6', '#4a4f5a'][Math.floor(R2() * 3)]);
      col.offsetHSL(0, -0.05 + R2() * 0.1, -0.06 + R2() * 0.1); torsos.setColorAt(i, col); }
    torsos.instanceColor.needsUpdate = true; };
  scene.add(torsos, heads);
  // back wall + roof canopy (cantilever) with floodlight strip
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(108, 108, 34, 160, 1, true), new THREE.MeshStandardMaterial({ color: 0x1b201e, roughness: 1, side: THREE.BackSide }));
  wall.scale.set(1, 1, EZ); wall.position.y = 17; scene.add(wall);
  const canopy = new THREE.Mesh(new THREE.RingGeometry(70, 110, 160, 1), new THREE.MeshStandardMaterial({ color: 0x9aa3a6, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }));
  canopy.rotation.x = Math.PI / 2; canopy.scale.set(1, EZ, 1); canopy.position.y = 34; scene.add(canopy);
  const lm = new THREE.MeshBasicMaterial({ color: 0xfff6e0 }); const sg = new THREE.BoxGeometry(3.2, 0.35, 0.5);
  for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; const L = new THREE.Mesh(sg, lm); L.position.set(Math.cos(a) * 72, 33.6, Math.sin(a) * 72 * EZ); L.lookAt(0, 33.6, 0); scene.add(L); }
}
export function setCrowd(pa, pb) { CROWD_U.recolor && CROWD_U.recolor(pa, pb); }
// ---------- image-based lighting: procedural daytime stadium environment (sky + bowl + floodlights) ----------
{
  const envScene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
      vec3 sky = mix(vec3(0.95,0.97,1.0)*1.4, vec3(0.32,0.52,0.85)*1.1, smoothstep(0.25, 0.9, y));
      vec3 bowl = mix(vec3(0.10,0.12,0.11), vec3(0.20,0.22,0.21), smoothstep(-0.05, 0.25, y));
      vec3 grass = vec3(0.10,0.24,0.08);
      vec3 c = y > 0.32 ? sky : (y > -0.02 ? bowl : grass);
      vec3 sd = normalize(vec3(30.0, 60.0, -25.0)); float s = pow(max(dot(vP, sd), 0.0), 600.0) * 60.0 + pow(max(dot(vP, sd), 0.0), 18.0) * 0.6;
      gl_FragColor = vec4(c + vec3(1.0,0.95,0.85) * s, 1.0); }` }));
  envScene.add(dome);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envScene, 0.02).texture; pm.dispose();
}
// LED advertising boards (dark, brand-free) around the pitch
{ const bm=new THREE.MeshStandardMaterial({color:0x0d1a14,emissive:0x0b3a24,emissiveIntensity:0.55,roughness:0.6});
  for(const [x,z,w,r] of [[0,-38,120,0],[0,38,120,0],[-58,0,78,Math.PI/2],[58,0,78,Math.PI/2]]){const b=new THREE.Mesh(new THREE.BoxGeometry(w,0.95,0.12),bm);b.position.set(x,0.48,z);b.rotation.y=r;b.castShadow=true;scene.add(b);} }
// ---------- goals ----------
export const nets = [];
function goal(sx) {
  const grp = new THREE.Group(); const pm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const r = 0.06, cyl = (h) => new THREE.CylinderGeometry(r, r, h, 16);
  for (const z of [-3.66, 3.66]) { const p = new THREE.Mesh(cyl(2.44), pm); p.position.set(0, 1.22, z); p.castShadow = true; grp.add(p); }
  const bar = new THREE.Mesh(cyl(7.44), pm); bar.rotation.x = Math.PI / 2; bar.position.set(0, 2.44, 0); bar.castShadow = true; grp.add(bar);
  // net: back + roof + sides, as a displaceable grid
  const D = 2.0, Ht = 2.44, Wd = 7.32, step = 0.12;
  const pts = [], idx = [];
  const add = (p) => { pts.push(p); return pts.length - 1; };
  const grid = (fn, nu, nv) => { const base = pts.length; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) add(fn(i / nu, j / nv));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = base + i * (nv + 1) + j; if (i < nu) idx.push(a, a + nv + 1); if (j < nv) idx.push(a, a + 1); } };
  grid((u, v) => new THREE.Vector3(D * (0.85 + 0.15 * v), Ht * v * 0.9 + 0.0, -Wd / 2 + Wd * u), Math.round(Wd / step), Math.round(Ht / step)); // back
  grid((u, v) => new THREE.Vector3(D * u * (0.9 + 0.1 * u), Ht - 0.22 * u, -Wd / 2 + Wd * v), Math.round(D / step), Math.round(Wd / step)); // roof
  for (const z of [-Wd / 2, Wd / 2]) grid((u, v) => new THREE.Vector3(D * u, Ht * v * (1 - 0.1 * u), z), Math.round(D / step), Math.round(Ht / step));
  const geo = new THREE.BufferGeometry().setFromPoints(pts); geo.setIndex(idx);
  const net = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xf4f4f0, transparent: true, opacity: 0.6 }));
  net.userData.rest = Float32Array.from(geo.attributes.position.array); grp.add(net); nets.push(net);
  grp.position.x = sx * 52.5; if (sx < 0) grp.rotation.y = Math.PI; scene.add(grp); net.userData.goal = grp;
}
goal(1); goal(-1);
export function netImpact(net, local, amt, t) {           // ripple the net around a local hit point
  const a = net.geometry.attributes.position.array, r = net.userData.rest;
  for (let i = 0; i < a.length; i += 3) {
    const dx = r[i] - local.x, dy = r[i + 1] - local.y, dz = r[i + 2] - local.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const k = amt * Math.exp(-d * 1.4) * Math.exp(-t * 2.2) * Math.cos(t * 14 - d * 3);
    a[i] = r[i] + Math.max(0, k) * 0.9; a[i + 1] = r[i + 1]; a[i + 2] = r[i + 2];
  }
  net.geometry.attributes.position.needsUpdate = true;
}

// ---------- ball ----------
function ballTex(){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');g.fillStyle='#f4f4f2';g.fillRect(0,0,1024,512);
  const R=(s)=>{s=Math.sin(s*12.9898)*43758.5453;return s-Math.floor(s)};
  for(let i=0;i<14;i++){const x=R(i)*1024,y=60+R(i+50)*392,r=46+R(i+9)*18;g.fillStyle=i%3?'#1b2b3a':'#9a1e2a';g.beginPath();
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2+R(i+3);g.lineTo(x+Math.cos(a)*r*1.6,y+Math.sin(a)*r);}g.closePath();g.fill();}
  g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=3;for(let i=0;i<9;i++){g.beginPath();g.moveTo(0,i*64);g.bezierCurveTo(300,i*64+40,700,i*64-40,1024,i*64);g.stroke();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function ballGeo(){const g=new THREE.SphereGeometry(0.11,64,48);const n=g.attributes.normal,uv=g.attributes.uv,S=0.955;
  for(let i=0;i<n.count;i++){const x=n.getX(i),y=n.getY(i),z=n.getZ(i);const sx=z>=0?x:-x;uv.setXY(i,sx*0.5*S+0.5,y*0.5*S+0.5);}uv.needsUpdate=true;return g;}
const ballMap=tex('assets/ball_front.jpg');
// procedural match ball: 12 thermally-bonded panels (dodecahedral layout) with seams, graphic accents, pebble grain and a clear-coat sheen.
// Computed on the sphere itself, so it reads correctly from every side and the spin is always visible (no baked photo lighting).
const ballMat = new THREE.MeshPhysicalMaterial({ color: 0xd0d0cc, roughness: 0.56, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.32, sheen: 0.0 });
ballMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBN = normalize(position);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vBN;
    const float PHI = 1.618034;
    vec3 icoV(int i){ vec3 v[12]; v[0]=vec3(-1.,PHI,0.);v[1]=vec3(1.,PHI,0.);v[2]=vec3(-1.,-PHI,0.);v[3]=vec3(1.,-PHI,0.);
      v[4]=vec3(0.,-1.,PHI);v[5]=vec3(0.,1.,PHI);v[6]=vec3(0.,-1.,-PHI);v[7]=vec3(0.,1.,-PHI);
      v[8]=vec3(PHI,0.,-1.);v[9]=vec3(PHI,0.,1.);v[10]=vec3(-PHI,0.,-1.);v[11]=vec3(-PHI,0.,1.); return normalize(v[i]); }
    float bh(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.71))) * 43758.55); }
    float bn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
  .replace('#include <map_fragment>', `#include <map_fragment>
    { vec3 n = normalize(vBN); float d1 = -1., d2 = -1.; int k1 = 0;
      for (int i = 0; i < 12; i++) { float d = dot(n, icoV(i)); if (d > d1) { d2 = d1; d1 = d; k1 = i; } else if (d > d2) d2 = d; }
      float seam = smoothstep(0.0, 0.012, d1 - d2);                       // groove between panels
      // graphic: a swept "propeller" mark around each panel centre, alternating colour per panel
      vec3 c = icoV(k1); vec3 t1 = normalize(cross(c, abs(c.y) < 0.9 ? vec3(0,1,0) : vec3(1,0,0))); vec3 t2 = cross(c, t1);
      vec2 q = vec2(dot(n, t1), dot(n, t2)); float r = length(q), a = atan(q.y, q.x);
      float blade = smoothstep(0.03, 0.0, abs(sin(a * 1.5 + r * 7.0)) * r - 0.035) * smoothstep(0.18, 0.30, r) * smoothstep(0.62, 0.5, r);
      float ring = smoothstep(0.012, 0.0, abs(r - 0.17));
      vec3 accent = (k1 % 3 == 0) ? vec3(0.62, 0.05, 0.08) : vec3(0.04, 0.05, 0.07);
      vec3 col = vec3(0.94, 0.94, 0.92);
      col = mix(col, accent, blade);
      col = mix(col, vec3(0.83, 0.64, 0.25), ring * 0.9 + blade * smoothstep(0.55, 0.62, r) * 0.0);
      float grain = bn3(n * 160.0) * 0.06 + bn3(n * 40.0) * 0.03;
      col *= (0.96 + grain) * mix(0.45, 1.0, seam);
      diffuseColor.rgb = col; }`)
  .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = 0.42 + bn3(normalize(vBN) * 160.0) * 0.12;');
};
export const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 96, 64), ballMat);
ball.castShadow = true; scene.add(ball);

// ---------- characters ----------
const loader = new FBXLoader();
export const BASES_CFG = {
  shannon: { file: 'mixamo/Ch38_nonPBR.fbx', prefix: 'mixamorig5', pfx: 'Ch38_', collarY: 147.5, collarX: 11.0, cuff: [38.0, 40.5], skinFrom: 40.5, sockBody: null },
  bryce:   { file: 'chars/bryce.fbx',        prefix: 'mixamorig',  pfx: 'Ch42_', collarY: 148.5, collarX: 9.5, cuff: [31.0, 34.5], skinFrom: 999.0, sockBody: [13.0, 44.0], lumFloor: 0.86, flatKit: true,
             face: { chinY: 151.8, mouthY: 157.6, noseY: 159.8, zMin: -1.0, halfW: 6.6 } },
};
BASES_CFG.josh = { file: 'chars/josh.fbx', donor: true }; BASES_CFG.joe = { file: 'chars/joe.fbx', donor: true, neckFix: true, bodyCut: 158.0, cut: 146.0 }; BASES_CFG.leonard = { file: 'chars/leonard.fbx', donor: true, neckFix: true, bodyCut: 158.0, cut: 146.0 };
const BASES = {}; export const CLIPS = {}; const CLIPS_BY = {};
export async function loadAssets(clipFiles, baseNames = ['shannon'], donors = []) {
  for (const b of baseNames) BASES[b] = await loader.loadAsync(BASES_CFG[b].file);
  for (const d of donors) BASES[d] = await loader.loadAsync(BASES_CFG[d].file);
  for (const [k, f] of Object.entries(clipFiles)) {
    const o = await loader.loadAsync('mixamo/' + f); const clip = o.animations[0]; clip.name = k;
    for (const tr of clip.tracks) if (/Hips\.position$/.test(tr.name)) { const v = tr.values, x0 = v[0], z0 = v[2]; const n3 = v.length - 3; clip.userData = { speed: Math.hypot(v[n3] - x0, v[n3 + 2] - z0) * 0.01 / Math.max(0.1, clip.duration) }; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } }
    CLIPS[k] = clip;
    for (const b of baseNames) {
      const pr = BASES_CFG[b].prefix; if (pr === 'mixamorig5') { (CLIPS_BY[b] ||= {})[k] = clip; continue; }
      const c2 = clip.clone(); for (const tr of c2.tracks) tr.name = tr.name.replace(/^mixamorig5/, pr); (CLIPS_BY[b] ||= {})[k] = c2;
    }
  }
  // نسخ معكوسة (القدم اليسرى) للتسديد والتمرير والاستلام والارتماء: تبديل يسار/يمين + عكس المحور الجانبي
  for (const k of ['strike', 'kick', 'receive', 'dive']) {
    if (!CLIPS[k]) continue; const m = mirrorClip(CLIPS[k], k + 'L'); CLIPS[k + 'L'] = m;
    for (const b of baseNames) { const src = (CLIPS_BY[b] || {})[k]; if (src) CLIPS_BY[b][k + 'L'] = mirrorClip(src, k + 'L'); }
  }
}
// مقطع مركّب: عظام من مقاطع مختلفة بإزاحات زمنية (مثلاً: الساقان من قفزة، والجذع والرأس من رأسية)
// parts: [{src, re: RegExp لاسم العظمة, shift: ثوانٍ تُضاف لزمن المصدر}] — أول جزء يطابق العظمة يأخذها.
export function composeClip(name, parts, dur) {
  const build = (srcOf) => { const tracks = [], seen = new Set();
    for (const pt of parts) { const src = srcOf(pt.src); if (!src) continue;
      for (const tr of src.tracks) { const bone = tr.name.split('.')[0]; if (seen.has(tr.name) || !pt.re.test(bone)) continue;
        const t2 = tr.clone(); t2.shift(pt.shift || 0); t2.trim(-1e-3, dur + 1e-3); if (!t2.times.length) continue; tracks.push(t2); seen.add(tr.name); } }
    const c = new THREE.AnimationClip(name, dur, tracks); c.userData = { composed: true }; return c; };
  CLIPS[name] = build(k => CLIPS[k]);
  for (const b of Object.keys(CLIPS_BY)) CLIPS_BY[b][name] = build(k => CLIPS_BY[b][k]);
}
export function mirrorClip(clip, name) {
  const c = clip.clone(); c.name = name; c.userData = { ...(clip.userData || {}), mirrored: true };
  for (const tr of c.tracks) {
    tr.name = tr.name.replace(/Left/g, '\u0000').replace(/Right/g, 'Left').replace(/\u0000/g, 'Right');
    const v = tr.values;
    if (/\.quaternion$/.test(tr.name)) for (let i = 0; i < v.length; i += 4) { v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; }
    else if (/\.position$/.test(tr.name)) for (let i = 0; i < v.length; i += 3) v[i] = -v[i];
  }
  return c;
}

// v6: physically-based player materials so IBL / AO / specular read correctly (FBX gives Phong)
function toStd(src, name) {
  if (!src.isMeshPhongMaterial && !src.isMeshLambertMaterial) return src.clone();
  if (/Hair|Eyelash/i.test(name) || (!window.__stdBody && /Body|Head/i.test(name))) return src.clone();   // skin/hair stay on the tuned Phong path (hair layering depends on it)
  const isSkin = /Body|Head/i.test(name), isHair = /Hair|Eyelash/i.test(name), isEye = /Eye(?!lash)/i.test(name);
  const m = new THREE.MeshPhysicalMaterial({ map: src.map || null, normalMap: src.normalMap || null, color: src.color.clone(),
    transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest, side: src.side,
    roughness: isEye ? 0.08 : isSkin ? 0.52 : isHair ? 0.6 : 0.82, metalness: 0,
    sheen: isSkin ? 0.22 : 0, sheenRoughness: 0.7, envMapIntensity: isSkin ? 1.0 : 0.45, sheenColor: isSkin ? new THREE.Color(0.85, 0.45, 0.35) : new THREE.Color(1, 1, 1),
    clearcoat: isEye ? 1 : (isSkin ? 0.08 : 0), clearcoatRoughness: 0.35 });
  if (src.normalMap) m.normalScale = src.normalScale.clone();
  for (const k of ['alphaMap', 'visible', 'colorWrite', 'depthWrite', 'depthTest', 'blending', 'vertexColors', 'aoMap', 'lightMap', 'emissiveMap', 'userData']) if (src[k] !== undefined) m[k] = src[k];
  if (src.emissive) m.emissive = src.emissive.clone();
  m.name = src.name; return m;
}
function nameTexture(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.font = '800 92px Cairo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  const w = g.measureText(name).width; const sx = Math.min(1, 470 / w); g.setTransform(sx, 0, 0, 1, 256 * (1 - sx), 0); g.fillText(name, 256, 70);
  return new THREE.CanvasTexture(c);
}
function numberTexture(no, col) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 256, 256);
  g.font = '900 200px Cairo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(no), 128, 140);
  const t = new THREE.CanvasTexture(c); return t;
}

// ---- per-player face shaping on the shared Bryce head (cm, bind pose) ----
function morphFace(m, f) {
  const g = m.geometry.clone(), P = g.attributes.position;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < 146 || y > 182) continue;
    const ax = Math.abs(x), sx = Math.sign(x) || 1, front = ss(3, 9, z);
    // jaw width (lower face)
    if (f.jaw) x += sx * ax * f.jaw * ss(163, 156, y) * ss(147, 151, y);
    // cheekbones
    if (f.cheek) x += sx * f.cheek * 1.2 * ss(3.5, 6, ax) * ss(159, 162.5, y) * ss(167, 163.5, y) * ss(0, 6, z);
    // chin length / projection
    if (f.chin) { const w = ss(156, 151, y) * ss(5, 1, ax) * front; y -= f.chin * 1.2 * w; z += f.chin * 0.5 * w; }
    // nose length/projection and width
    if (f.nose || f.noseW) { const w = ss(2.8, 0.6, ax) * ss(159.2, 160.5, y) * ss(167, 164.5, y) * ss(9, 12, z);
      z += (f.nose || 0) * 0.9 * w; x += sx * ax * (f.noseW || 0) * ss(163.5, 160, y) * ss(2.8, 0.6, ax) * ss(9, 12, z); }
    // brow ridge
    if (f.brow) z += f.brow * 0.6 * ss(164.8, 166.2, y) * ss(169, 167, y) * ss(6.5, 1.5, ax) * ss(6, 10, z);
    // face length (stretch lower face)
    if (f.long) y -= f.long * ss(163, 152, y) * ss(146, 150, y);
    P.setXYZ(i, x, y, z);
  }
  P.needsUpdate = true; m.geometry = g;
}
function styleHair(m, style) {
  const g = m.geometry.clone(), P = g.attributes.position;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const H = { top: /top/.test(style), curly: /curly/.test(style), slick: /slick/.test(style), bun: /bun|long/.test(style) };
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const dx = x, dy = y - 166.0, dz = z - 1.5, L = Math.hypot(dx, dy, dz) || 1, t = ss(168.5, 178, y);
    let k = 0, up = 0, back = 0;
    if (H.top) { k += 2.4 * t * (1 - 0.6 * Math.min(1, Math.abs(x) / 9)); up += 0.4 * t; }
    if (H.curly) { const n = Math.sin(x * 1.3) * Math.sin(z * 1.6) * Math.sin(y * 1.2); k += t * (2.4 + 1.1 * n); up += 1.0 * t; }
    if (H.slick) { k += 1.8 * t; back += 3.0 * t * ss(-2, 8, z); up += 1.0 * t * ss(2, 10, z); }
    if (H.bun) { k += 2.0 * t + 0.8 * ss(162, 170, y); const bw = Math.exp(-((y - 173) ** 2) / 10 - (x * x) / 12) * ss(-2, -8, z); back += 7.0 * bw; up += 1.2 * bw; }
    P.setXYZ(i, x + dx / L * k * 0.4, y + dy / L * k + up, z + dz / L * k * 0.6 - back);
  }
  P.needsUpdate = true; m.geometry = g;
}
const _bt = {}; function badgeTex(u) { return _bt[u] ||= new THREE.TextureLoader().load(u); }
const C = (a) => new THREE.Color(a[0] / 255, a[1] / 255, a[2] / 255).convertSRGBToLinear();

// ---- procedural hair shell: grown from the scalp of the Body mesh, skinned to the same skeleton ----
function hairShell(body, style, col, skin) {
  const g0 = body.geometry, P = g0.attributes.position, N = g0.attributes.normal, SI = g0.attributes.skinIndex, SW = g0.attributes.skinWeight;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const st = String(style || 'short');
  const H = { top: /top/.test(st), curly: /curly/.test(st), slick: /slick/.test(st), bun: /bun|long/.test(st), fade: /fade/.test(st) };
  const hl = (x, z) => { const front = ss(-4, 10, z); return 158.5 + (171.2 - 158.5) * front - 1.2 * ss(3, 6, Math.abs(x)) * front; };
  const line = (x, y, z) => { const h = hl(x, z); const ear = Math.abs(x) > 6.8 && y < 166.5 && z > -3.5 ? 1 : 0; return y > h && !ear; };
  const idx = g0.index ? g0.index.array : null, nT = (idx ? idx.length : P.count) / 3;
  const pos = [], nor = [], si = [], sw = [], hv = [];
  const v = (i) => idx ? idx[i] : i;
  for (let t = 0; t < nT; t++) {
    const a = v(t * 3), b = v(t * 3 + 1), c = v(t * 3 + 2);
    if (!(line(P.getX(a), P.getY(a), P.getZ(a)) && line(P.getX(b), P.getY(b), P.getZ(b)) && line(P.getX(c), P.getY(c), P.getZ(c)))) continue;
    for (const i of [a, b, c]) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const top = ss(167, 177, y), side = ss(4, 8, Math.abs(x)) * (1 - ss(-6, -2, z) * 0) ;
      const edge = ss(hl(x, z) + 0.2, hl(x, z) + 2.6, y);  // melt into the scalp at the hairline
      let k = 0.35;
      if (H.fade) k *= 1 - 0.75 * side * (1 - top);           // faded sides
      if (H.top) k += 1.6 * top * (1 - 0.5 * side);
      if (H.curly) { const n = Math.sin(x * 1.4) * Math.sin(z * 1.7 + 1.0) * Math.sin(y * 1.3); k += top * (1.3 + 0.7 * n) + 0.35; }
      if (H.slick) k += 1.0 * top + 0.35;
      let dx = 0, dy = 0, dz = 0;
      if (H.slick) { dz -= 1.6 * top * ss(0, 9, z); dy += 0.6 * top * ss(2, 9, z); }
      if (H.bun) { k += 0.9; const bw = Math.exp(-((y - 172.5) ** 2) / 9 - (x * x) / 10) * ss(-2, -8, z); dz -= 6.0 * bw; dy += 1.0 * bw; k += 1.5 * bw; }
      k *= edge; dx *= edge; dy *= edge; dz *= edge; k += 0.06;
      pos.push(x + nx * k + dx, y + ny * k + dy, z + nz * k + dz); nor.push(nx, ny, nz);
      si.push(SI.getX(i), SI.getY(i), SI.getZ(i), SI.getW(i)); sw.push(SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)); hv.push(top);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setAttribute('hv', new THREE.Float32BufferAttribute(hv, 1));
  const mat = new THREE.MeshStandardMaterial({ color: C(col), roughness: 0.72, metalness: 0.0 });
  const key = 'shell_' + Math.random().toString(36).slice(2); mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSkinS = { value: C(skin) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; attribute float hv; varying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vH = hv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying float vH; uniform vec3 uSkinS;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float s1 = fract(sin(dot(floor(vO.xz * vec2(9.0, 3.0) + vO.y * 2.0), vec2(12.9898, 78.233))) * 43758.5453);
        float s2 = fract(sin(dot(floor(vO.xy * vec2(3.0, 11.0)), vec2(39.3, 11.1))) * 24634.6);
        diffuseColor.rgb *= 0.72 + 0.45 * s1 * (0.6 + 0.4 * s2);
        diffuseColor.rgb = mix(uSkinS * 0.6, diffuseColor.rgb, smoothstep(0.0, 0.25, vH + 0.12));
        ${H.fade ? 'float f = (1.0 - smoothstep(163.5, 169.5, vO.y)) * smoothstep(4.5, 7.5, abs(vO.x)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkinS * 0.62, f * 0.55);' : ''}`);
  };
  const m = new THREE.SkinnedMesh(g, mat); m.castShadow = true; m.frustumCulled = false; m.name = 'HairShell';
  m.bind(body.skeleton, body.bindMatrix); m.bindMode = body.bindMode;
  body.parent.add(m); return m;
}

// ---- head transplant: take a donor character's head (face + hair) onto the Bryce kit body ----
function graftHead(o, donorName) {
  const D = BASES[donorName]; let tgt = null; o.traverse(c => { if (c.isSkinnedMesh && /Body/.test(c.name)) tgt = c; });
  const norm = (s) => s.replace(/^mixamorig\d*:?/, '');   // أسماء العظام بلا بادئة (joe/leonard = mixamorig7)
  const sk = tgt.skeleton, byName = new Map(sk.bones.map((b, i) => [norm(b.name), i]));
  const out = [];
  D.traverse(src => {
    if (!src.isSkinnedMesh) return; const nm = src.name.replace(/^Ch\d+_+/, '');
    if (!/^(Body|Hair|Eyelashes)/.test(nm)) return;
    const g0 = src.geometry, P = g0.attributes.position, idx = g0.index ? g0.index.array : null, n = (idx ? idx.length : P.count);
    const cutY = BASES_CFG[donorName].cut || 151.6; const keep = (i) => nm !== 'Body' || P.getY(i) > cutY;
    const map = src.skeleton.bones.map(b => byName.has(norm(b.name)) ? byName.get(norm(b.name)) : 0);
    (window.GRAFT_MISS ||= {})[donorName + ':' + nm] = src.skeleton.bones.filter(b => !byName.has(norm(b.name))).map(b => b.name);
    const attrs = {}; for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) if (g0.attributes[k]) attrs[k] = [];
    for (let t = 0; t < n; t += 3) {
      const tri = [0, 1, 2].map(j => idx ? idx[t + j] : t + j); if (!tri.every(keep)) continue;
      for (const i of tri) for (const k in attrs) { const A = g0.attributes[k];
        if (k === 'skinIndex') attrs[k].push(map[A.getX(i)], map[A.getY(i)], map[A.getZ(i)], map[A.getW(i)]);
        else for (let c = 0; c < A.itemSize; c++) attrs[k].push(A.array[i * A.itemSize + c]); }
    }
    const g = new THREE.BufferGeometry();
    for (const k in attrs) { const A = g0.attributes[k]; g.setAttribute(k, k === 'skinIndex' ? new THREE.Uint16BufferAttribute(attrs[k], 4) : new THREE.Float32BufferAttribute(attrs[k], A.itemSize)); }
    const mat = (Array.isArray(src.material) ? src.material[0] : src.material).clone();
    const m = new THREE.SkinnedMesh(g, mat); m.name = 'Ch42_' + (nm === 'Body' ? 'Body1_head' : nm === 'Hair' ? 'Hair1' : '_Eyelashes');
    m.userData.graft = true; m.userData.neckFix = !!BASES_CFG[donorName].neckFix; m.bind(sk, tgt.bindMatrix); tgt.parent.add(m); out.push(m);
  });
  // hide Bryce's own head pieces
  o.traverse(c => { if (c.isMesh && !c.userData.graft && /Hair|Eyelashes/.test(c.name)) c.visible = false; });
  tgt.userData.cutHead = BASES_CFG[donorName].bodyCut || ((BASES_CFG[donorName].cut || 151.6) + 2.0);
}
const _kitCache={};function kitTex(url){if(!_kitCache[url]){const t=new THREE.TextureLoader().load(url);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;_kitCache[url]=t;}return _kitCache[url];}
export function makePlayer(kit, pl) {
  const bn = pl.base || 'shannon', CF = BASES_CFG[bn];
  const o = SkeletonUtils.clone(BASES[bn]); o.scale.setScalar(0.01);
  if (pl.head && BASES[pl.head]) graftHead(o, pl.head);
  o.traverse(m => {
    if (!m.isMesh || !m.visible) return; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    const src = Array.isArray(m.material) ? m.material[0] : m.material; const mat = toStd(src, m.name); m.material = mat;
    const part = m.name.replace(CF.pfx, '').replace(/^_+/, '').replace(/1(_head)?$/, '');
    if (part === 'Shirt' || part === 'Shorts' || part === 'Socks') {
      const base = part === 'Shirt' ? kit.shirt : part === 'Shorts' ? kit.shorts : kit.socks;
      const stripe = part === 'Shirt' && kit.stripe ? kit.stripe : null;
      m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox;
      mat.color.set(0xffffff); if (CF.flatKit) { mat.normalMap = null; mat.bumpMap = null; }
      const key = 'kit_' + part + '_' + Math.random().toString(36).slice(2); mat.customProgramCacheKey = () => key;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uIsShirt: { value: part === 'Shirt' ? 1 : 0 }, uCollar: { value: C(kit.collar || base) }, uSkin: { value: C(pl.skin || [200, 160, 130]) },
          uName: { value: part === 'Shirt' && pl.name ? nameTexture(pl.name) : null }, uHasName: { value: part === 'Shirt' && pl.name && !pl.front ? 1 : 0 },
          uBase: { value: C(base) }, uStripe: { value: stripe ? C(stripe) : C(base) }, uHasStripe: { value: stripe ? 1 : 0 },
          uNum: { value: part === 'Shirt' && pl.no ? numberTexture(pl.no) : null }, uHasNum: { value: part === 'Shirt' && pl.no && !pl.front ? 1 : 0 }, uNumCol: { value: C(kit.numcol || [20, 20, 20]) },
          uBmin: { value: bb.min }, uBmax: { value: bb.max }, uKit: { value: part === 'Shirt' && kit.tex ? kitTex(kit.tex) : null }, uHasKit: { value: part === 'Shirt' && kit.tex ? 1 : 0 }, uBadge: { value: pl.badgeTex ? badgeTex(pl.badgeTex) : null }, uHasBadge: { value: pl.badgeTex ? 1 : 0 } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vObj; uniform vec3 uBase,uStripe,uNumCol,uBmin,uBmax,uCollar,uSkin; uniform float uHasStripe,uHasNum,uIsShirt,uHasName,uHasBadge,uHasKit; uniform sampler2D uNum,uName,uBadge,uKit;`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          float lum = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); lum = clamp(pow(lum/0.82, 1.15), 0.0, 1.25); lum = max(lum, ${(CF.lumFloor || 0.74).toFixed(2)});
          vec3 kc = uBase;
          if (uHasStripe > 0.5) { float s = step(0.5, fract((vObj.x + 3.75) / 15.0)); if (abs(vObj.x) > 19.0) s = step(0.5, fract((vObj.y + 2.0) / 15.0)) * 0.0 + step(0.5, fract((vObj.z + 20.0) / 15.0)); kc = mix(uBase, uStripe, s); }
          if (uHasKit > 0.5) {
            float ax = abs(vObj.x), sx = sign(vObj.x), front = step(0.0, vObj.z);
            float vv = 0.04 + (148.5 - vObj.y) / (148.5 - uBmin.y) * 0.90;
            vec2 q;
            if (ax < 17.5) { q = vec2(0.5 + (front > 0.5 ? 1.0 : -1.0) * vObj.x / 17.5 * 0.27, vv); if (front < 0.5) q.y = clamp(0.55 + vv * 0.42, 0.05, 0.93); }
            else { float k = clamp((ax - 17.5) / 16.0, 0.0, 1.0); q = vec2(0.5 + (front > 0.5 ? 1.0 : -1.0) * sx * (0.27 + k * 0.17), 0.10 + k * 0.22 + clamp((146.0 - vObj.y) / 14.0, 0.0, 1.0) * 0.10); }
            if (ax > 6.5 || vObj.y < 147.2) q.y = max(q.y, 0.105);
            vec4 kt = texture2D(uKit, vec2(q.x, 1.0 - q.y));
            kc = mix(uBase, pow(kt.rgb, vec3(2.2)), kt.a);
          }
          if (uHasNum > 0.5 && vObj.z < -3.0 && abs(vObj.x) < 16.0) {
            vec2 q = vec2(1.0 - (vObj.x + 11.0) / 22.0, (vObj.y - 106.0) / 32.0);
            if (q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0) { float a = texture2D(uNum, q).a; kc = mix(kc, uNumCol, a); } }
          if (uHasName > 0.5 && vObj.z < -3.0 && abs(vObj.x) < 16.0) {
            vec2 q = vec2(1.0 - (vObj.x + 13.0) / 26.0, (vObj.y - 139.0) / 7.5);
            if (q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0) { float a = texture2D(uName, q).a; kc = mix(kc, uNumCol, a); } }
          if (uIsShirt > 0.5 && uHasKit < 0.5 && ${pl.badge ? 1 : 0} > 0 && vObj.z > 3.0) {
            vec2 bq = vec2(vObj.x - 8.0, vObj.y - 136.0); float r = length(bq);
            if (uHasBadge > 0.5) { vec2 q = vec2(0.5 + bq.x / 6.4, 0.5 + bq.y / 6.4);
              if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 b = texture2D(uBadge, q); kc = mix(kc, pow(b.rgb, vec3(2.2)), b.a); } }
            else {
              float ring = smoothstep(2.9, 2.6, r) * smoothstep(2.0, 2.3, r);
              float core = smoothstep(1.5, 1.2, r) * step(-1.1, bq.y);
              kc = mix(kc, ${pl.badgeCol ? 'vec3(' + C(pl.badgeCol).toArray().map(v=>v.toFixed(3)).join(',') + ')' : 'uCollar'}, max(ring, core)); }
          }
          if (uIsShirt > 0.5) {
            float ax = abs(vObj.x);
            if (uHasKit < 0.5 && vObj.y > ${CF.collarY.toFixed(2)} && ax < ${CF.collarX.toFixed(2)}) kc = uCollar;   // collar
            if (uHasKit < 0.5 && ax > ${CF.cuff[0].toFixed(2)} && ax < ${CF.cuff[1].toFixed(2)}) kc = uCollar;        // sleeve cuff
            if (ax >= ${CF.skinFrom.toFixed(2)}) { kc = uSkin; lum = max(lum, 0.85); }               // short sleeves
          }
          if (uIsShirt < 0.5 && ${CF.flatKit ? 1 : 0} > 0) lum = mix(lum, 0.97, 0.8);
          { float fold2 = sin(vObj.y * 0.55 + sin(vObj.x * 0.21) * 1.7) * (0.6 + 0.4 * sin(vObj.x * 0.13 + vObj.y * 0.07)); lum *= 0.95 + 0.05 * fold2; }
          diffuseColor.rgb = kc * lum;`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { // v9 cloth: woven micro-texture + soft folds (waist, under arms, shorts legs)
            float wv = sin(vObj.x * 9.0) * sin(vObj.y * 9.0);
            float fold = sin(vObj.y * 0.55 + sin(vObj.x * 0.21) * 1.7) * (0.6 + 0.4 * sin(vObj.x * 0.13 + vObj.y * 0.07));
            float side = smoothstep(9.0, 16.0, abs(vObj.x));
            vec3 pert = vec3(wv * 0.04, fold * 0.22 * (0.5 + side), fold * 0.06);
            normal = normalize(normal + (viewMatrix * vec4(pert, 0.0)).xyz); }`);
      };
    } else if (part === 'Body') {
      mat.color = C(pl.skinTint || [255, 255, 255]);
      const F = CF.face, bs = String(pl.beard || 'none');
      const bstyle = bs.includes('goatee') ? 2 : bs.includes('thick') ? 3 : (bs === 'short' || bs.includes('stubble')) ? 4 : 1;
      const beard = F && pl.beard && bs !== 'none' && bs !== 'false' ? ({ 1: 0.82, 2: 0.95, 3: 0.97, 4: 0.5 })[bstyle] : 0;
      if (pl.face && bn === 'bryce') morphFace(m, pl.face);
      let cheekUV = new THREE.Vector2(0.5, 0.5);
      { const P = m.geometry.attributes.position, U = m.geometry.attributes.uv; let best = 1e9;
        for (let i = 0; i < P.count; i++) { const d = (P.getX(i) - 5.2) ** 2 + (P.getY(i) - 163.0) ** 2 - P.getZ(i) * 0.5; if (d < best && P.getZ(i) > 5) { best = d; cheekUV.set(U.getX(i), U.getY(i)); } } }
      const cut = m.userData.cutHead || 0, neckFix = m.userData.neckFix ? 1 : 0;
      const photo = pl.facePhoto && bn === 'bryce' ? pl.facePhoto : null;
      if (CF.sockBody || beard || pl.faceDebug || cut || neckFix || photo) {
        const key = 'body_' + Math.random().toString(36).slice(2); mat.customProgramCacheKey = () => key;
        mat.onBeforeCompile = (sh) => {
          if (photo) { const ft = new THREE.TextureLoader().load(photo.src); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8;
            sh.uniforms.uFace = { value: ft }; sh.uniforms.uFaceMap = { value: new THREE.Vector4(photo.cx, photo.chinPx, photo.scale, 1) }; sh.uniforms.uFaceSize = { value: new THREE.Vector2(photo.w, photo.h) }; }
          Object.assign(sh.uniforms, { uBStyle: { value: bstyle }, uCheekUV: { value: cheekUV }, uTat: { value: pl.tattoos ? 1 : 0 }, uSock: { value: C(kit.socks || [240, 240, 240]) }, uHair: { value: C(pl.hairColor || [18, 15, 13]) }, uBeard: { value: beard } });
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform vec3 uSock,uHair; uniform float uBeard,uTat,uBStyle; uniform vec2 uCheekUV;' + (photo ? '\nuniform sampler2D uFace; uniform vec4 uFaceMap; uniform vec2 uFaceSize;' : ''))
            .replace('#include <map_fragment>', `#include <map_fragment>
            ${CF.pfx === 'Ch42_' ? `if (uTat < 0.5 && abs(vObj.x) > 16.5 && vObj.y > 92.0) { float l = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); vec3 sk = texture2D(map, uCheekUV).rgb * diffuse; float sl = dot(sk, vec3(0.299,0.587,0.114)); diffuseColor.rgb = sk * clamp(l / sl, 0.9, 1.06); }` : ''}
            ${cut ? 'if (vObj.y > 153.6 && (vObj.y > ' + cut.toFixed(2) + ' || vObj.z > 6.5)) discard;' : ''}
            ${neckFix ? 'if (vObj.y < 157.0 && vObj.z < 9.8) { float l = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); vec3 sk = texture2D(map, uCheekUV).rgb * diffuse; diffuseColor.rgb = sk * 0.92; }' : ''}
            ${CF.sockBody ? `if (vObj.y > ${CF.sockBody[0].toFixed(2)} && vObj.y < ${CF.sockBody[1].toFixed(2)}) { float l = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); diffuseColor.rgb = uSock * clamp(0.55 + l*0.9, 0.7, 1.15); }` : ''}
            ${F ? `if (uBeard > 0.0 && vObj.z > -1.0 && vObj.y > ${(F.chinY - 1.5).toFixed(2)} && vObj.y < ${(F.noseY + 4.0).toFixed(2)}) {
              float ax = abs(vObj.x), y = vObj.y, mY = ${F.mouthY.toFixed(2)}, cY = ${F.chinY.toFixed(2)}, nY = ${F.noseY.toFixed(2)};
              float thick = step(2.5, uBStyle) * step(uBStyle, 3.5);
              // full beard: follows the jaw, cheek line rises toward the sideburns
              float top = mix(nY - 1.6 + thick * 0.9, nY + 1.2 + thick * 1.2, smoothstep(3.2, 6.4, ax));
              float wid = min(${F.halfW.toFixed(2)} + thick * 0.4, 4.4 + (y - cY) * 0.8);
              float full = smoothstep(top + 0.7, top - 0.7, y) * smoothstep(wid + 0.4, wid - 1.0, ax) * smoothstep(cY - 1.2, cY + 0.2, y);
              float lips = (1.0 - smoothstep(2.0, 2.6, ax)) * smoothstep(mY - 1.1, mY - 0.6, y) * (1.0 - smoothstep(mY + 0.55, mY + 0.9, y));
              float must = (1.0 - smoothstep(2.5, 3.2, ax)) * smoothstep(mY + 0.6, mY + 0.9, y) * (1.0 - smoothstep(mY + 1.5, mY + 1.85, y));
              float m = max(full * (1.0 - lips), must);
              if (uBStyle > 1.5 && uBStyle < 2.5) {   // goatee + moustache
                float cw = mix(1.6, 2.9, smoothstep(cY, mY - 1.2, y));
                float chin = (1.0 - smoothstep(cw - 0.5, cw + 0.3, ax)) * smoothstep(cY - 0.1, cY + 0.9, y) * (1.0 - smoothstep(mY - 1.05, mY - 0.65, y));
                float corner = 0.85 * smoothstep(2.3, 2.6, ax) * (1.0 - smoothstep(2.95, 3.35, ax)) * smoothstep(mY - 1.6, mY - 1.0, y) * (1.0 - smoothstep(mY + 0.9, mY + 1.3, y));
                m = max(max(chin * (1.0 - lips), corner), must);
              }
              // hair-like speckle instead of a flat mask
              vec2 hp = vObj.xy * 14.0 + vObj.z * 5.0;
              float n1 = fract(sin(dot(floor(hp), vec2(12.9898, 78.233))) * 43758.5453);
              float n2 = fract(sin(dot(floor(hp * 0.37), vec2(39.346, 11.135))) * 24634.6345);
              float dens = uBeard * mix(0.55, 1.0, n1) * mix(0.85, 1.0, n2);
              diffuseColor.rgb = mix(diffuseColor.rgb, uHair * (0.75 + 0.5 * n1), clamp(m * dens, 0.0, 1.0));
            }` : ''}
            ${photo ? `{ // صورة الوجه الحقيقية من ملفات المراجع: إسقاط أمامي على الرأس مع تلاشٍ بيضاوي عند الحواف
              vec2 px = vec2(uFaceMap.x + vObj.x * uFaceMap.z, uFaceMap.y - (vObj.y - 151.8) * uFaceMap.z);
              vec2 fuv = vec2(px.x / uFaceSize.x, 1.0 - px.y / uFaceSize.y);
              float ex = vObj.x / 6.6, ey = (vObj.y - 161.0) / 9.0;
              float fm = (1.0 - smoothstep(0.62, 1.0, ex * ex + ey * ey)) * smoothstep(1.5, 5.0, vObj.z);
              if (fm > 0.0 && fuv.x > 0.0 && fuv.x < 1.0 && fuv.y > 0.0 && fuv.y < 1.0) { vec3 fc = texture2D(uFace, fuv).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, fc, fm); } }` : ''}
            ${pl.faceDebug ? `if (vObj.y > 148.0 && vObj.z > 0.0) { float gy = step(0.85, fract(vObj.y)); float gx = step(0.85, fract(vObj.x)); if (mod(floor(vObj.y),5.0) < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0,0.0,0.0), gy); else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0,1.0,0.0), gy*0.6); if (mod(floor(vObj.x),5.0) < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0,0.6,1.0), gx); }` : ''}`);
        };
      }
      { // v7 skin: soft subsurface-like lift in shadows (no dead-black jaw), tighter skin specular, micro pore normals
        const prev = mat.onBeforeCompile; const key0 = mat.customProgramCacheKey ? mat.customProgramCacheKey() : 'b';
        mat.customProgramCacheKey = () => key0 + '_skin7';
        mat.shininess = 26; mat.specular = new THREE.Color(0.11, 0.095, 0.09);
        mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r);
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', `#include <common>
              float skH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
              #ifdef USE_MAP
              { vec2 pp = vMapUv * 1700.0; normal = normalize(normal + vec3(skH(floor(pp)) - 0.5, skH(floor(pp) + 17.0) - 0.5, 0.0) * 0.03); }
              #endif`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              totalEmissiveRadiance += diffuseColor.rgb * vec3(0.17, 0.105, 0.085);
              #ifdef USE_MAP
              { // v10 eyes: the eyeball UV island gets a brighter sclera, deeper iris and a wet catch-light
                vec2 eu = vMapUv; float isEye = step(0.315, eu.x) * step(eu.x, 0.505) * step(0.69, eu.y) * step(eu.y, 0.785);
                if (isEye > 0.5) {
                  vec2 c1 = vec2(0.396, 0.741), c2 = vec2(0.467, 0.741);
                  float d = min(length((eu - c1) * vec2(1.0, 1.0)), length((eu - c2) * vec2(1.0, 1.0)));
                  float iris = 1.0 - smoothstep(0.0135, 0.0165, d);
                  float sclera = (1.0 - iris) * (1.0 - smoothstep(0.03, 0.045, d));
                  totalEmissiveRadiance += vec3(0.055, 0.048, 0.038) * sclera;
                  vec3 vn = normalize(normal); float cl = pow(max(dot(vn, normalize(vec3(0.25, 0.75, 0.6))), 0.0), 420.0);
                  totalEmissiveRadiance += vec3(0.75, 0.74, 0.70) * cl * (iris * 0.8 + sclera * 0.25) * (0.8 + 0.4 * step(0.43, eu.x));
                } }
              #endif`);
          if (F && bn === 'bryce') sh.fragmentShader = sh.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
              { // v8 regional skin tone: warmer cheeks/nose tip, slightly deeper eye sockets, natural lips
                float ax = abs(vObj.x), y = vObj.y, nY = ${F.noseY.toFixed(2)}, mY = ${F.mouthY.toFixed(2)};
                float cheek = smoothstep(2.4, 4.2, ax) * (1.0 - smoothstep(5.8, 7.2, ax)) * smoothstep(nY - 2.5, nY - 0.5, y) * (1.0 - smoothstep(nY + 1.5, nY + 3.0, y)) * step(0.0, vObj.z);
                float socket = smoothstep(1.2, 2.0, ax) * (1.0 - smoothstep(4.2, 5.2, ax)) * smoothstep(nY + 2.2, nY + 3.2, y) * (1.0 - smoothstep(nY + 4.6, nY + 5.6, y)) * step(3.0, vObj.z);
                float lip = (1.0 - smoothstep(1.8, 2.5, ax)) * smoothstep(mY - 1.1, mY - 0.5, y) * (1.0 - smoothstep(mY + 0.5, mY + 1.0, y)) * step(5.0, vObj.z);
                diffuseColor.rgb *= mix(vec3(1.0), vec3(1.06, 0.97, 0.95), cheek);
                diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.84, 0.85), socket);
                diffuseColor.rgb *= mix(vec3(1.0), vec3(0.92, 0.80, 0.80), lip);
              }
              #ifdef USE_MAP
              { vec2 eu = vMapUv; if (eu.x > 0.315 && eu.x < 0.505 && eu.y > 0.69 && eu.y < 0.785) {
                  float d = min(length(eu - vec2(0.396, 0.741)), length(eu - vec2(0.467, 0.741)));
                  float iris = 1.0 - smoothstep(0.0135, 0.0165, d); float pupil = 1.0 - smoothstep(0.004, 0.0055, d);
                  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.66, 0.56), iris);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), pupil); } }
              #endif`)
            .replace('#include <specularmap_fragment>', `#include <specularmap_fragment>
              { float fore = smoothstep(${(F.noseY + 5.5).toFixed(2)}, ${(F.noseY + 8.0).toFixed(2)}, vObj.y);
                float sv = skH(floor(vObj.xy * 4.0)) * 0.35 + 0.65;
                specularStrength *= sv * mix(1.0, 0.55, fore); }`);
        };
      }
    }
    else if (part === 'Hair') {
      mat.color = C(pl.hairTint || [255, 255, 255]);
      // حواف الشعر شبه الشفافة كانت تظهر نقاطاً بيضاء حول الرأس (مع التوهج والعمق): قصّ حاد بلا شفافية جزئية
      mat.alphaTest = 0.5; mat.transparent = false; mat.depthWrite = true; mat.alphaToCoverage = false;
      mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4; m.renderOrder = 2;
      if (pl.hairStyle && bn === 'bryce') {
        if (pl.hairShell) m.visible = false;
        const key = 'hair_' + Math.random().toString(36).slice(2); mat.customProgramCacheKey = () => key;
        mat.onBeforeCompile = (sh) => {
          sh.uniforms.uSkinH = { value: C(pl.skin || [150, 100, 74]) };
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform vec3 uSkinH;')
            .replace('#include <map_fragment>', `#include <map_fragment>
            float fade = ${/fade/.test(pl.hairStyle) ? 1 : 0}.0 * (1.0 - smoothstep(166.0, 171.5, vObj.y)) * smoothstep(5.5, 8.0, abs(vObj.x));   // faded sides
            diffuseColor.rgb = mix(diffuseColor.rgb, uSkinH * 0.55, fade * 0.55);`);
        };
      }
    }
    mat.needsUpdate = true;
  });
  if (bn === 'bryce' && pl.hairShell) { let body = null; o.traverse(c => { if (c.isSkinnedMesh && /Body/.test(c.name)) body = c; });
    if (body) hairShell(body, pl.hairStyle, (pl.hairColor || [18, 15, 13]).map(v => Math.max(v, 10)), pl.skin || [150, 100, 74]); }
  const mixer = new THREE.AnimationMixer(o); const acts = {};
  for (const [k, c] of Object.entries(CLIPS_BY[bn] || CLIPS)) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); acts[k] = a; }
  scene.add(o);
  return { o, mixer, acts, pl };
}
// pose = [{clip, w, t}] (weights should sum to 1)
export function pose(P, list) {
  for (const a of Object.values(P.acts)) a.setEffectiveWeight(0);
  for (const s of list) { const a = P.acts[s.clip]; a.setEffectiveWeight(s.w); a.time = s.loop ? s.t % CLIPS[s.clip].duration : Math.min(s.t, CLIPS[s.clip].duration - 1e-3); }
  P.mixer.update(0);
}
export function place(P, x, z, headingRad) { P.o.position.set(x, 0, z); P.o.rotation.y = headingRad; }
export function headPos(P) { const v = new THREE.Vector3(); let hb = null; P.o.traverse(b => { if (b.isBone && /Head$/.test(b.name)) hb = b; }); hb.getWorldPosition(v); return v; }
export function boneWorld(P, re) { const v = new THREE.Vector3(); let hb = null; P.o.traverse(b => { if (!hb && b.isBone && re.test(b.name)) hb = b; }); hb.getWorldPosition(v); return v; }
export function project(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, vis: p.z < 1 }; }

// ---------- cinematic post: bloom + DOF + grade + vignette + grain (broadcast look) ----------
import { EffectComposer } from './lib/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './lib/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './lib/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from './lib/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from './lib/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from './lib/jsm/postprocessing/GTAOPass.js';
export const POST = { on: false, focus: 20, aperture: 0.0, grain: 0.035, frame: 0, time: null, ao: true };
let aoPass = null;
let composer = null, finalPass = null, depthRT = null;
export function initPost() {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  if (POST.ao) { aoPass = new GTAOPass(scene, camera, W, H); aoPass.output = GTAOPass.OUTPUT.Default; aoPass.blendIntensity = 1.0;
    aoPass.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1.0, scale: 1.2, samples: 16, distanceFallOff: 1.0 });
    aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); composer.addPass(aoPass); }
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.14, 0.4, 1.15));
  depthRT = new THREE.WebGLRenderTarget(W / 2, H / 2); depthRT.depthTexture = new THREE.DepthTexture(W / 2, H / 2);
  finalPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tDepth: { value: depthRT.depthTexture }, uNear: { value: 0.1 }, uFar: { value: 400 },
      uFocus: { value: 20 }, uAp: { value: 0 }, uGrain: { value: 0.03 }, uSeed: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform float uNear, uFar, uFocus, uAp, uGrain, uSeed; uniform vec2 uRes; varying vec2 vUv;
      float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
      void main(){
        float D = lin(texture2D(tDepth, vUv).r);
        float coc = clamp(abs(D - uFocus) / max(D, 0.5) * uAp, 0.0, 1.0) * 7.0;    // circle of confusion in px
        vec4 c = texture2D(tDiffuse, vUv);
        if (coc > 0.35) { vec3 acc = c.rgb; float wsum = 1.0;
          for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996; float r = sqrt(float(i) + 0.5) / 3.5;
            vec2 o = vec2(cos(a), sin(a)) * r * coc / uRes; acc += texture2D(tDiffuse, vUv + o).rgb; wsum += 1.0; }
          c.rgb = acc / wsum; }
        // grade: gentle S-curve, teal shadows / warm highlights, slight desat of greens
        vec3 x = c.rgb; float L = dot(x, vec3(0.2126, 0.7152, 0.0722));
        x = mix(vec3(L), x, 1.06);
        x += (vec3(-0.010, 0.004, 0.016) * (1.0 - smoothstep(0.0, 0.35, L))) + (vec3(0.022, 0.010, -0.012) * smoothstep(0.45, 1.0, L));
        x = x / (1.0 + 0.04 * x);
        vec2 q = vUv - 0.5; float vig = 1.0 - dot(q, q) * 0.55; x *= vig;
        x += (h(vUv * uRes) - 0.5) * uGrain * (0.6 + 0.4 * (1.0 - L));
        gl_FragColor = vec4(x, c.a); }`
  });
  composer.addPass(finalPass); composer.addPass(new OutputPass());
  POST.on = true;
}
export function renderFrame() {
  CROWD_U.uTime.value = POST.time != null ? POST.time : POST.frame / 30;
  GRASS_U.uCenter.value.set(ball.position.x, ball.position.z);
  if (!POST.on) { renderer.render(scene, camera); return; }
  if (POST.aperture > 0) { renderer.setRenderTarget(depthRT); renderer.render(scene, camera); renderer.setRenderTarget(null); }
  const u = finalPass.uniforms; u.uFocus.value = POST.focus; u.uAp.value = POST.aperture; u.uGrain.value = POST.grain; u.uSeed.value = (POST.frame++ % 97) * 1.37;
  u.uNear.value = camera.near; u.uFar.value = camera.far;
  composer.render();
}
