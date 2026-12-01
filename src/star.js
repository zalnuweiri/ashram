import * as THREE from 'three';
import { N, C, starCells } from './star-chart.js';

export { starSvg } from './star-chart.js';

/*
 * The tatreez eight-point star, rebuilt as real geometry.
 *
 * Same cell grid as the pixel medallion: a 29×29 cross-stitch chart where
 * the star is a diamond (Manhattan ≤ 13) joined to a square (Chebyshev ≤ 9),
 * coloured in concentric rings from the centre out. Every stitch is its own
 * solid pixel block, domed tall at the centre. Seen straight
 * on it is the flat medallion; turned, it is a relief that can come apart ring
 * by ring like an exploded diagram and stitch itself back together.
 *
 * The engine (target/cur easing, pointer spring, pulse, sweep, dive, anchors)
 * follows the OttOnomi mark so it moves on the page the same way.
 */

THREE.ColorManagement.enabled = false; // palette hex values go straight to the screen

const S = 1 / N; // stitch pitch: the whole star is 1 unit across
const CELL = S * 0.86; // the same pixel-to-gap ratio as the flat medallion
const INTRO_DUR = 0.42;



const vertexShader = /* glsl */ `
  attribute float aRing;
  varying vec3 vN;
  varying vec3 vLocalN;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vRing;
  varying vec4 vClip;
  void main() {
    mat4 m = modelMatrix * instanceMatrix;
    vN = normalize(mat3(m) * normal);
    vLocalN = normal;
    vUv = uv;
    vCol = instanceColor;
    vRing = aRing;
    vec4 p = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
    vClip = p;
    gl_Position = p;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uSweep, uGlow;
  varying vec3 vN;
  varying vec3 vLocalN;
  varying vec2 vUv;
  varying vec3 vCol;
  varying float vRing;
  varying vec4 vClip;
  void main() {
    vec3 n = normalize(vN);
    vec3 col = vCol;

    // Each stitch is a solid pixel: flat colour on the face
    if (vLocalN.z > 0.5) {
      col *= 0.97 + 0.03 * (1.0 - length(vUv - 0.5));
    } else {
      // sides fall into shadow so the relief reads in motion
      float side = 0.34 + 0.22 * max(dot(n, normalize(vec3(-0.4, 0.7, 0.2))), 0.0);
      col *= side;
    }

    // soft key light
    float lit = 0.8 + 0.2 * max(dot(n, normalize(vec3(0.3, 0.55, 0.78))), 0.0);
    col *= lit;

    vec2 s = vClip.xy / vClip.w;
    float band = s.x * 0.55 + s.y * 0.45;
    float sweep = smoothstep(0.22, 0.0, abs(band - uSweep));
    col += vec3(1.0, 0.86, 0.66) * sweep * 0.3;
    col += vec3(1.0, 0.55, 0.4) * uGlow * 0.2 * step(vRing, 1.5);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createStar(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 0.0006, 60);
  const FOV_SCALE = 2 * Math.tan(THREE.MathUtils.degToRad(10));

  const root = new THREE.Group(); // pointer/scroll orientation
  scene.add(root);

  /* ---------- the stitches ---------- */
  const chart = starCells();
  const geo = new THREE.BoxGeometry(CELL, CELL, 1);
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uSweep: { value: -3 }, uGlow: { value: 0 } },
  });
  const mesh = new THREE.InstancedMesh(geo, material, chart.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const ringAttr = new Float32Array(chart.length);

  const cells = chart.map((c, i) => {
    const base = new THREE.Vector3((c.x - C) * S, -(c.y - C) * S, 0);
    const depth = (0.5 + (1 - Math.min(c.m, 16) / 16) * 1.9) * S * 0.62; // domed relief
    const out = base.clone().setZ(0);
    if (out.lengthSq() < 1e-8) out.set(0, 0, 1);
    out.normalize();
    // fly-in direction: outward from the chart, thrown toward the viewer
    const fly = new THREE.Vector3(out.x + (Math.random() - 0.5) * 0.9, out.y + (Math.random() - 0.5) * 0.9, 0.4 + Math.random() * 1.4).normalize();
    mesh.setColorAt(i, new THREE.Color(...c.color));
    ringAttr[i] = c.ring;
    return {
      base, depth, out, fly,
      ring: c.ring, m: c.m,
      core: c.ring <= 1,
      spinAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      // the centre is stitched first, then the rings work outward
      // (every stitch lands by intro.t = 1: delay + INTRO_DUR ≤ 1)
      delay: c.ring <= 1 ? Math.random() * 0.06 : 0.12 + (c.ring / 7) * 0.3 + Math.random() * 0.14,
      pos: new THREE.Vector3(),
    };
  });
  geo.setAttribute('aRing', new THREE.InstancedBufferAttribute(ringAttr, 1));
  root.add(mesh);

  const centreIndex = cells.findIndex((c) => c.m === 0);
  const topIndex = cells.findIndex((c) => c.base.x === 0 && c.m === 13 && c.base.y > 0);
  const ringIndex = cells.findIndex((c) => Math.round(c.base.x / S) === 5 && Math.round(c.base.y / S) === -4);

  /* ---------- loose thread: slow drifting points ---------- */
  const COUNT = 520;
  const pos = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const r = 1.4 + Math.random() * 3.2;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    const warm = Math.random() < 0.3;
    colors.set(warm ? [0.77, 0.18, 0.16] : [0.55, 0.52, 0.46], i * 3);
  }
  const fieldGeo = new THREE.BufferGeometry();
  fieldGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fieldGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const fieldMat = new THREE.PointsMaterial({ size: 0.012, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
  const field = new THREE.Points(fieldGeo, fieldMat);
  scene.add(field);

  /* ---------- state ---------- */
  // `target` is written by the page every frame; `cur` eases toward it.
  const defaults = { explode: 0, spin: 0, tilt: 0, size: 0.4, shiftX: 0, shiftY: 0.1, coreForward: 0, dive: 0, field: 1 };
  const target = { ...defaults };
  const cur = { ...defaults };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, enabled: true };
  const intro = { t: 0 };
  let pulse = 0, pulseTarget = 0;
  let sweep = -3;
  let width = 1, height = 1;
  let reduced = false;
  let time = 0;

  const qTmp = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();
  const qCell = new THREE.Quaternion();
  const AX = new THREE.Vector3(1, 0, 0);
  const AY = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3();
  const v = new THREE.Vector3();
  const m4 = new THREE.Matrix4();

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();

  function cameraDistance(size) {
    const dH = 1 / (size * FOV_SCALE);
    const dW = 1 / (size * 1.25 * FOV_SCALE * camera.aspect);
    return Math.max(dH, dW);
  }

  function update(dt) {
    time += dt;
    const k = reduced ? 1 : 1 - Math.pow(0.0009, dt); // frame-rate independent ease
    for (const key in cur) cur[key] = lerp(cur[key], target[key], k);

    // Pointer: capped tilt with a light spring
    const stiffness = 90, damping = 14;
    pointer.vx += ((pointer.tx - pointer.x) * stiffness - pointer.vx * damping) * dt;
    pointer.vy += ((pointer.ty - pointer.y) * stiffness - pointer.vy * damping) * dt;
    pointer.x += pointer.vx * dt;
    pointer.y += pointer.vy * dt;

    pulse = lerp(pulse, pulseTarget, 1 - Math.pow(0.004, dt));

    // Orientation: tilt around screen x, pointer yaw, spin around y
    const idle = reduced ? 0 : Math.sin(time * 0.6) * 0.025;
    const pX = pointer.enabled ? pointer.y : 0;
    const pY = pointer.enabled ? pointer.x : 0;
    qOut.setFromAxisAngle(AX, cur.tilt + pX * 0.3 + idle);
    qTmp.setFromAxisAngle(AY, pY * 0.36 + cur.spin);
    qOut.multiply(qTmp);
    root.quaternion.copy(qOut);

    // Stitches
    const explode = Math.max(cur.explode, easeInOut(clamp01(pulse)));
    const ripple = reduced ? 0 : 1;
    let coreFront = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const p = clamp01((intro.t - c.delay) / INTRO_DUR);
      const introE = easeOutExpo(p);
      const away = 1 - introE;

      // front faces share one plane, so face-on the chart reads as a crisp grid;
      // the dome is in the depth behind it, seen when the star turns
      c.pos.copy(c.base);
      c.pos.z = -c.depth / 2;
      // exploded diagram: the rings lift off the cloth in clean steps; the whole
      // chart opens out evenly so every row and column stays aligned
      const lift = (7 - c.ring) / 7;
      c.pos.x *= 1 + explode * 0.16;
      c.pos.y *= 1 + explode * 0.16;
      c.pos.z += explode * lift * 0.34;
      if (c.core) c.pos.z += explode * 0.1 + cur.coreForward;
      // the cloth breathes: a slow ripple out from the centre
      c.pos.z += Math.sin(time * 1.4 - c.m * 0.4) * S * 0.16 * ripple * (1 - cur.dive);
      // thrown in from outside the frame on the way in
      c.pos.addScaledVector(c.fly, away * 2.4);

      qCell.setFromAxisAngle(c.spinAxis, away * 2.4);
      const sc = Math.max(0.0001, c.core ? introE : 1);
      one.set(sc, sc, c.depth * sc);
      m4.compose(c.pos, qCell, one);
      mesh.setMatrixAt(i, m4);
      if (c.core) coreFront = Math.max(coreFront, c.pos.z + c.depth / 2);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.uniforms.uSweep.value = sweep;
    material.uniforms.uGlow.value = explode * 0.6;

    // Camera straight on, with a dive into the first stitch at the centre
    const D = cameraDistance(cur.size);
    const diveEnd = coreFront + S * 0.06;
    const dist = lerp(D, diveEnd, easeInOut(clamp01(cur.dive)));
    camera.position.set(0, 0, dist);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(width, height, -cur.shiftX * width, cur.shiftY * height * (1 - cur.dive), width, height);

    field.rotation.y = time * 0.02;
    field.rotation.x = Math.sin(time * 0.1) * 0.05;
    field.scale.setScalar(1 + cur.explode * 0.25 + cur.dive * 0.6);
    fieldMat.opacity = 0.5 * cur.field;
  }

  function render(dt) {
    update(dt);
    renderer.render(scene, camera);
  }

  /** Screen-space anchors for DOM callouts (CSS pixels). */
  function anchors() {
    root.updateMatrixWorld();
    const project = (i, oy = 0) => {
      v.copy(cells[i].pos);
      v.y += oy;
      v.z += cells[i].depth / 2;
      v.applyMatrix4(root.matrixWorld).project(camera);
      return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height };
    };
    v.set(0, 0, 0).project(camera);
    const center = { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height };
    return { top: project(topIndex, S * 0.5), core: project(centreIndex), ring: project(ringIndex), center };
  }

  const raycaster = new THREE.Raycaster();
  function hit(clientX, clientY) {
    raycaster.setFromCamera(new THREE.Vector2((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1), camera);
    return raycaster.intersectObject(mesh, false).length > 0;
  }

  return {
    target, intro,
    render, resize, anchors, hit,
    setPointer(nx, ny) { pointer.tx = nx; pointer.ty = ny; },
    setPointerEnabled(on) { pointer.enabled = on; if (!on) { pointer.tx = 0; pointer.ty = 0; } },
    setReduced(r) { reduced = r; },
    setPulse(on) { pulseTarget = on ? 1 : 0; },
    get pulseOn() { return pulseTarget === 1; },
    setSweep(val) { sweep = val; },
    snap(keys) { if (keys) for (const key of keys) cur[key] = target[key]; else Object.assign(cur, target); },
  };
}
