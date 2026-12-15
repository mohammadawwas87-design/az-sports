// AZ SPORT — 3D tactical replay engine (three.js + Mixamo "Shannon" Ch38)
import * as THREE from 'three';
import { FBXLoader } from './lib/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from './lib/jsm/utils/SkeletonUtils.js';

export const W = 1920, H = 1080;
export const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1410);
scene.fog = new THREE.Fog(0x0e1a14, 70, 160);
export const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 400);

// ---------- light: Lusail, 13:00 local, high sun ----------
const hemi = new THREE.HemisphereLight(0xdfe9ff, 0x2a4a22, 0.75); scene.add(hemi);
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
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X(s * 41.5), Z(0), 0.16 * sx, 0.16 * sy, 0, 0, 7); g.fill();
    const a0 = Math.acos(5.5 / 9.15); g.beginPath();
    if (s > 0) g.ellipse(X(41.5), Z(0), 9.15 * sx, 9.15 * sy, 0, Math.PI - a0, Math.PI + a0); else g.ellipse(X(-41.5), Z(0), 9.15 * sx, 9.15 * sy, 0, -a0, a0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 16; t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 78), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.receiveShadow = true; scene.add(m);
}
lineLayer();
// mowing stripes come from the painted canvas (multiply)
pitchMat.onBeforeCompile = (sh) => {
  sh.uniforms.uPaint = { value: lineTex };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPUv = uv;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPaint; varying vec2 vPUv;')
    .replace('#include <map_fragment>', '#include <map_fragment>\n float st = texture2D(uPaint, vPUv).g; diffuseColor.rgb *= mix(0.84, 1.04, step(0.9, st) );');
};

// ---------- surroundings: dark track + crowd ring ----------
const apron = new THREE.Mesh(new THREE.PlaneGeometry(240, 200), new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1 }));
apron.rotation.x = -Math.PI / 2; apron.position.y = -0.01; apron.receiveShadow = true; scene.add(apron);
const crowdTex = tex('assets/crowd.jpg'); crowdTex.wrapS = THREE.RepeatWrapping; crowdTex.wrapT = THREE.RepeatWrapping; crowdTex.repeat.set(10, 2.2);
const stand = new THREE.Mesh(new THREE.CylinderGeometry(105, 78, 40, 128, 1, true), new THREE.MeshBasicMaterial({ map: crowdTex, side: THREE.BackSide, color: 0x7d857f, fog: true }));
stand.scale.set(1, 1, 0.72); stand.position.set(0, 14, 0); scene.add(stand);
const roof = new THREE.Mesh(new THREE.CylinderGeometry(96, 96, 2, 96, 1, true), new THREE.MeshBasicMaterial({ color: 0x0a0d0c, side: THREE.BackSide }));
roof.scale.set(1, 1, 0.72); roof.position.y = 32; scene.add(roof);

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
export const ball = new THREE.Mesh(ballGeo(), new THREE.MeshStandardMaterial({ map: ballMap, roughness: 0.35, metalness: 0.0, emissive: 0xffffff, emissiveMap: ballMap, emissiveIntensity: 0.18 }));
ball.castShadow = true; scene.add(ball);

