// Original blocky avatars in a plastic sandbox-game look: chunky moulded parts (legs, torso, arms, a rounded
// head), printed clothes, simple decal faces and separate hair pieces. Our own designs: no game's stock
// avatar, face or clothing is copied.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { box, toon, canvasTex, plastic, INK } from "./kit";

export type Expr = "neutral" | "smile" | "smug" | "grin" | "suspicious" | "proud" | "shocked" | "awe" | "nervous" | "bored" | "wink" | "worried" | "sad" | "cry";
type Mouth = "line" | "smile" | "big" | "smirk" | "o" | "frown" | "wavy" | "talk" | "wail" | "flat";
type Brow = "none" | "up" | "down" | "worry" | "one";
const EX: Record<Expr, { mouth: Mouth; brow: Brow; eh: number; look?: number; tears?: number; blush?: boolean; wink?: boolean; half?: boolean; sweat?: boolean }> = {
  neutral: { mouth: "flat", brow: "none", eh: 1 },
  smile: { mouth: "smile", brow: "none", eh: 1 },
  smug: { mouth: "smirk", brow: "one", eh: 0.75, half: true },
  grin: { mouth: "big", brow: "none", eh: 1, blush: true },
  suspicious: { mouth: "smirk", brow: "down", eh: 0.6, look: -6, half: true },
  proud: { mouth: "big", brow: "up", eh: 0.8, blush: true },
  shocked: { mouth: "o", brow: "up", eh: 1.3 },
  awe: { mouth: "o", brow: "up", eh: 1.2, look: 0 },
  nervous: { mouth: "wavy", brow: "worry", eh: 1, sweat: true },
  bored: { mouth: "line", brow: "none", eh: 0.55, half: true },
  wink: { mouth: "smile", brow: "none", eh: 1, wink: true, blush: true },
  worried: { mouth: "frown", brow: "worry", eh: 1.05 },
  sad: { mouth: "frown", brow: "worry", eh: 0.9, tears: 1 },
  cry: { mouth: "wail", brow: "worry", eh: 0.5, tears: 2 },
};

