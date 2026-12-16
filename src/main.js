import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DEFAULTS, SCHEMA, mergeParams } from './params.js';
import { createPanel } from './panel.js';
const logoUrl = new URL('../assets/lacrim_logo.svg', import.meta.url).href;

// saved look: /params.json overrides the built-in defaults
const saved = mergeParams(DEFAULTS, await fetch(new URL('../params.json', import.meta.url)).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
const params = mergeParams(saved, {});

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 0, 19);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 10;
controls.maxDistance = 32;
controls.maxPolarAngle = Math.PI * 0.62;
controls.minPolarAngle = Math.PI * 0.38;
controls.minAzimuthAngle = -0.7;
controls.maxAzimuthAngle = 0.7;

// ------------------------------------------------------- studio environment
// A black room with a few hard light cards: this is what gives the ruby
// its sharp facet glints and the silver its long white reflections.
function buildEnvironment(neutral = false) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x020001);
  const card = (w, h, color, intensity, pos, look = new THREE.Vector3()) => {
    if (neutral) {
      // silver sees the same room, but with the red cards turned white-grey
      const c = new THREE.Color(color);
      if (c.r > 0.9 && c.g < 0.6) color = 0xcfd6e0;
    }
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.copy(pos);
    m.lookAt(look);
    env.add(m);
  };
  card(14, 3, 0xffffff, 7, new THREE.Vector3(-12, 10, 10));
  card(3, 14, 0xffffff, 5, new THREE.Vector3(14, 2, 8));
  card(10, 2, 0xffd9d9, 4, new THREE.Vector3(2, -11, 9));
  card(16, 5, 0xff1030, 4, new THREE.Vector3(-14, -4, -6));
  card(8, 8, 0xff2040, 3, new THREE.Vector3(10, 8, -12));
  card(6, 1.2, 0xffffff, 9, new THREE.Vector3(0, 14, -2));
  card(2, 10, 0xffffff, 5, new THREE.Vector3(-16, 0, 4));
  card(22, 16, 0xff1230, 1.9, new THREE.Vector3(0, 0, 16));
  card(5, 1.4, 0xffffff, 2.2, new THREE.Vector3(6, 6, 15));
  card(1.4, 9, 0xff8090, 2.5, new THREE.Vector3(-8, -1, 15));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.02).texture;
  pmrem.dispose();
  return tex;
}
scene.environment = buildEnvironment();
const neutralEnv = buildEnvironment(true);

// lights: a cold key from the top-left and red rim lights from behind
const key = new THREE.DirectionalLight(0xffffff, 1.0);
key.position.set(-6, 9, 10);
scene.add(key);
const rimA = new THREE.PointLight(0xff1a3a, 90, 40, 2);
rimA.position.set(-9, -3, -5);
scene.add(rimA);
const rimB = new THREE.PointLight(0xff0a2a, 80, 40, 2);
rimB.position.set(9, 5, -6);
scene.add(rimB);
const glow = new THREE.PointLight(0xff1a3a, 14, 14, 2);
glow.position.set(0, 0.2, -1.2);
scene.add(glow);

// ----------------------------------------------------------------- ruby
const rubyMat = new THREE.MeshPhysicalMaterial({
  color: 0x7d0016,
  metalness: 0.0,
  roughness: 0.07,
  ior: 1.77,
  transmission: 0.72,
  thickness: 2.6,
  attenuationColor: new THREE.Color(0xd0001c),
  attenuationDistance: 2.4,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  specularIntensity: 1,
  envMapIntensity: 1.8,
  emissive: new THREE.Color(0x2a0006),
  emissiveIntensity: 0.8,
  flatShading: true,
  side: THREE.DoubleSide,
});

const shardMat = rubyMat.clone();
shardMat.transmission = 0;
shardMat.transparent = true;
shardMat.opacity = 0.82;
shardMat.emissive = new THREE.Color(0x24000a);

