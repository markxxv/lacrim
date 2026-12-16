import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import logoUrl from '../assets/lacrim_logo.svg?url';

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
  card(5, 1.4, 0xffffff, 8, new THREE.Vector3(6, 6, 15));
  card(1.4, 9, 0xff8090, 7, new THREE.Vector3(-8, -1, 15));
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
const glow = new THREE.PointLight(0xff2244, 0, 20, 2);
glow.position.set(0, 0, 1.5);
scene.add(glow);

// ----------------------------------------------------------------- ruby
const rubyMat = new THREE.MeshPhysicalMaterial({
  color: 0x92001a,
  metalness: 0.0,
  roughness: 0.04,
  ior: 1.77,
  transmission: 0.55,
  thickness: 1.6,
  attenuationColor: new THREE.Color(0xff0a2a),
  attenuationDistance: 1.4,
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
function heartShape(s = 1) {
  const sh = new THREE.Shape();
  // classic bezier heart, centred on (0,0), ~ 8*s wide
  sh.moveTo(0, -4.1 * s);
  sh.bezierCurveTo(-1.2 * s, -3.0 * s, -4.1 * s, -1.2 * s, -4.1 * s, 1.15 * s);
  sh.bezierCurveTo(-4.1 * s, 3.05 * s, -2.7 * s, 4.05 * s, -1.65 * s, 4.05 * s);
  sh.bezierCurveTo(-0.7 * s, 4.05 * s, -0.1 * s, 3.45 * s, 0, 2.7 * s);
  sh.bezierCurveTo(0.1 * s, 3.45 * s, 0.7 * s, 4.05 * s, 1.65 * s, 4.05 * s);
  sh.bezierCurveTo(2.7 * s, 4.05 * s, 4.1 * s, 3.05 * s, 4.1 * s, 1.15 * s);
  sh.bezierCurveTo(4.1 * s, -1.2 * s, 1.2 * s, -3.0 * s, 0, -4.1 * s);
  return sh;
}

function makeHeartGeometry() {
  const outer = heartShape(1);
  const inner = heartShape(0.7);
  const hole = new THREE.Path(inner.getPoints(12).reverse().map((p) => new THREE.Vector2(p.x, p.y + 0.18)));
  outer.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(outer, {
    depth: 0.8,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.38,
    bevelSegments: 3,
    curveSegments: 5,
  });
  g.translate(0, 0, -0.55);
  return g;
}

// Shatter: every triangle joins the nearest of N random seeds, and each seed
// cell is pushed outward and tilted a little — that produces the big
// broken-glass plates of the heart.
function shatter(geo, cells = 16, push = 0.55) {
  const g = geo.toNonIndexed();
  const pos = g.attributes.position;
  const rnd = mulberry(7);
  const seeds = [];
  for (let i = 0; i < cells; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 4.2;
    seeds.push({
      c: new THREE.Vector3(Math.cos(a) * r * 1.05, Math.sin(a) * r * 0.95 + 0.4, (rnd() - 0.5) * 0.6),
      q: new THREE.Quaternion().setFromEuler(
        new THREE.Euler((rnd() - 0.5) * 0.32, (rnd() - 0.5) * 0.32, (rnd() - 0.5) * 0.22)
      ),
      d: 0.15 + rnd() * push,
    });
  }
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cen = new THREE.Vector3();
  for (let t = 0; t < pos.count; t += 3) {
    cen.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      tri[k].fromBufferAttribute(pos, t + k);
      cen.add(tri[k]);
    }
    cen.multiplyScalar(1 / 3);
    let best = seeds[0], bd = Infinity;
    for (const s of seeds) {
      const d = s.c.distanceToSquared(cen);
      if (d < bd) { bd = d; best = s; }
    }
    const out = best.c.clone().setZ(0).normalize();
    for (let k = 0; k < 3; k++) {
      tri[k].sub(best.c).applyQuaternion(best.q).add(best.c).addScaledVector(out, best.d);
      pos.setXYZ(t + k, tri[k].x, tri[k].y, tri[k].z);
    }
  }
  g.computeVertexNormals();
  return g;
}

const heartGroup = new THREE.Group();
const heart = new THREE.Mesh(shatter(makeHeartGeometry(), 24, 0.5), rubyMat);
heartGroup.add(heart);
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
  const targetW = 7.2;
  const k = targetW / VB.w;
  const inner = new THREE.Group();
  for (const path of data.paths) {
    for (const shape of SVGLoader.createShapes(path)) {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 40,
        bevelEnabled: true,
        bevelThickness: 5,
        bevelSize: 3.5,
        bevelSegments: 3,
        curveSegments: 14,
      });
      inner.add(new THREE.Mesh(geo, silver));
    }
  }
  // SVG is y-down: flip, centre on the viewBox, scale to world units
  inner.scale.set(k, -k, k);
  inner.position.set(-(VB.x + VB.w / 2) * k, (VB.y + VB.h / 2) * k, -20 * k);
  logo.add(inner);
  logo.position.set(0, 0.15, 1.5);
});

// ----------------------------------------------------------- post-process
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 19, aperture: 0.00009, maxblur: 0.014 });
composer.addPass(bokeh);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.5, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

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
  glow.intensity = 0;
  controls.update();
  composer.render();
}
renderer.setAnimationLoop(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// test hook: lets headless runs render a single still without the live loop
window.__lacrim = { renderer, scene, camera, composer, renderOnce: () => composer.render(), stop: () => renderer.setAnimationLoop(null) };