const faceCache = new Map<string, THREE.Texture>();
/** a decal face printed on the head: rounded black eyes with a light dot, one simple mouth, brows only when needed */
export const faceTex = (skin: string, e: Expr, talk: boolean, blink: boolean) => {
  const k = `${skin}|${e}|${talk}|${blink}`;
  if (faceCache.has(k)) return faceCache.get(k)!;
  const S = 256, p = EX[e];
  const t = canvasTex(S, S, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, S, S);
    g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
    const ey = 116, ex = [92, 164], lx = p.look ?? 0;
    ex.forEach((x, i) => {
      if (blink || (p.wink && i === 1)) { g.lineWidth = 9; g.beginPath(); g.moveTo(x - 13, ey + 2); g.quadraticCurveTo(x, ey + 10, x + 13, ey + 2); g.stroke(); return; }
      const h = 34 * p.eh, w = 20;
      g.beginPath(); g.roundRect(x - w / 2 + lx, ey - h / 2, w, h, w / 2); g.fill();
      if (p.half) { g.fillStyle = skin; g.fillRect(x - 14 + lx, ey - h / 2 - 2, 28, h * 0.42); g.fillStyle = INK; }
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x - 3 + lx, ey - h / 4, 4, 0, Math.PI * 2); g.fill(); g.fillStyle = INK;
    });
    g.lineWidth = 7;
    const brow = (x: number, s: number, a: number, b: number) => { g.beginPath(); g.moveTo(x - 13 * s, 78 + a); g.lineTo(x + 13 * s, 78 + b); g.stroke(); };
    if (p.brow === "up") { brow(92, 1, -6, -10); brow(164, -1, -6, -10); }
    if (p.brow === "down") { brow(92, 1, -2, 6); brow(164, -1, -2, 6); }
    if (p.brow === "worry") { brow(92, 1, 4, -6); brow(164, -1, 4, -6); }
    if (p.brow === "one") { brow(164, -1, 0, -8); }
    if (p.blush) { g.fillStyle = "rgba(255,120,130,0.35)"; g.beginPath(); g.ellipse(64, 152, 18, 10, 0, 0, 7); g.ellipse(192, 152, 18, 10, 0, 0, 7); g.fill(); g.fillStyle = INK; }
    const my = 172, m: Mouth = talk ? "talk" : p.mouth;
    g.lineWidth = 8;
    if (m === "flat") { g.beginPath(); g.moveTo(112, my); g.quadraticCurveTo(128, my + 5, 144, my); g.stroke(); }
    if (m === "line") { g.beginPath(); g.moveTo(110, my); g.lineTo(146, my); g.stroke(); }
    if (m === "smile") { g.beginPath(); g.moveTo(102, my - 6); g.quadraticCurveTo(128, my + 18, 154, my - 6); g.stroke(); }
    if (m === "smirk") { g.beginPath(); g.moveTo(106, my + 2); g.quadraticCurveTo(136, my + 8, 156, my - 10); g.stroke(); }
    if (m === "frown") { g.beginPath(); g.moveTo(106, my + 8); g.quadraticCurveTo(128, my - 8, 150, my + 8); g.stroke(); }
    if (m === "wavy") { g.beginPath(); g.moveTo(100, my); g.bezierCurveTo(112, my - 9, 118, my + 9, 128, my); g.bezierCurveTo(138, my - 9, 146, my + 9, 156, my); g.stroke(); }
    if (m === "big") { g.beginPath(); g.moveTo(98, my - 10); g.lineTo(158, my - 10); g.quadraticCurveTo(156, my + 24, 128, my + 26); g.quadraticCurveTo(100, my + 24, 98, my - 10); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(106, my - 7, 44, 7); g.fillStyle = INK; }
    if (m === "talk") { g.beginPath(); g.ellipse(128, my + 2, 16, 13, 0, 0, Math.PI * 2); g.fill(); }
    if (m === "o") { g.beginPath(); g.ellipse(128, my + 4, 12, 17, 0, 0, Math.PI * 2); g.fill(); }
    if (m === "wail") { g.beginPath(); g.moveTo(100, my + 20); g.quadraticCurveTo(128, my - 26, 156, my + 20); g.quadraticCurveTo(128, my + 6, 100, my + 20); g.fill(); }
    if (p.tears) {
      g.fillStyle = "#58b4ff";
      ex.forEach((x) => { const w = p.tears === 2 ? 12 : 8; g.beginPath(); g.roundRect(x - w / 2, ey + 14, w, p.tears === 2 ? 110 : 60, w / 2); g.fill(); });
      g.fillStyle = INK;
    }
    if (p.sweat) { g.fillStyle = "#7cc7ff"; g.beginPath(); g.moveTo(206, 56); g.quadraticCurveTo(220, 86, 206, 92); g.quadraticCurveTo(192, 86, 206, 56); g.fill(); }
  });
  faceCache.set(k, t);
  return t;
};

export type Look = {
  skin: string; shirt: string; pants: string; hair: string; hat: string; hat2?: string;
  hairStyle?: "short" | "pony" | "messy" | "bald" | "bob" | "spiky";
  apron?: string; sash?: string; hatW?: number;
  top?: "tee" | "jacket" | "hoodie" | "suit" | "stripes";  // printed on the torso front
  inner?: string;   // shirt under a jacket/suit, or the print colour
  sleeves?: "short" | "long";
  shoes?: string;
};
export const HAT_H = 0.55;