// ---------------------------------------------------------------- heart
// Solid, puffy 3D heart: an icosphere is pushed onto the classic implicit
// heart surface (Taubin), jittered a little and flat-shaded, which gives
// the big cut-gem facets of the reference.
const HEART_S = 3.7;
function heartF(x, y, z) {
  // z is "up" in the formula, y is depth
  const a = x * x + 2.25 * y * y + z * z - 1;
  return a * a * a - x * x * z * z * z - 0.1125 * y * y * z * z * z;
}
function heartRadius(dx, dy, dz) {
  // direction is in world axes: X right, Y up, Z toward camera
  let lo = 0, hi = 2.2;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const f = heartF(dx * m, dz * m, dy * m);
    if (f < 0) lo = m; else hi = m;
  }
  return lo;
}

function makeHeartGeometry() {
  const ico = new THREE.IcosahedronGeometry(1, 3);
  const pos = ico.attributes.position;
  const jitter = new Map();
  const rnd = mulberry(5);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
    if (!jitter.has(key)) jitter.set(key, 0.96 + rnd() * 0.08);
    let r = heartRadius(v.x, v.y, v.z) * HEART_S * jitter.get(key);
    // deepen the cleft between the two lobes
    if (v.y > 0.15) r *= 1 - 0.32 * Math.exp(-Math.pow(v.x / 0.2, 2)) * Math.min(1, (v.y - 0.15) / 0.3);
    pos.setXYZ(i, v.x * r * 1.3, v.y * r * 1.08 + 0.2, v.z * r * 0.72);
  }
  return ico;
}

// Break the heart: faces join the nearest of N seeds, every cell is pushed
// out and tilted. In a band around the logo the front shell is removed, so
// the metal letters break out of the crystal from inside.
function shatter(geo, cells = 18) {
  const g = geo.toNonIndexed();
  const pos = g.attributes.position;
  const rnd = mulberry(11);
  const seeds = [];
  for (let i = 0; i < cells; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 3.8;
    seeds.push({
      c: new THREE.Vector3(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.95 + 0.4, (rnd() - 0.5) * 3),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.18)),
      d: 0.05 + rnd() * 0.32,
    });
  }
  const keep = [];
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cen = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    cen.set(0, 0, 0);
    for (let k = 0; k < 3; k++) { tri[k].fromBufferAttribute(pos, t + k); cen.add(tri[k]); }
    cen.multiplyScalar(1 / 3);
    // breakthrough band: jagged, wider on the sides where the logo pokes out
    const jag = Math.sin(cen.x * 3.1) * 0.35 + Math.sin(cen.x * 7.3 + 1.7) * 0.18;
    const band = 0.95 + jag + Math.abs(cen.x) * 0.12;
    if (cen.z > -0.2 && Math.abs(cen.y - 0.1) < band && Math.abs(cen.x) < 5.4) continue;
    let best = seeds[0], bd = Infinity;
    for (const s of seeds) { const d = s.c.distanceToSquared(cen); if (d < bd) { bd = d; best = s; } }
    const out = best.c.clone().setZ(0).normalize();
    // cells next to the band get blown outward away from the logo line
    const away = new THREE.Vector3(0, Math.sign(cen.y - 0.1) * Math.max(0, 1.6 - Math.abs(cen.y - 0.1)) * 0.22, 0);
    for (let k = 0; k < 3; k++) {
      tri[k].sub(best.c).applyQuaternion(best.q).add(best.c).addScaledVector(out, best.d).add(away);
      keep.push(tri[k].x, tri[k].y, tri[k].z);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  out.computeVertexNormals();
  return out;
}

const heartGroup = new THREE.Group();
const heartGeo = shatter(makeHeartGeometry());
const heart = new THREE.Mesh(heartGeo, rubyMat);
heartGroup.add(heart);
// bright facet edges: these are the sharp white-pink glints of the cut stone
const edges = new THREE.LineSegments(
  new THREE.EdgesGeometry(heartGeo, 14),
  new THREE.LineBasicMaterial({ color: 0xff7a90, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
);
heartGroup.add(edges);
scene.add(heartGroup);

// ---------------------------------------------------------------- helpers
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------- distance bands (blur)
// Everything that is not the heart or the logo is sorted into BANDS layers by
// its distance from the heart. Band 0 stays sharp and is drawn with the
// heart; bands 1..5 are drawn separately and get a gaussian blur that grows
// with the band, so the further a shard is from the heart, the softer it is.
const BANDS = 6;
const BAND_SCALE = [1, 0.5, 0.5, 0.25, 0.25, 0.25]; // render-target scale per band
const LAYER_SHARP = 10; // band 0 lives here, bands 1..5 on layers 1..5
const HEART_R = 3.6;
const layerOf = (band) => (band === 0 ? LAYER_SHARP : band);
function bandOf(p) {
  const B = params.blur;
  const d = Math.max(0, p.length() - HEART_R);
  const t = Math.min(1, Math.max(0, (d - B.start) / Math.max(0.01, B.range)));
  return Math.round(Math.pow(t, B.falloff) * (BANDS - 1));
}

// ---------------------------------------------------------------- shards
function shardGeometry(seed) {
  const r = mulberry(seed);
  const g = new THREE.OctahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) * (0.35 + r() * 0.2), p.getY(i) * (1.4 + r() * 1.3), p.getZ(i) * (0.2 + r() * 0.15));
  }
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  return ng;
}