// ---------- characters ----------
const loader = new FBXLoader();
let BASE = null; export const CLIPS = {};
export async function loadAssets(clipFiles) {
  BASE = await loader.loadAsync('mixamo/Ch38_nonPBR.fbx');
  for (const [k, f] of Object.entries(clipFiles)) {
    const o = await loader.loadAsync('mixamo/' + f); const clip = o.animations[0]; clip.name = k;
    // in-place: pin hips X/Z to the first frame (we drive root motion ourselves)
    for (const tr of clip.tracks) if (/Hips\.position$/.test(tr.name)) { const v = tr.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } }
    CLIPS[k] = clip;
  }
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
const C = (a) => new THREE.Color(a[0] / 255, a[1] / 255, a[2] / 255).convertSRGBToLinear();
export function makePlayer(kit, pl) {
  const o = SkeletonUtils.clone(BASE); o.scale.setScalar(0.01);
  o.traverse(m => {
    if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    const src = Array.isArray(m.material) ? m.material[0] : m.material; const mat = src.clone(); m.material = mat;
    const part = m.name.replace('Ch38_', '');
    if (part === 'Shirt' || part === 'Shorts' || part === 'Socks') {
      const base = part === 'Shirt' ? kit.shirt : part === 'Shorts' ? kit.shorts : kit.socks;
      const stripe = part === 'Shirt' && kit.stripe ? kit.stripe : null;
      m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox;
      mat.color.set(0xffffff);
      const key = 'kit_' + part + '_' + Math.random().toString(36).slice(2); mat.customProgramCacheKey = () => key;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uIsShirt: { value: part === 'Shirt' ? 1 : 0 }, uCollar: { value: C(kit.collar || base) }, uSkin: { value: C(pl.skin || [200, 160, 130]) },
          uName: { value: part === 'Shirt' && pl.name ? nameTexture(pl.name) : null }, uHasName: { value: part === 'Shirt' && pl.name && !pl.front ? 1 : 0 },
          uBase: { value: C(base) }, uStripe: { value: stripe ? C(stripe) : C(base) }, uHasStripe: { value: stripe ? 1 : 0 },
          uNum: { value: part === 'Shirt' && pl.no ? numberTexture(pl.no) : null }, uHasNum: { value: part === 'Shirt' && pl.no && !pl.front ? 1 : 0 }, uNumCol: { value: C(kit.numcol || [20, 20, 20]) },
          uBmin: { value: bb.min }, uBmax: { value: bb.max } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vObj; uniform vec3 uBase,uStripe,uNumCol,uBmin,uBmax,uCollar,uSkin; uniform float uHasStripe,uHasNum,uIsShirt,uHasName; uniform sampler2D uNum,uName;`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          float lum = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114)); lum = clamp(pow(lum/0.82, 1.15), 0.0, 1.25); lum = max(lum, 0.74);
          vec3 kc = uBase;
          if (uHasStripe > 0.5) { float s = step(0.5, fract((vObj.x + 3.75) / 15.0)); if (abs(vObj.x) > 19.0) s = step(0.5, fract((vObj.y + 2.0) / 15.0)) * 0.0 + step(0.5, fract((vObj.z + 20.0) / 15.0)); kc = mix(uBase, uStripe, s); }
          if (uHasNum > 0.5 && vObj.z < -3.0 && abs(vObj.x) < 16.0) {
            vec2 q = vec2(1.0 - (vObj.x + 11.0) / 22.0, (vObj.y - 106.0) / 32.0);
            if (q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0) { float a = texture2D(uNum, q).a; kc = mix(kc, uNumCol, a); } }
          if (uHasName > 0.5 && vObj.z < -3.0 && abs(vObj.x) < 16.0) {
            vec2 q = vec2(1.0 - (vObj.x + 13.0) / 26.0, (vObj.y - 139.0) / 7.5);
            if (q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0) { float a = texture2D(uName, q).a; kc = mix(kc, uNumCol, a); } }
          if (uIsShirt > 0.5) {
            float ax = abs(vObj.x);
            if (vObj.y > 147.5 && ax < 11.0) kc = uCollar;                       // collar
            if (ax > 38.0 && ax < 40.5) kc = uCollar;                            // sleeve cuff
            if (ax >= 40.5) { kc = uSkin; lum = max(lum, 0.85); }               // short sleeves: forearm is skin
          }
          diffuseColor.rgb = kc * lum;`);
      };
    } else if (part === 'Body') { mat.color = C(pl.skinTint || [255, 255, 255]); }
    else if (part === 'Hair') { mat.color = C(pl.hairTint || [255, 255, 255]); }
    mat.needsUpdate = true;
  });
  const mixer = new THREE.AnimationMixer(o); const acts = {};
  for (const [k, c] of Object.entries(CLIPS)) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); acts[k] = a; }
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