// the torso front print (clothes are prints on the parts, like a sandbox-game avatar)
const shirtTex = (L: Look) => canvasTex(256, 256, (g) => {
  const top = L.top ?? "tee", c = L.shirt, inner = L.inner ?? "#f2f2f2";
  g.fillStyle = c; g.fillRect(0, 0, 256, 256);
  const shadeC = shade(c, 0.8);
  if (top === "tee") {
    g.fillStyle = L.skin; g.beginPath(); g.ellipse(128, 0, 46, 30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = inner; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 17 : 40, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(128 + Math.cos(a) * r, 130 + Math.sin(a) * r); }
    g.closePath(); g.fill();
  }
  if (top === "stripes") { g.fillStyle = inner; for (let y = 30; y < 256; y += 48) g.fillRect(0, y, 256, 20); g.fillStyle = L.skin; g.beginPath(); g.ellipse(128, 0, 46, 30, 0, 0, Math.PI * 2); g.fill(); }
  if (top === "jacket") { g.fillStyle = inner; g.fillRect(84, 0, 88, 256); g.fillStyle = shadeC; g.fillRect(80, 0, 8, 256); g.fillRect(168, 0, 8, 256); g.fillStyle = c; g.beginPath(); g.moveTo(84, 0); g.lineTo(118, 70); g.lineTo(84, 90); g.fill(); g.beginPath(); g.moveTo(172, 0); g.lineTo(138, 70); g.lineTo(172, 90); g.fill(); }
  if (top === "hoodie") { g.fillStyle = shadeC; g.beginPath(); g.ellipse(128, 6, 70, 34, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = L.skin; g.beginPath(); g.ellipse(128, 0, 40, 22, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = shadeC; g.beginPath(); g.roundRect(64, 160, 128, 64, 14); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(108, 34, 6, 50); g.fillRect(142, 34, 6, 50); }
  if (top === "suit") { g.fillStyle = inner; g.beginPath(); g.moveTo(92, 0); g.lineTo(164, 0); g.lineTo(128, 120); g.fill(); g.fillStyle = "#b8322a"; g.beginPath(); g.moveTo(120, 10); g.lineTo(136, 10); g.lineTo(142, 110); g.lineTo(128, 128); g.lineTo(114, 110); g.fill(); g.fillStyle = "#e9d48a"; [150, 196].forEach((y) => { g.beginPath(); g.arc(128, y, 7, 0, 7); g.fill(); }); }
  g.fillStyle = shade(L.pants, 0.7); g.fillRect(0, 236, 256, 20); // belt line
});

const headGeo = new RoundedBoxGeometry(1.3, 1.3, 1.3, 4, 0.24);

export class Char {
  root = new THREE.Group();
  hips = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group(); armR = new THREE.Group();
  legL = new THREE.Group(); legR = new THREE.Group();
  hat = new THREE.Group();
  blocks: THREE.Mesh[] = [];
  faceMat: THREE.MeshStandardMaterial;
  prop = new THREE.Group(); // held in the right hand
  look: Look;
  constructor(look: Look, maxHat = 24) {
    this.look = look;
    const L = look, shoes = L.shoes ?? shade(L.pants, 0.45);
    this.root.add(this.hips);
    // legs (pivot at the hip): trousers, then a slightly wider shoe
    for (const [g, x] of [[this.legL, -0.5], [this.legR, 0.5]] as const) {
      g.position.set(x, 2, 0); this.hips.add(g);
      box(g, 0.98, 1.6, 1, L.pants, 0, -0.8, 0);
      box(g, 1.0, 0.42, 1.08, shoes, 0, -1.79, 0.03);
    }
    // torso: printed front, plain sides and back
    const side = toon(L.top === "jacket" || L.top === "suit" ? L.shirt : L.shirt);
    const front = plastic(shirtTex(L));
    const torso = new THREE.Mesh(new RoundedBoxGeometry(2, 2, 1, 3, 0.1), [side, side, side, side, front, side]);
    torso.position.set(0, 3, 0); torso.castShadow = true; torso.receiveShadow = true; this.hips.add(torso);
    if (L.apron) box(this.hips, 1.5, 1.7, 0.06, L.apron, 0, 2.8, 0.53);
    if (L.sash) { const s = box(this.hips, 0.42, 2.6, 1.08, L.sash, 0, 3, 0); s.rotation.z = 0.75; }
    // arms: sleeve + skin, hands a shade darker at the very end
    const long = (L.sleeves ?? (L.top === "jacket" || L.top === "suit" || L.top === "hoodie" ? "long" : "short")) === "long";
    for (const [g, x] of [[this.armL, -1.5], [this.armR, 1.5]] as const) {
      g.position.set(x, 3.9, 0); this.hips.add(g);
      // one sleeve part and one skin part (arm + hand), same width so the arm reads as a single piece
      const sl = long ? 1.62 : 0.9, top = 0.1, bottom = -1.93;
      box(g, 1, sl, 1, L.shirt, 0, top - sl / 2, 0);
      box(g, 0.99, top - sl - bottom, 0.99, L.skin, 0, (top - sl + bottom) / 2, 0);
    }
    this.armR.add(this.prop); this.prop.position.set(0, -1.9, 0.3);
    // head: rounded block, decal face on +z
    this.head.position.set(0, 4, 0); this.hips.add(this.head);
    const sk = toon(L.skin);
    this.faceMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55 });
    const hm = new THREE.Mesh(headGeo, [sk, sk, sk, sk, this.faceMat, sk]);
    hm.position.y = 0.68; hm.castShadow = true; hm.receiveShadow = true;
    this.head.add(hm);
    // hair: a separate moulded piece sitting on the head
    const hs = L.hairStyle ?? "short", H = L.hair;
    if (hs !== "bald") {
      box(this.head, 1.42, 0.34, 1.42, H, 0, 1.36, -0.02);           // crown
      box(this.head, 1.42, 1.0, 0.3, H, 0, 0.92, -0.58);             // back
      box(this.head, 0.22, 0.7, 1.2, H, -0.62, 1.06, -0.1);          // sides
      box(this.head, 0.22, 0.7, 1.2, H, 0.62, 1.06, -0.1);
      box(this.head, 1.1, 0.26, 0.26, H, -0.08, 1.2, 0.58);          // fringe, above the eyes
      if (hs === "pony") box(this.head, 0.5, 1.0, 0.5, H, 0, 0.7, -0.92);
      if (hs === "bob") { box(this.head, 0.28, 1.05, 1.3, H, -0.66, 0.78, -0.05); box(this.head, 0.28, 1.05, 1.3, H, 0.66, 0.78, -0.05); }
      if (hs === "messy" || hs === "spiky") {
        const sp = [[-0.45, 0.35, 0.42, 0.25], [0.05, 0.5, 0.36, -0.15], [0.48, 0.32, 0.36, 0.35], [-0.2, 0.42, 0.34, -0.45], [0.32, 0.55, 0.3, 0.05]];
        sp.forEach(([x, h, w, z], i) => { const b = box(this.head, w, h, w, H, x, 1.5 + h / 2, z); b.rotation.z = (i % 2 ? 1 : -1) * 0.28; b.rotation.x = 0.18 * (i - 2); });
      }
    }
    // hat stack (Hat Town's rule; unused in Cloud Town)
    this.hat.position.y = hs === "messy" ? 2.05 : 1.55;
    this.head.add(this.hat);
    const hw = L.hatW ?? 1.36;
    for (let i = 0; i < maxHat; i++) {
      const c = i % 2 ? (L.hat2 ?? shade(L.hat, 0.86)) : L.hat;
      const b = box(this.hat, hw, HAT_H, hw, c, 0, HAT_H / 2 + i * HAT_H, 0);
      b.visible = false;
      this.blocks.push(b);
    }
  }
  /** n blocks; the newest pops in over 6 frames when it appeared `since` frames ago; wobble grows with height */
  setHat(n: number, since = 99, wob = 0, t = 0) {
    this.blocks.forEach((b, i) => {
      b.visible = i < n;
      if (!b.visible) return;
      const top = i === n - 1 && since < 6;
      const s = top ? [0.2, 0.7, 1.15, 1.18, 1.06, 1][since] : 1;
      b.scale.set(s, s, s);
      const h = i / Math.max(1, n);
      b.position.x = wob * Math.sin(t * 0.13 + i * 0.15) * h * h;
      b.position.z = wob * 0.5 * Math.cos(t * 0.11 + i * 0.12) * h * h;
    });
  }
  hatTop(n: number) {
    const v = new THREE.Vector3(0, this.hat.position.y + n * HAT_H + 0.4, 0);
    return this.head.localToWorld(v);
  }
  setFace(e: Expr, talk = false, blink = false) {
    const t = faceTex(this.look.skin, e, talk, blink);
    if (this.faceMat.map !== t) { this.faceMat.map = t; this.faceMat.needsUpdate = true; }
  }
}

export const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex); c.multiplyScalar(k); return "#" + c.getHexString();
};