const shardGroup = new THREE.Group();
scene.add(shardGroup);
let shards = [];
const shardGeos = [1, 2, 3, 4].map(shardGeometry);

function rebuildShards() {
  for (const s of shards) shardGroup.remove(s.m);
  shards = [];
  const P = params.shards;
  const rnd = mulberry(P.seed);
  const up = new THREE.Vector3(0, 1, 0);
  const total = P.count + P.nearCount;
  for (let i = 0; i < total; i++) {
    const near = i >= P.count; // a few huge shards close to the lens
    const m = new THREE.Mesh(shardGeos[i % shardGeos.length], shardMat);
    const a = rnd() * Math.PI * 2;
    const rad = near ? 6 + rnd() * 6 : P.spreadMin + rnd() * Math.max(0, P.spreadMax - P.spreadMin);
    const base = new THREE.Vector3(
      Math.cos(a) * rad * P.stretchX,
      Math.sin(a) * rad * P.stretchY,
      near ? 5 + rnd() * 6 : (rnd() - 0.5) * P.depth
    );
    const sz = near
      ? P.nearSizeMin + rnd() * (P.nearSizeMax - P.nearSizeMin)
      : P.sizeMin + Math.pow(rnd(), P.sizePower) * Math.max(0, P.sizeMax - P.sizeMin);
    m.scale.set(sz, sz * P.elongation, sz);
    // random orientation, optionally turned so the tip points away from the heart
    const qRand = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
    const dir = new THREE.Vector3(base.x, base.y, 0).normalize();
    if (rnd() < 0.5) dir.negate();
    const qAim = new THREE.Quaternion().setFromUnitVectors(up, dir);
    m.quaternion.copy(qRand).slerp(qAim, P.radialAlign);
    m.position.copy(base);
    m.layers.set(layerOf(bandOf(base)));
    shardGroup.add(m);
    shards.push({
      m, base,
      spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.5),
      w: 0.6 + rnd() * 0.8,
    });
  }
}

