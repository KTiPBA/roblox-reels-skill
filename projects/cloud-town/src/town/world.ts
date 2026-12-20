// One place, revisited (roblox-in-this-town: "places, not shots"): the town square with its bakery, town hall,
// umbrella shop and the people who belong there, under a grey "sky" that is really the hero's own cloud. Painted-toon look from cartoon-3d-short: two-tone shading, black ink,
// saturated sky gradient, fog = horizon colour.
import * as THREE from "three";
import { box, toon, sign, canvasTex, geo, ink, rng, INK, plastic } from "./kit";
import { Char, Look } from "./chars";
import { CloudPile, giantCloud } from "./clouds";

export const SKY_TOP = "#3e7fd2", SKY_HOR = "#b8d0ec";
export const GREY_TOP = "#8d97a4", GREY_HOR = "#b9c0c9";

export const skyMat = (() => {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(SKY_TOP) }, hor: { value: new THREE.Color(SKY_HOR) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.02,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.8)),1.0); }",
  });
  return m;
})();
const sky = () => {
  const s = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), skyMat);
  s.renderOrder = -10;
  return s;
};

// the square: big smooth plates with thin seams (a sandbox-game baseplate feel, our own pattern)
const plateTex = () => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = "#b9b4aa"; g.fillRect(0, 0, 256, 256);
    const r = rng(7);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const l = 176 + r() * 14; g.fillStyle = `rgb(${l},${l - 4},${l - 12})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

type B = { x: number; z: number; w: number; h: number; d: number; wall: string; roof: string; face: number };
const building = (root: THREE.Object3D, b: B, signText?: [string, string, string]) => {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z); g.rotation.y = b.face;
  root.add(g);
  box(g, b.w, b.h, b.d, b.wall, 0, b.h / 2, 0, 0.06);
  box(g, b.w + 0.3, 0.5, b.d + 0.3, "#e9e0cc", 0, b.h + 0.25, 0, 0.05); // cornice
  box(g, b.w + 0.2, 0.7, b.d + 0.2, "#8d8273", 0, 0.35, 0, 0.05); // plinth
  // low gable roof: triangle (depth x rise) extruded along the building width
  const rd = b.d + 0.6, rise = b.d * 0.32, rw = b.w + 0.6;
  const sh = new THREE.Shape(); sh.moveTo(-rd / 2, 0); sh.lineTo(rd / 2, 0); sh.lineTo(0, rise); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: rw, bevelEnabled: false }); rg.center();
  const roof = new THREE.Mesh(rg, toon(b.roof));
  roof.rotation.y = Math.PI / 2; roof.position.set(0, b.h + 0.5 + rise / 2, 0); roof.castShadow = true;
  ink(roof, rd, rise, rw, 0.06);
  g.add(roof);
  const zf = b.d / 2 + 0.05;
  // windows: two upper rows, warm practical glow
  for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
    const x = (i - 1) * (b.w / 3.2), y = b.h * (0.55 + row * 0.25);
    box(g, 1.6, 2.0, 0.2, "#efe6d2", x, y, zf, 0.04);
    box(g, 1.2, 1.6, 0.12, toon("#ffcf7a", 0.35), x, y, zf + 0.08, false);
    box(g, 0.12, 1.6, 0.14, "#efe6d2", x, y, zf + 0.12, false);
  }
  // door
  box(g, 2.2, 3.4, 0.3, "#6b3f2a", 0, 1.7 + 0.7, zf, 0.05);
  box(g, 2.8, 0.3, 0.6, "#d8ccb4", 0, 0.85, zf + 0.25, 0.04);
  if (signText) sign(g, signText[0], signText[1], signText[2], Math.min(b.w - 1.5, 8), 1.8, 0, b.h * 0.36 + 1.6, zf + 0.15);
  return g;
};

const canopyGeo = new THREE.SphereGeometry(1, 28, 18);
const tree = (root: THREE.Object3D, x: number, z: number, s = 1) => {
  box(root, 0.9 * s, 3.4 * s, 0.9 * s, "#7a5233", x, 1.7 * s, z);
  [[0, 4.6, 0, 2.3], [0.9, 5.6, 0.3, 1.5], [-0.8, 5.4, -0.4, 1.4]].forEach(([dx, y, dz, r], i) => {
    const m = new THREE.Mesh(canopyGeo, toon(i ? "#57a83a" : "#4c9a33"));
    m.position.set(x + dx * s, y * s, z + dz * s); m.scale.setScalar(r * s); m.castShadow = true; m.receiveShadow = true; root.add(m);
  });
};
const lamp = (root: THREE.Object3D, x: number, z: number) => {
  box(root, 0.3, 6, 0.3, "#2f3540", x, 3, z, 0.04);
  box(root, 0.9, 1, 0.9, toon("#ffd98a", 0.6), x, 6.4, z, 0.05);
  box(root, 1.1, 0.25, 1.1, "#2f3540", x, 7.0, z, 0.04);
};
const bench = (root: THREE.Object3D, x: number, z: number, ry: number) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
  box(g, 3.2, 0.25, 1, "#a8743f", 0, 1, 0, 0.04); box(g, 3.2, 0.8, 0.2, "#a8743f", 0, 1.6, -0.45, 0.04);
  box(g, 0.25, 1, 0.9, "#2f3540", -1.3, 0.5, 0, 0.03); box(g, 0.25, 1, 0.9, "#2f3540", 1.3, 0.5, 0, 0.03);
};


const umbrella = (parent: THREE.Object3D, color: string, x: number, y: number, z: number, open = 1) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const c = new THREE.Mesh(new THREE.ConeGeometry(1.6 * open + 0.2, 0.8, 8), toon(color));
  c.position.y = 0.4; c.castShadow = true; ink(c, 3.4, 0.8, 3.4, 0.04); g.add(c);
  box(g, 0.1, 2.2, 0.1, "#2f3540", 0, -0.7, 0, false);
  return g;
};

const iceCream = () => {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 4), toon("#d9a35a"));
  cone.rotation.x = Math.PI; cone.position.y = 0.15; ink(cone, 0.64, 0.9, 0.64, 0.03); g.add(cone);
  const scoop = box(g, 0.62, 0.55, 0.62, "#ff9ec4", 0, 0.82, 0, 0.035);
  box(g, 0.2, 0.2, 0.2, "#d8304a", 0.05, 1.18, 0.05, 0.02);
  return { g, scoop };
};

const posterTex = () => canvasTex(256, 336, (g) => {
  g.fillStyle = "#fbf6e8"; g.fillRect(0, 0, 256, 336);
  g.strokeStyle = INK; g.lineWidth = 12; g.strokeRect(6, 6, 244, 324);
  g.fillStyle = "#c0392b"; g.font = '900 64px "Loma", "Noto Sans Thai", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("หมาหาย", 128, 54);
  // a blocky dog face
  g.fillStyle = "#c98d52"; g.fillRect(58, 110, 140, 120); g.fillStyle = "#7a4a2a"; g.fillRect(40, 100, 34, 70); g.fillRect(182, 100, 34, 70);
  g.fillStyle = "#f0dcc0"; g.fillRect(96, 180, 64, 44); g.fillStyle = INK; g.fillRect(114, 182, 28, 18);
  g.beginPath(); g.arc(98, 150, 10, 0, 7); g.arc(158, 150, 10, 0, 7); g.fill();
  g.strokeRect(58, 110, 140, 120);
  g.fillStyle = INK; g.font = '700 30px "Loma", sans-serif'; g.fillText("ชื่อ ข้าวต้ม", 128, 282);
});

export class World {
  root = new THREE.Group();
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  cast: Record<string, Char> = {};
  clouds = new Map<Char, CloudPile>();
  extras: Char[] = [];
  queue: Char[] = [];
  big = giantCloud();
  ice = iceCream();
  poster: THREE.Mesh;
  shopUmbrellas: THREE.Group[] = [];
  heldUmbrellas: THREE.Group[] = [];
  mayorUmbrella: THREE.Group;
  constructor() {
    const R = this.root;
    R.add(sky());
    this.hemi = new THREE.HemisphereLight("#eef3fa", "#b8a888", 2.4); R.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#fff3dc", 2.6);
    this.sun.position.set(60, 160, 90);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera; sc.left = -230; sc.right = 230; sc.top = 230; sc.bottom = -230; sc.near = 1; sc.far = 500;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.08;
    R.add(this.sun); R.add(this.sun.target);
    // ground: cobbled square inside the town, sunny fields around it
    const pt = plateTex(); pt.repeat.set(9.5, 10.5);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 84), plastic(pt, 0.8));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0.01, -6); ground.receiveShadow = true; R.add(ground);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), toon("#6dbb45"));
    grass.rotation.x = -Math.PI / 2; grass.position.y = -0.02; grass.receiveShadow = true; R.add(grass);

    // north row (faces +z): bakery, town hall, umbrella shop
    building(R, { x: -17, z: -23, w: 12, h: 11, d: 12, wall: "#e3d2a8", roof: "#b5523b", face: 0 }, ["ร้านขนม", "#f6ead0", "#8a3b22"]);
    building(R, { x: 0, z: -26, w: 14, h: 15, d: 14, wall: "#c98f6b", roof: "#4f5a7a", face: 0 }, ["ศาลากลาง", "#2f3b5c", "#f6e7b8"]);
    building(R, { x: 17, z: -23, w: 12, h: 10, d: 12, wall: "#9fb8c9", roof: "#4b6b8a", face: 0 }, ["ร้านร่ม", "#f2f2f2", "#1f6fb2"]);
    const aw = box(R, 9, 0.3, 3, "#c0563f", -17, 5.4, -15.6, 0.05); aw.rotation.x = 0.35;
    const cb = sign(R, "สดใหม่", "#2e3b33", "#f5f1e6", 3.0, 2.0, -12.0, 1.9, -14.5, -0.35, 80); cb.rotation.x = -0.12;
    box(R, 0.15, 1.2, 0.15, "#6b4a2b", -12.0, 0.6, -14.6, false);
    for (let i = 0; i < 3; i++) box(R, 10 - i * 1.2, 0.4, 1.4, "#cfc5b4", 0, 0.2 + i * 0.4, -18.2 - i * 0.7, 0.04);
    // umbrella shop: striped awning and a rack of open umbrellas
    const aw2 = box(R, 9, 0.3, 3, "#1f6fb2", 17, 5.0, -15.6, 0.05); aw2.rotation.x = 0.35;
    const cols = ["#e74c3c", "#f1c40f", "#2ecc71", "#9b59b6", "#e67e22", "#1abc9c"];
    cols.forEach((c, i) => this.shopUmbrellas.push(umbrella(R, c, 12.2 + (i % 3) * 2.6, 2.9 + Math.floor(i / 3) * 1.3, -15.2 + Math.floor(i / 3) * 0.9, 0.7)));
    box(R, 3.0, 1.2, 1.4, "#8d6b4a", 14.8, 0.6, -13.2, 0.04); // counter
    // east / west / south rows
    const walls = ["#e7c9a0", "#d9a98a", "#efe0bd", "#c7b48f", "#e6d2b5", "#b9c7a7"], roofs = ["#9c4a3a", "#566a8c", "#7a5a3c", "#a2573f"];
    for (let i = 0; i < 4; i++) {
      building(R, { x: -36, z: -12 + i * 13, w: 12, h: 9 + (i % 2) * 2.5, d: 10, wall: walls[i], roof: roofs[i % 4], face: Math.PI / 2 });
      building(R, { x: 36, z: -12 + i * 13, w: 12, h: 10 - (i % 2) * 2, d: 10, wall: walls[(i + 2) % 6], roof: roofs[(i + 1) % 4], face: -Math.PI / 2 });
    }
    for (let i = 0; i < 5; i++) building(R, { x: -28 + i * 14, z: 34, w: 13, h: 9 + (i % 3) * 1.8, d: 10, wall: walls[(i + 3) % 6], roof: roofs[(i + 2) % 4], face: Math.PI });
    for (let i = 0; i < 6; i++) building(R, { x: -40 + i * 16, z: -48, w: 14, h: 13 + (i % 3) * 3, d: 12, wall: walls[i % 6], roof: roofs[i % 4], face: 0 });
    [[-27, -10], [27, -10], [-27, 20], [27, 22], [-10, 26], [12, 27]].forEach(([x, z], i) => tree(R, x, z, 1 + (i % 2) * 0.2));
    [[-8, -12], [8, -12], [-14, 10], [14, 10]].forEach(([x, z]) => lamp(R, x, z));
    bench(R, -20, 6, Math.PI / 2); bench(R, 21, 4, -Math.PI / 2);
    [[-6, -16], [6, -16]].forEach(([x, z]) => { box(R, 2.4, 1, 1.2, "#8d6b4a", x, 0.5, z, 0.04); box(R, 2.2, 0.6, 1.0, "#e0506a", x, 1.2, z, 0.04); });
    // the sunny world outside the cloud: fields, trees, hills, a road
    const r0 = rng(9);
    for (let i = 0; i < 140; i++) { const a = r0() * Math.PI * 2, d = 70 + r0() * 330; tree(R, Math.cos(a) * d, Math.sin(a) * d - 6, 1.6 + r0() * 1.4); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3, d = 520 + r0() * 160; box(R, 160 + r0() * 120, 40 + r0() * 60, 120, i % 2 ? "#6fa848" : "#78b552", Math.cos(a) * d, 0, Math.sin(a) * d, false); }
    box(R, 10, 0.06, 600, "#c9b58f", 0, 0.03, 330, false);
    [[60, 30], [-70, 40], [80, -60], [-90, -50], [20, 120], [-30, -130]].forEach(([x, z], i) =>
      building(R, { x, z, w: 10, h: 7, d: 9, wall: walls[i % 6], roof: roofs[i % 4], face: (i * 1.3) % 3 }));

    // --- cast ---
    const L = (o: Partial<Look>): Look => ({ skin: "#e8b48f", shirt: "#7d8a99", pants: "#3d4352", hair: "#3b2a20", hat: "#a07c5b", ...o });
    const c = this.cast;
    c.hero = new Char(L({ skin: "#b57a52", shirt: "#f2c230", inner: "#ffffff", top: "tee", pants: "#2f3a56", hair: "#1e1714", hairStyle: "pony", shoes: "#e9e9e9" }), 0);
    c.tonhom = new Char(L({ skin: "#f0c7a2", shirt: "#3fae5a", top: "hoodie", pants: "#4a5568", hair: "#2f6b2a", hairStyle: "messy", shoes: "#d94f3d" }), 0);
    c.baker = new Char(L({ skin: "#e9c09a", shirt: "#e57b9a", top: "tee", inner: "#ffd1dc", pants: "#6b6f78", hair: "#9a9a9a", hairStyle: "bob", apron: "#ffffff" }), 0);
    c.mayor = new Char(L({ skin: "#d9a07c", shirt: "#4b2a66", top: "suit", inner: "#ffffff", pants: "#2b2433", hair: "#9a9a9a", sash: "#e2b33c", shoes: "#1a1a1a" }), 0);
    c.seller = new Char(L({ skin: "#8d5a3b", shirt: "#1f6fb2", top: "jacket", inner: "#ffd21f", pants: "#2f3a56", hair: "#151515", hairStyle: "spiky" }), 0);
    c.fred = new Char(L({ skin: "#f1c6a6", shirt: "#7b4b3a", top: "jacket", inner: "#3a7fb5", pants: "#3d4352", hair: "#7a4a2a" }), 0);
    c.kid = new Char(L({ skin: "#e8b48f", shirt: "#ff8fb1", top: "stripes", inner: "#ffffff", pants: "#5a7fd6", hair: "#3b2a20", hairStyle: "pony", shoes: "#ffd21f" }), 0);
    c.kid.root.scale.setScalar(0.68);
    Object.values(c).forEach((ch) => R.add(ch.root));
    const pile = (ch: Char, max: number, seed: number) => { const p = new CloudPile(max, seed, ch === c.kid ? 7.9 : 6.9); ch.root.add(p.root); this.clouds.set(ch, p); };
    pile(c.tonhom, 2, 3); pile(c.baker, 3, 5); pile(c.mayor, 12, 7); pile(c.fred, 2, 9); pile(c.kid, 1, 11);
    // the giant cloud follows the hero; it is added to the scene, positioned each frame
    R.add(this.big);
    // extras: the town's people, each with their own few clouds
    const r = rng(42);
    const shirts = ["#e0453a", "#2f7fd8", "#3fae5a", "#f0a21f", "#8e5bd0", "#18a8a0", "#e5679a", "#5a6b7d"];
    const skins = ["#f1c6a6", "#d9a07c", "#8d5a3b", "#e8b48f", "#b57a52", "#f0d0b0"];
    for (let i = 0; i < 16; i++) {
      const e = new Char(L({ skin: skins[i % 6], shirt: shirts[i % 8], pants: ["#3d4352", "#4a3f35", "#2f3a56"][i % 3], hair: ["#3b2a20", "#151515", "#7a4a2a", "#c9a35a"][i % 4], hairStyle: (["pony", "short", "bob", "spiky", "short", "bald"] as const)[i % 6], top: (["tee", "jacket", "hoodie", "stripes"] as const)[i % 4], inner: ["#ffffff", "#ffd21f", "#9fd3ff", "#ff9e7a"][(i + 1) % 4] }), 0);
      e.root.userData.base = Math.floor(r() * 3);
      e.root.userData.seed = r() * 100;
      this.extras.push(e); R.add(e.root); pile(e, 4, 20 + i);
    }
    for (let i = 0; i < 3; i++) {
      const q = new Char(L({ skin: skins[(i + 2) % 6], shirt: shirts[(i + 3) % 8], top: (["hoodie", "tee", "jacket"] as const)[i], inner: "#ffffff", hair: ["#151515", "#3b2a20"][i % 2] }), 0);
      this.queue.push(q); R.add(q.root); pile(q, 2, 40 + i);
      const u = umbrella(q.root, cols[(i + 2) % 6], 0.4, 6.0, 0.3); u.rotation.z = -0.1; this.heldUmbrellas.push(u);
    }
    this.mayorUmbrella = umbrella(c.mayor.root, "#2c2c34", 0.6, 6.0, 0.2);
    // props
    c.hero.prop.add(this.ice.g); this.ice.g.position.set(0, -0.1, 0.2);
    this.poster = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.24), new THREE.MeshBasicMaterial({ map: posterTex() }));
    this.poster.position.set(0, 3.1, 0.75); c.tonhom.hips.add(this.poster);
  }
}
