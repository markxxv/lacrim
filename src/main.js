import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const logoUrl = new URL('../assets/lacrim_logo.svg', import.meta.url).href;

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

// ---------------------------------------------------------------- shards
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
const shards = [];
(function makeShards() {
  const rnd = mulberry(42);
  const geos = [1, 2, 3, 4].map(shardGeometry);
  for (let i = 0; i < 130; i++) {
    const near = i < 10; // a few huge out-of-focus shards close to the lens
    const m = new THREE.Mesh(geos[i % geos.length], shardMat);
    const a = rnd() * Math.PI * 2;
    const rad = near ? 6 + rnd() * 6 : 3.2 + rnd() * 9;
    m.position.set(Math.cos(a) * rad * 1.3, Math.sin(a) * rad * 0.85, near ? 5 + rnd() * 6 : (rnd() - 0.5) * 8);
    const s = near ? 0.9 + rnd() * 0.9 : 0.08 + Math.pow(rnd(), 2.2) * 0.55;
    m.scale.setScalar(s);
    m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    shardGroup.add(m);
    shards.push({ m, spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.5), drift: new THREE.Vector3(m.position.x, m.position.y, 0).normalize().multiplyScalar(0.05 + rnd() * 0.1) });
  }
})();

// ------------------------------------------------------------- dust cloud
const dust = (function () {
  const n = 2600, rnd = mulberry(99);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, r = 1 + Math.pow(rnd(), 0.7) * 11;
    pos[i * 3] = Math.cos(a) * r * 1.25;
    pos[i * 3 + 1] = Math.sin(a) * r * 0.85;
    pos[i * 3 + 2] = (rnd() - 0.5) * 10;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xff2a48, size: 0.045, sizeAttenuation: true, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const pts = new THREE.Points(g, mat);
  scene.add(pts);
  return pts;
})();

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
scene.add(logo);

new SVGLoader().load(logoUrl, (data) => {
  const VB = { x: -308.658, y: 127.034, w: 2012.824, h: 608.227 };
  const targetW = 8.6;
  const k = targetW / VB.w;
  const inner = new THREE.Group();
  for (const path of data.paths) {
    for (const shape of SVGLoader.createShapes(path)) {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 150,
        bevelEnabled: true,
        bevelThickness: 9,
        bevelSize: 5,
        bevelSegments: 3,
        curveSegments: 14,
      });
      inner.add(new THREE.Mesh(geo, silver));
    }
  }
  // SVG is y-down: flip, centre on the viewBox, scale to world units
  inner.scale.set(k, -k, k);
  inner.position.set(-(VB.x + VB.w / 2) * k, (VB.y + VB.h / 2) * k, -75 * k);
  logo.add(inner);
  logo.position.set(0, 0.1, 0);
});

// ----------------------------------------------------------- lens blur (DoF)
// Thin-lens circle of confusion + gather bokeh. Defaults mimic a fast 50 mm
// prime wide open (f/1.4, Zeiss-like: round, smooth discs, slight cat-eye
// towards the corners). Try ?f=2.8 or ?f=8 in the URL to stop it down.
const FSTOP = Math.min(16, Math.max(1, parseFloat(new URLSearchParams(location.search).get('f')) || 1.4));