// ------------------------------------------------------------- dust cloud
const dustGroup = new THREE.Group();
scene.add(dustGroup);
let dustParts = [];
// one material per band: the band targets are smaller, so points get a matching size
const dustMats = BAND_SCALE.map(() =>
  new THREE.PointsMaterial({
    color: 0xff2a48, sizeAttenuation: true, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false,
  })
);
function rebuildDust() {
  for (const p of dustParts) { dustGroup.remove(p); p.geometry.dispose(); }
  dustParts = [];
  const D = params.dust;
  const rnd = mulberry(99);
  const buckets = Array.from({ length: BANDS }, () => []);
  const v = new THREE.Vector3();
  for (let i = 0; i < D.count; i++) {
    const a = rnd() * Math.PI * 2, r = 1 + Math.pow(rnd(), 0.7) * D.spread;
    const x = Math.cos(a) * r * 1.25, y = Math.sin(a) * r * 0.85, z = (rnd() - 0.5) * 10;
    buckets[bandOf(v.set(x, y, z))].push(x, y, z);
  }
  buckets.forEach((arr, b) => {
    if (!arr.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    dustMats[b].size = D.size * BAND_SCALE[b] * (b === 0 ? superSample() : 1);
    const pts = new THREE.Points(g, dustMats[b]);
    pts.layers.set(layerOf(b));
    dustGroup.add(pts);
    dustParts.push(pts);
  });
}

// ------------------------------------------------------------------ logo
// The SVG shapes are used 1:1 (fills + holes via SVGLoader) and extruded.
const silver = new THREE.MeshStandardMaterial({
  color: 0xbfc5cd,
  metalness: 1,
  roughness: 0.28,
  envMapIntensity: 0.9,
  envMap: neutralEnv,
});

const logo = new THREE.Group();
logo.position.set(0, 0.1, 0);
scene.add(logo);
const VB = { x: -308.658, y: 127.034, w: 2012.824, h: 608.227 };
let svgShapes = null;

function rebuildLogo() {
  if (!svgShapes) return;
  for (const c of [...logo.children]) {
    c.traverse((o) => o.geometry && o.geometry.dispose());
    logo.remove(c);
  }
  const L = params.logo;
  const k = L.width / VB.w;
  const inner = new THREE.Group();
  for (const shape of svgShapes) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: L.thickness,
      bevelEnabled: L.bevel > 0.01,
      bevelThickness: L.bevel * 1.8,
      bevelSize: L.bevel,
      bevelSegments: 3,
      curveSegments: 14,
    });
    inner.add(new THREE.Mesh(geo, silver));
  }
  // SVG is y-down: flip, centre on the viewBox, scale to world units
  inner.scale.set(k, -k, k);
  inner.position.set(-(VB.x + VB.w / 2) * k, (VB.y + VB.h / 2) * k, -(L.thickness / 2) * k);
  logo.add(inner);
}

new SVGLoader().load(logoUrl, (data) => {
  svgShapes = data.paths.flatMap((p) => SVGLoader.createShapes(p));
  rebuildLogo();
});

// ----------------------------------------------------- render targets
const rtOpts = { type: THREE.HalfFloatType };
let mainRT, compRT, dsRT, bandRT = [], tmpRT = [], blurredRT = [];
// supersample factor, limited by the GPU's max texture size
function superSample() {
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
  const cap = renderer.capabilities.maxTextureSize / Math.max(sz.x, sz.y, 1);
  return Math.max(1, Math.min(params.quality.supersample, cap));
}
function makeTargets() {
  for (const t of [mainRT, compRT, dsRT, ...bandRT, ...tmpRT, ...blurredRT]) t && t.dispose();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = Math.max(2, size.x), h = Math.max(2, size.y);
  const ss = superSample();
  const sw = Math.round(w * ss), sh = Math.round(h * ss);
  mainRT = new THREE.WebGLRenderTarget(sw, sh, { ...rtOpts, samples: 4 });
  compRT = new THREE.WebGLRenderTarget(sw, sh, rtOpts);
  dsRT = new THREE.WebGLRenderTarget(w, h, rtOpts);
  dsMaterial.uniforms.tIn.value = compRT.texture;
  dsMaterial.uniforms.outTexel.value.set(1 / w, 1 / h);
  bandRT = []; tmpRT = []; blurredRT = [];
  for (let b = 1; b < BANDS; b++) {
    const bw = Math.max(2, Math.round(w * BAND_SCALE[b])), bh = Math.max(2, Math.round(h * BAND_SCALE[b]));
    bandRT[b] = new THREE.WebGLRenderTarget(bw, bh, { ...rtOpts, samples: 4 });
    tmpRT[b] = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
    blurredRT[b] = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
  }
  compMaterial.uniforms.tMain.value = mainRT.texture;
  for (let b = 1; b < BANDS; b++) compMaterial.uniforms['tB' + b].value = blurredRT[b].texture;
  if (texturePass) texturePass.map = dsRT.texture;
}

const quadVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// separable gaussian on premultiplied RGBA (21 taps spanning +-3 sigma)
const blurMaterial = new THREE.ShaderMaterial({
  uniforms: { tIn: { value: null }, dir: { value: new THREE.Vector2() }, sigma: { value: 1 } },
  vertexShader: quadVert,
  fragmentShader: /* glsl */ `
    uniform sampler2D tIn; uniform vec2 dir; uniform float sigma; varying vec2 vUv;
    void main() {
      vec4 acc = vec4(0.0); float ws = 0.0;
      for (int i = -10; i <= 10; i++) {
        float x = float(i) * 0.3;
        float w = exp(-0.5 * x * x);
        acc += texture2D(tIn, vUv + dir * x * sigma) * w;
        ws += w;
      }
      gl_FragColor = acc / ws;
    }`,
  depthTest: false, depthWrite: false,
});
const blurQuad = new FullScreenQuad(blurMaterial);

