// The two 3D pictures behind Jia: the sea of light (first screen) and the hologram factory.
// Built into public/scene.js, see README. The factory is a drawing: machines and people in it are not counted from any app.
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const LIGHT = 0x35d6ff, LATE = 0xff4f72, PICKED = 0xffffff;
// Sections in Jia's order: middle x, middle z, width, depth, label height.
const PLATES = [[-15, -6, 9, 10, 4.4], [-4.5, -6, 9, 10, 2.6], [-2.5, 6, 34, 10, 2], [7, -6, 10, 10, 2.6], [18.5, -2, 9, 18, 3.8]];

function sea() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.1, 200), at = [], STEP = 0.3;
  scene.background = new T.Color(0x010a12);
  for (let z = -46; z < 26; z += 0.62) for (let x = -52; x < 52; x += STEP) at.push(x, 0, z, x + STEP, 0, z);
  const lines = new T.BufferGeometry();
  lines.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  const time = { value: 0 }, wave = new T.ShaderMaterial({
    uniforms: { time, a: { value: new T.Color("#38e8d0") }, b: { value: new T.Color("#2f7dff") } },
    vertexShader: `uniform float time;uniform vec3 a,b;varying vec3 c;
      void main(){float x=position.x,z=position.z,t=time*.28,far=abs(x);
      float v=sin(x*.32+z*.1+t)*1.1+sin(z*.42+x*.13-t*.8)+sin(x*.7-z*.35+t*.6)*.5;
      float y=v*min(1.,length(vec2(x,z+4.))/13.)*(1.+far*.05)+max(0.,-z-16.)*.16+max(0.,far-12.)*.13*(1.+sin(x*.9+z*.5)*.5);
      c=mix(a,b,min(1.,far/22.))*(.16+max(0.,y)*.32)*max(.05,1.+min(0.,z)/56.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(x,y-1.,z,1.);}`,
    fragmentShader: "varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}",
  });
  const mesh = new T.LineSegments(lines, wave);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { scene, camera, bloom: [0.75, 0.7, 0.12],
    fit(w, h) { camera.aspect = w / h; camera.position.set(0, 7, 30); camera.lookAt(0, 4.6, 0); camera.updateProjectionMatrix(); },
    move(t) { time.value = t; } };
}

