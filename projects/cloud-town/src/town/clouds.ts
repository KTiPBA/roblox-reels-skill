// The town's rule made visible: a little blocky rain cloud per sadness, floating above the head, raining.
// And the giant one that everybody thinks is the sky.
import * as THREE from "three";
import { box, toon, rng } from "./kit";

const BODY = "#9ea9b6", TOP = "#c4ccd6", DROP = "#6fb7ff";
const dropMat = new THREE.MeshBasicMaterial({ color: DROP });
const dropGeo = new THREE.BoxGeometry(0.07, 0.42, 0.07);

const POP = [0.2, 0.7, 1.15, 1.18, 1.06, 1];

/** one small cloud: a flat-bottomed lump of boxes, plus its rain */
const smallCloud = (seed: number) => {
  const g = new THREE.Group();
  const r = rng(seed + 11);
  const body = new THREE.Group(); g.add(body);
  box(body, 2.3, 0.8, 1.5, BODY, 0, 0.4, 0, 0.05);
  box(body, 1.2, 0.9, 1.1, TOP, -0.45 + r() * 0.2, 1.0, 0.05, 0.05);
  box(body, 1.0, 0.75, 0.95, TOP, 0.55, 0.9, -0.1 + r() * 0.2, 0.05);
  box(body, 0.8, 0.6, 0.8, BODY, 1.05, 0.55, 0.25, 0.04);
  body.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false; });
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.userData.x = -0.9 + r() * 1.8; d.userData.z = -0.55 + r() * 1.1; d.userData.o = r();
    g.add(d); drops.push(d);
  }
  return { g, body, drops };
};

/** a pile of up to `max` clouds over one head; slot i spirals upward so a big number reads as a tower */
export class CloudPile {
  root = new THREE.Group();
  clouds: ReturnType<typeof smallCloud>[] = [];
  constructor(max: number, seed = 1, public baseY = 6.9) {
    this.root.position.y = baseY;
    for (let i = 0; i < max; i++) {
      const c = smallCloud(seed * 31 + i);
      const a = i * 2.4 + seed, rad = i === 0 ? 0 : Math.min(1.5, 0.95 + i * 0.04);
      c.g.position.set(Math.cos(a) * rad, i * 0.62, Math.sin(a) * rad * 0.7);
      c.g.rotation.y = (i % 3) * 0.5 - 0.5;
      c.g.visible = false;
      this.root.add(c.g); this.clouds.push(c);
    }
  }
  /** n clouds, the newest pops over 6 frames (`since` frames ago), rain falls `fall` units below the pile */
  set(n: number, since: number, f: number, rain = true, fall = 7) {
    this.clouds.forEach((c, i) => {
      c.g.visible = i < n;
      if (!c.g.visible) return;
      const s = i === n - 1 && since < 6 ? POP[since] : 1;
      c.body.scale.set(s, s, s);
      c.body.position.y = Math.sin(f * 0.06 + i * 1.3) * 0.08;
      const len = fall + c.g.position.y;
      c.drops.forEach((d) => {
        d.visible = rain && (i !== n - 1 || since >= 3);
        const y = -(((f * 0.42 + d.userData.o * len) % len));
        d.position.set(d.userData.x, y - 0.1, d.userData.z);
      });
    });
  }
}

/** schedule helper: [[frame, count], ...] -> count at f and frames since it last grew */
export const countAt = (s: [number, number][], f: number) => {
  let n = s[0][1], since = 99;
  for (const [at, c] of s) if (f >= at) { if (c > n) since = f - at; n = c; }
  return { n, since };
};

/** the giant cloud: everyone's "sky". Flat grey underside, sunlit lumpy top. Centred over the hero. */
export const giantCloud = () => {
  const g = new THREE.Group();
  const r = rng(77);
  for (let i = 0; i < 170; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 150;
    const edge = 1 - d / 150;
    const w = 22 + r() * 26, h = 8 + edge * 26 + r() * 10, dd = 22 + r() * 26;
    const y = h / 2 + r() * 4 * edge;
    const col = y + h / 2 > 18 ? (r() > 0.5 ? "#f3f6f9" : "#e4e9ef") : (r() > 0.5 ? "#8f99a6" : "#9aa4b1");
    const m = box(g, w, h, dd, toon(col, 0.3), Math.cos(a) * d, y, Math.sin(a) * d, 0.35);
    m.rotation.y = r() * 0.6; m.receiveShadow = false;
  }
  // a flat lid underneath so the "sky" seen from the ground is one even ceiling
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 2, 48), new THREE.MeshBasicMaterial({ color: "#aeb6c1" })); // unlit: an even overcast ceiling
  lid.position.y = 1; lid.castShadow = true; g.add(lid);
  return g;
};