// sharp layer + blurred bands, composited "over", far bands on top
const compUniforms = { tMain: { value: null } };
for (let b = 1; b < BANDS; b++) compUniforms['tB' + b] = { value: null };
const compMaterial = new THREE.ShaderMaterial({
  uniforms: compUniforms,
  vertexShader: quadVert,
  fragmentShader: /* glsl */ `
    uniform sampler2D tMain, tB1, tB2, tB3, tB4, tB5; varying vec2 vUv;
    void main() {
      vec4 o = texture2D(tMain, vUv);
      vec4 s;
      s = texture2D(tB1, vUv); o.rgb = o.rgb * (1.0 - s.a) + s.rgb;
      s = texture2D(tB2, vUv); o.rgb = o.rgb * (1.0 - s.a) + s.rgb;
      s = texture2D(tB3, vUv); o.rgb = o.rgb * (1.0 - s.a) + s.rgb;
      s = texture2D(tB4, vUv); o.rgb = o.rgb * (1.0 - s.a) + s.rgb;
      s = texture2D(tB5, vUv); o.rgb = o.rgb * (1.0 - s.a) + s.rgb;
      gl_FragColor = vec4(o.rgb, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const compQuad = new FullScreenQuad(compMaterial);

// bands are rendered with the heart and logo as invisible depth-only
// occluders, so shards behind the heart stay hidden
const occluderMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });

// "cinematic" downsample: supersampled frame -> screen size with a soft 4x4
// gaussian, each tap weighted by 1/(1+luma) so hot highlights (silver edges)
// cannot turn into stair-steps
const dsMaterial = new THREE.ShaderMaterial({
  uniforms: { tIn: { value: null }, outTexel: { value: new THREE.Vector2(1, 1) } },
  vertexShader: quadVert,
  fragmentShader: /* glsl */ `
    uniform sampler2D tIn; uniform vec2 outTexel; varying vec2 vUv;
    void main() {
      vec3 acc = vec3(0.0); float ws = 0.0;
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
        vec2 o = (vec2(float(i), float(j)) - 1.5) * 0.5;
        float w = exp(-dot(o, o) / (2.0 * 0.42 * 0.42));
        vec3 c = texture2D(tIn, vUv + o * outTexel).rgb;
        w /= 1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722));
        acc += c * w; ws += w;
      }
      gl_FragColor = vec4(acc / ws, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const dsQuad = new FullScreenQuad(dsMaterial);

const grainShader = {
  uniforms: { tDiffuse: { value: null }, amount: { value: 0.025 }, time: { value: 0 } },
  vertexShader: quadVert,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float amount, time; varying vec2 vUv;
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      float n = (h(vUv * 1731.0 + time) + h(vUv * 911.0 - time) - 1.0);
      c.rgb += n * amount * (0.35 + 1.2 * sqrt(l) * (1.0 - l)) ;
      gl_FragColor = c;
    }`,
};

// ----------------------------------------------------------- post-process
const composer = new EffectComposer(renderer);
let texturePass = null;
makeTargets();
texturePass = new TexturePass(compRT.texture);
composer.addPass(texturePass);
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.5, 0.95));
composer.addPass(new OutputPass());
composer.addPass(new SMAAPass(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio()));
const grainPass = new ShaderPass(grainShader);
composer.addPass(grainPass);

const _v2 = new THREE.Vector2();
const _c = new THREE.Color();
function renderFrame() {
  const bg = scene.background;
  const prevColor = renderer.getClearColor(_c).clone();
  const prevAlpha = renderer.getClearAlpha();

  // 1) heart + logo + sharp band
  camera.layers.set(0);
  camera.layers.enable(LAYER_SHARP);
  renderer.setRenderTarget(mainRT);
  renderer.clear(true, true, true);
  renderer.render(scene, camera);

  // 2) blurred bands
  const occ = [heart];
  logo.traverse((o) => o.isMesh && occ.push(o));
  for (const m of occ) { m.userData.mat = m.material; m.material = occluderMat; }
  edges.visible = false;
  scene.background = null;
  renderer.setClearColor(0x000000, 0);

  const H = renderer.getDrawingBufferSize(_v2).y;
  for (let b = 1; b < BANDS; b++) {
    camera.layers.set(b);
    camera.layers.enable(0);
    renderer.setRenderTarget(bandRT[b]);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);

    const sigma = params.blur.strength * 0.028 * (b / (BANDS - 1)) * H * 0.5 * BAND_SCALE[b];
    blurMaterial.uniforms.sigma.value = sigma;
    blurMaterial.uniforms.tIn.value = bandRT[b].texture;
    blurMaterial.uniforms.dir.value.set(1 / bandRT[b].width, 0);
    renderer.setRenderTarget(tmpRT[b]);
    blurQuad.render(renderer);
    blurMaterial.uniforms.tIn.value = tmpRT[b].texture;
    blurMaterial.uniforms.dir.value.set(0, 1 / bandRT[b].height);
    renderer.setRenderTarget(blurredRT[b]);
    blurQuad.render(renderer);
  }
  for (const m of occ) m.material = m.userData.mat;
  edges.visible = true;
  scene.background = bg;
  renderer.setClearColor(prevColor, prevAlpha);
  camera.layers.set(0);

  // 3) composite, then bloom + tone mapping
  renderer.setRenderTarget(compRT);
  compQuad.render(renderer);
  renderer.setRenderTarget(dsRT);
  dsQuad.render(renderer);
  renderer.setRenderTarget(null);
  grainPass.uniforms.amount.value = params.quality.grain;
  grainPass.uniforms.time.value = (performance.now() % 100000) * 0.001;
  composer.render();
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const mouse = new THREE.Vector2();
addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
});

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  heartGroup.rotation.y = Math.sin(time * 0.35) * 0.1 + mouse.x * 0.08;
  heartGroup.rotation.x = Math.sin(time * 0.27) * 0.04 - mouse.y * 0.05;
  const beat = 1 + Math.pow(Math.max(0, Math.sin(time * 2.1)), 12) * 0.018;
  heartGroup.scale.setScalar(beat);
  logo.rotation.y = heartGroup.rotation.y * 0.6;
  const sp = params.shards;
  for (const s of shards) {
    s.m.rotation.x += s.spin.x * sp.spin * dt;
    s.m.rotation.y += s.spin.y * sp.spin * dt;
    s.m.rotation.z += s.spin.z * sp.spin * dt;
    // orbit around the heart's axis: keeps the distance (and so the blur band) constant
    const ang = time * 0.03 * sp.orbit * s.w;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    s.m.position.set(s.base.x * ca - s.base.y * sa, s.base.x * sa + s.base.y * ca, s.base.z);
  }
  dustGroup.rotation.z = time * 0.01;
  glow.intensity = 12 + Math.pow(Math.max(0, Math.sin(time * 2.1)), 12) * 8;
  controls.update();
  renderFrame();
}
renderer.setAnimationLoop(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  makeTargets();
});

// ------------------------------------------------------------ controls
let logoTimer = 0;
function applyChange(section) {
  if (section === 'blur') { rebuildShards(); rebuildDust(); }
  else if (section === 'shards') rebuildShards();
  else if (section === 'dust') rebuildDust();
  else if (section === 'quality') { makeTargets(); rebuildDust(); }
  else if (section === 'logo') { clearTimeout(logoTimer); logoTimer = setTimeout(rebuildLogo, 120); }
}
rebuildShards();
rebuildDust();
const panel = createPanel({
  params, schema: SCHEMA, defaults: saved,
  onChange: (section) => applyChange(section),
  onReset: () => { rebuildShards(); rebuildDust(); rebuildLogo(); },
});

// test hook: lets headless runs render a single still without the live loop
window.__lacrim = {
  renderer, scene, camera, composer, params, panel,
  renderOnce: () => renderFrame(),
  stop: () => renderer.setAnimationLoop(null),
  set: (s, k, v) => { params[s][k] = v; applyChange(s); },
};