function factory() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(31, 1, 1, 400), all = new T.Group(), inner = new T.Group();
  scene.background = new T.Color(0x020a1c);
  scene.fog = new T.Fog(0x020a1c, 75, 165);
  inner.position.set(-2, 0, -1);
  all.add(inner);
  scene.add(all, new T.AmbientLight(0xbfdcff, 1.1));
  const sun = new T.DirectionalLight(0x9fd0ff, 2.2);
  sun.position.set(-14, 26, 12);
  scene.add(sun);
  // Everything of one colour becomes one mesh, so a phone can draw it.
  const parts = new Map(), edges = [];
  const add = (geo, color, x, y, z, turn) => {
    geo = geo.toNonIndexed();
    if (turn) geo.rotateX(turn[0]).rotateZ(turn[1]);
    geo.translate(x, y, z);
    geo.deleteAttribute("uv");
    if (!parts.has(color)) parts.set(color, []);
    parts.get(color).push(geo);
    if (color !== LIGHT) edges.push(new T.EdgesGeometry(geo, 25));
  };
  const box = (w, h, d, c, x, y, z) => add(new T.BoxGeometry(w, h, d), c, x, y + h / 2, z);
  const BODY = 0x2f8dff, LEG = 0x0f4fa8, CLOTH = [0x2f8dff, 0x49b7ff, 0x1f5fd0, 0x6fd0ff];
  const person = (x, z) => { add(new T.CapsuleGeometry(0.24, 0.62, 3, 8), LIGHT, x, 0.72, z); };
  for (let i = 0; i < 3; i++) { // fabric rolls
    for (let l = 0; l < 3; l++) {
      box(7.4, 0.08, 1.5, BODY, -15, 0.5 + l * 1.1, -9.2 + i * 3.1);
      for (let k = 0; k < 7; k++) add(new T.CylinderGeometry(0.42, 0.42, 1.45, 12), CLOTH[(k + i + l) % 4], -18.1 + k * 1.03, 1.02 + l * 1.1, -9.2 + i * 3.1, [Math.PI / 2, 0]);
    }
    for (const x of [-18.75, -11.25]) for (const k of [-0.7, 0.7]) box(0.1, 3.5, 0.1, LEG, x, 0.16, -9.2 + i * 3.1 + k);
  }
  for (let i = 0; i < 2; i++) { // cutting tables
    const z = -8.6 + i * 4.4;
    box(7.6, 0.14, 2.1, BODY, -4.5, 1.05, z);
    for (const x of [-7.9, -1.1]) box(0.16, 0.9, 1.8, LEG, x, 0.16, z);
    for (let k = 0; k < 5; k++) box(1.15, 0.05 + 0.07 * (k % 3), 1.6, CLOTH[(k + i * 2) % 4], -7.4 + k * 1.45, 1.2, z);
    box(0.35, 0.7, 2.3, LIGHT, -0.9 - i * 3, 1.2, z);
    person(-6.4 + i * 3, z + 1.75);
  }
  for (let l = 0; l < 3; l++) for (let k = 0; k < 12; k++) { // sewing machines
    const x = -17.6 + k * 2.72, z = 2.7 + l * 3.1;
    box(1.7, 0.1, 0.95, BODY, x, 0.95, z);
    for (const s of [-0.7, 0.7]) box(0.1, 0.8, 0.8, LEG, x + s, 0.16, z);
    box(0.95, 0.2, 0.22, CLOTH[3], x + 0.05, 1.42, z);
    box(0.2, 0.52, 0.24, LEG, x + 0.46, 1.05, z);
    box(0.1, 0.4, 0.14, LEG, x - 0.36, 1.05, z);
    if ((k * 7 + l * 3) % 5) person(x, z + 1.05);
  }
  for (let i = 0; i < 3; i++) { // checking and ironing
    const x = 4 + i * 3;
    box(1.1, 0.14, 5, BODY, x, 1, -7);
    box(0.5, 0.85, 0.5, LEG, x, 0.16, -7);
    for (let k = 0; k < 3; k++) box(0.75, 0.06 + 0.05 * k, 0.8, CLOTH[(k + i) % 4], x, 1.14, -8.7 + k * 1.5);
    person(x, -3.8);
  }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) for (let h = 0; h < 1 + ((i * 3 + k * 5) % 3); h++) box(1.15, 0.9, 1.15, 0x2f7de0, 15.4 + k * 1.45, 0.16 + h * 0.93, -9.6 + i * 1.45);
  box(2.2, 0.3, 7.4, LEG, 18.5, 0.5, 2.6); // truck
  box(2.5, 2.5, 5.6, BODY, 18.5, 0.8, 1.9);
  box(2.4, 1.9, 1.6, CLOTH[3], 18.5, 0.6, 5.7);
  for (const z of [-0.2, 1.2, 5.4]) for (const x of [17.3, 19.7]) add(new T.CylinderGeometry(0.5, 0.5, 0.35, 14), LEG, x, 0.55, z, [0, Math.PI / 2]);
  const path = (p) => p.slice(1).forEach((b, i) => { const a = p[i], n = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.2, up = a[0] === b[0]; box(up ? 0.2 : n, 0.07, up ? n : 0.2, LIGHT, (a[0] + b[0]) / 2, 0.02, (a[1] + b[1]) / 2); });
  path([[-10.5, -6], [-9, -6]]); path([[0, -6], [1, -6], [1, 1]]); path([[14.5, 6], [14.5, -0.2], [12, -0.2], [12, -1]]); path([[12, -6], [14, -6]]); path([[18.5, 7], [18.5, 13], [44, 13]]); path([[-44, -12.6], [-15, -12.6], [-15, -11]]);
  for (const [color, list] of parts) {
    const lit = color === LIGHT;
    inner.add(new T.Mesh(mergeGeometries(list), lit ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.12, transparent: true, opacity: 0.4, depthWrite: false })));
  }
  inner.add(new T.LineSegments(mergeGeometries(edges), new T.LineBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: 0.38 })));
  const rims = PLATES.map(([x, z, w, d]) => {
    const floor = new T.Mesh(new T.BoxGeometry(w, 0.14, d), new T.MeshBasicMaterial({ color: 0x0c2f66, transparent: true, opacity: 0.45, depthWrite: false }));
    floor.position.set(x, 0.07, z);
    const t = 0.1, sides = [[w, t, 0, -d / 2], [w, t, 0, d / 2], [t, d, -w / 2, 0], [t, d, w / 2, 0]].map(([a, b, X, Z]) => new T.BoxGeometry(a, 0.1, b).translate(x + X, 0.2, z + Z));
    const rim = new T.Mesh(mergeGeometries(sides), new T.MeshBasicMaterial({ color: LIGHT }));
    inner.add(floor, rim);
    return [rim.material.color, floor.material.color];
  });
  const grid = new T.GridHelper(260, 130, 0x2a86ff, 0x2a86ff);
  grid.material.transparent = true;
  grid.material.opacity = 0.2;
  scene.add(grid);
  const corners = [[-20, -13], [-20, 11], [23, 11], [23, -13]].flatMap(([x, z]) => [[x, 0, z], [x, 4.5, z]]), v = new T.Vector3();
  const spot = (p, w, h) => { v.set(...p).applyMatrix4(inner.matrixWorld).project(camera); return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2]; };
  let W = 1, H = 1;
  return { scene, camera, bloom: [0.3, 0.5, 0.5],
    // Keeps the whole factory inside one part of the screen: middle x, middle y, width, height.
    fit(w, h, room) {
      W = w; H = h;
      all.rotation.y = 0;
      camera.aspect = w / h; camera.zoom = 1; camera.clearViewOffset(); camera.position.set(38, 37, 50); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
      scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
      const size = () => { const p = corners.map((c) => spot(c, w, h)), x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]; };
      let [a, b, c, d] = size();
      camera.zoom = Math.min(room[2] / (b - a), room[3] / (d - c));
      camera.updateProjectionMatrix();
      [a, b, c, d] = size();
      camera.setViewOffset(w, h, (a + b) / 2 - room[0], (c + d) / 2 - room[1], w, h);
    },
    move(t, { turn, late, pick }) {
      all.rotation.y = turn;
      scene.updateMatrixWorld(true);
      rims.forEach(([rim, floor], i) => { rim.set(pick === i ? PICKED : late[i] ? LATE : LIGHT); floor.set(late[i] ? 0x5a1030 : 0x0c2f66); });
    },
    labels: () => PLATES.map(([x, z, , , y]) => spot([x, y, z], W, H)) };
}

window.JiaScene = (canvas) => {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  gl.toneMapping = T.ACESFilmicToneMapping;
  const made = {}, MAKE = { sea, factory };
  let size = [1, 1, [0, 0, 1, 1]];
  const resize = (s) => {
    const [w, h, room] = size, dots = Math.min(2, devicePixelRatio || 1, Math.sqrt(2.6e6 / (w * h)));
    gl.setPixelRatio(dots); gl.setSize(w, h, false);
    s.composer.setPixelRatio(dots); s.composer.setSize(w, h);
    s.fit(w, h, room); s.size = size;
  };
  return {
    size(w, h, room) { size = [w, h, room]; },
    draw(name, t, x) {
      let s = made[name];
      if (!s) {
        s = made[name] = MAKE[name]();
        s.composer = new EffectComposer(gl);
        s.composer.addPass(new RenderPass(s.scene, s.camera));
        s.composer.addPass(new UnrealBloomPass(new T.Vector2(256, 256), ...s.bloom));
        s.composer.addPass(new OutputPass());
      }
      if (s.size !== size) resize(s);
      s.move(t, x);
      s.composer.render();
      return s.labels?.();
    },
  };
};