const dofMaterial = new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: null },
    tDepth: { value: null },
    res: { value: new THREE.Vector2(1, 1) },
    near: { value: camera.near },
    far: { value: camera.far },
    focus: { value: 19 },
    fstop: { value: FSTOP },
    maxCoc: { value: 0.085 }, // as a fraction of image height
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    #define SAMPLES 160
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform vec2 res;
    uniform float near, far, focus, fstop, maxCoc;
    varying vec2 vUv;

    float linZ(vec2 uv) {
      return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far);
    }
    // thin lens: coc ~ (1/N) * |z - focus| / z   (fraction of image height)
    float cocOf(float z) {
      return min(maxCoc, (0.075 / fstop) * abs(z - focus) / z);
    }
    float ign(vec2 p) { // interleaved gradient noise, hides the sample pattern
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    void main() {
      float H = res.y;
      vec3 c0 = texture2D(tColor, vUv).rgb;
      float z0 = linZ(vUv);
      float coc0 = cocOf(z0) * H;

      float R = maxCoc * H;
      vec2 uvc = vUv - 0.5;
      vec2 rd = normalize(uvc * res + 1e-4);          // radial direction (px space)
      vec2 tg = vec2(-rd.y, rd.x);
      float edge = smoothstep(0.25, 1.0, length(uvc * vec2(res.x / res.y, 1.0)));
      float catEye = 1.0 - 0.45 * edge;               // barrel clips the disc sideways

      float w0 = 1.0 / max(coc0 * coc0, 1.0);
      vec3 acc = c0 * w0;
      float wsum = w0;
      float rot = ign(gl_FragCoord.xy) * 6.2831853;

      for (int i = 0; i < SAMPLES; i++) {
        float fi = float(i);
        float r = sqrt((fi + 0.5) / float(SAMPLES)) * R;
        float a = fi * 2.39996323 + rot;
        vec2 o = vec2(cos(a), sin(a)) * r;
        vec2 oc = rd * dot(o, rd) + tg * dot(o, tg) * catEye;
        vec2 suv = vUv + oc / res;
        vec3 cs = texture2D(tColor, suv).rgb;
        float zs = linZ(suv);
        float cocS = cocOf(zs) * H;
        // a sample behind the centre pixel must not smear over it
        if (zs > z0) cocS = min(cocS, coc0 + 1.5);
        float w = clamp(cocS - r + 0.5, 0.0, 1.0) / max(cocS * cocS, 1.0);
        float lum = dot(cs, vec3(0.2126, 0.7152, 0.0722));
        float hi = smoothstep(0.9, 3.5, lum);
        // bright highlights become discs, with a faint brighter rim
        w *= 1.0 + 5.0 * hi + 0.6 * hi * smoothstep(0.7, 1.0, r / max(cocS, 1.0));
        acc += cs * w;
        wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, 1.0);
    }
  `,
  depthTest: false,
  depthWrite: false,
});
const dofQuad = new FullScreenQuad(dofMaterial);

function makeTargets() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = Math.max(1, size.x), h = Math.max(1, size.y);
  const depth = new THREE.DepthTexture(w, h);
  depth.type = THREE.UnsignedIntType;
  const sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: depth, samples: 4 });
  const dofRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
  return { sceneRT, dofRT };
}
let { sceneRT, dofRT } = makeTargets();
dofMaterial.uniforms.tColor.value = sceneRT.texture;
dofMaterial.uniforms.tDepth.value = sceneRT.depthTexture;
dofMaterial.uniforms.res.value.set(sceneRT.width, sceneRT.height);

// ----------------------------------------------------------- post-process
const composer = new EffectComposer(renderer);
const texturePass = new TexturePass(dofRT.texture);
composer.addPass(texturePass);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.5, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function renderFrame() {
  // 1) scene -> HDR target with depth
  renderer.setRenderTarget(sceneRT);
  renderer.clear();
  renderer.render(scene, camera);
  // 2) lens blur, focused on the logo (the origin)
  dofMaterial.uniforms.focus.value = camera.position.length();
  renderer.setRenderTarget(dofRT);
  dofQuad.render(renderer);
  renderer.setRenderTarget(null);
  // 3) bloom + tone mapping
  composer.render();
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const mouse = new THREE.Vector2();
addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
});

function frame(t) {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  heartGroup.rotation.y = Math.sin(time * 0.35) * 0.1 + mouse.x * 0.08;
  heartGroup.rotation.x = Math.sin(time * 0.27) * 0.04 - mouse.y * 0.05;
  const beat = 1 + Math.pow(Math.max(0, Math.sin(time * 2.1)), 12) * 0.018;
  heartGroup.scale.setScalar(beat);
  logo.rotation.y = heartGroup.rotation.y * 0.6;
  for (const s of shards) {
    s.m.rotation.x += s.spin.x * dt;
    s.m.rotation.y += s.spin.y * dt;
    s.m.rotation.z += s.spin.z * dt;
    s.m.position.addScaledVector(s.drift, dt);
    if (s.m.position.length() > 22) s.m.position.multiplyScalar(0.25);
  }
  dust.rotation.z = time * 0.01;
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
  sceneRT.dispose(); dofRT.dispose();
  ({ sceneRT, dofRT } = makeTargets());
  dofMaterial.uniforms.tColor.value = sceneRT.texture;
  dofMaterial.uniforms.tDepth.value = sceneRT.depthTexture;
  dofMaterial.uniforms.res.value.set(sceneRT.width, sceneRT.height);
  texturePass.map = dofRT.texture;
  texturePass.uniforms.tDiffuse.value = dofRT.texture;
});

// test hook: lets headless runs render a single still without the live loop
window.__lacrim = { renderer, scene, camera, composer, renderOnce: () => renderFrame(), stop: () => renderer.setAnimationLoop(null) };
