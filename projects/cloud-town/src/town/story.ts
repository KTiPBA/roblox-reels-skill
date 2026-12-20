// "Cloud Town": shot plan + per-frame direction. The voice is the clock: every cut, pop and face change is
// anchored to a word of the Thai script with A(line, "text"), which finds the word that holds that text,
// so the plan survives new word times and different Thai word splits. Camera keys are fractions of each
// shot (t = 0..1), so a shot stretches with its words. Camera grammar from cartoon-3d-short (smootherstep
// glides, every hold creeps in, flip-kicks on impacts); framing from roblox-in-this-town.
import * as THREE from "three";
import words from "./words.json";
import { smooth, makeSticker, poseSticker, Sticker, box } from "./kit";
import { World, skyMat, SKY_TOP, SKY_HOR, GREY_TOP, GREY_HOR } from "./world";
import { Char, Expr } from "./chars";
import { countAt } from "./clouds";

export const FPS = 30;
type Wd = { w: string; line: number; s: number; e: number };
const WORDS = words as Wd[];
const byLine: Wd[][] = [];
for (const w of WORDS) (byLine[w.line] ||= []).push(w);
const clean = (s: string) => s.replace(/[^\u0e01-\u0e4fA-Za-z0-9]/g, "");
/** frame at which the word holding `needle` (its nth occurrence in script line l) starts; "" = first word */
export const A = (l: number, needle = "", nth = 0) => {
  const ws = byLine[l];
  if (!ws) throw new Error(`no line ${l} in words.json`);
  let txt = ""; const starts: number[] = [];
  ws.forEach((w) => { starts.push(txt.length); txt += clean(w.w); });
  let at = -1;
  for (let k = 0; k <= nth; k++) at = txt.indexOf(clean(needle), at + 1);
  if (at < 0) throw new Error(`no "${needle}" in line ${l}`);
  let i = 0; while (i + 1 < ws.length && starts[i + 1] <= at) i++;
  return Math.round(ws[i].s * FPS);
};
const L = (l: number) => A(l);
export const TOTAL = Math.ceil((WORDS[WORDS.length - 1].e + 1.6) * FPS);

type V = [number, number, number];
type Key = { t: number; p: V; l: V; fov: number };
type Shot = { a: number; name: string; keys: Key[]; creep?: number; open?: boolean };
const k = (t: number, p: V, l: V, fov: number): Key => ({ t, p, l, fov });

const H: V = [3, 0, -5];          // hero spot in the square
const P: V = [6.8, 0, -4.2];      // Tonhom
const KID: V = [9, 0, 6];
const BAKER: V = [-15, 0, -13];
const MAYOR0: V = [0, 1.2, -18.6]; // on the town hall steps
const SELLER: V = [15, 0, -11.6];
const ROAD = (u: number): V => [3, 0, 46 + 26 * u]; // the hero walking out of town, for "it follows me"

export const SHOTS: Shot[] = [
  { a: 0, name: "hook-fred", keys: [k(0, [0.2, 6.6, 11.5], [-3, 5.6, 2], 50), k(1, [-0.4, 6.9, 10.2], [-3, 6.2, 2], 50)] },
  { a: A(0, "เมฆฝน") - 3, name: "fred-cloud", keys: [k(0, [-0.6, 5.2, 9.6], [-3, 6.6, 2], 52)], creep: 0.004 },
  { a: A(0, "ลอย") - 2, name: "fred-walk", keys: [k(0, [-3.5, 6.6, 12.5], [-3, 6.0, 2], 52), k(1, [4.5, 6.6, 12.5], [5, 6.0, 2], 52)] },
  { a: L(1) - 2, name: "kid", keys: [k(0, [9.6, 3.6, 12.5], [9, 3.9, 6], 50)], creep: 0.004 },
  { a: L(2) - 2, name: "baker", keys: [k(0, [-11.0, 6.0, -3.0], [-15, 5.6, -13], 52), k(1, [-11.6, 6.4, -4.2], [-15, 6.0, -13], 52)] },
  { a: A(2, "ส่วน") - 2, name: "mayor", keys: [k(0, [0.6, 3.0, -9.5], [0, 6.5, -18.6], 56), k(1, [0.4, 3.4, -10.2], [0, 13.5, -18.6], 58)] },
  { a: L(3) - 2, name: "shop", keys: [k(0, [6, 7.5, 2], [14, 4.5, -13], 52), k(1, [8, 7.6, 1], [14.5, 4.5, -13], 52)] },
  { a: A(3, "ที่สุด") - 2, name: "seller", keys: [k(0, [15.2, 5.6, -4.6], [15, 5.0, -11.6], 48)], creep: 0.004 },
  { a: L(4) - 2, name: "ceiling", keys: [k(0, [2, 1.6, 6], [0, 11, -20], 60), k(1, [2, 1.8, 6], [0, 17, -16], 60)] },
  { a: A(4, "ไม่มี") - 2, name: "shrug", keys: [k(0, [-1.6, 5.6, 12.5], [-2, 5.6, 6], 50)], creep: 0.003 },
  { a: L(5) - 2, name: "drone-crowd", keys: [k(0, [-5, 24, 24], [2, 3, -5], 55), k(1, [1, 21, 19], [2.5, 3, -6], 55)] },
  { a: A(5, "ยกเว้น") - 2, name: "hero-except-me", keys: [k(0, [3.0, 5.6, 2.8], [3, 5.6, -5], 50)], creep: 0.003 },
  { a: L(6) - 2, name: "hero-never", keys: [k(0, [4.4, 6.2, 4.0], [3, 5.6, -5], 48)], creep: 0.0035 },
  { a: L(7) - 3, name: "two-shot", keys: [k(0, [4.9, 7.4, 6.8], [4.9, 5.0, -4.6], 52)], creep: 0.0025 },
  { a: A(7, "เป็นไปไม่ได้") - 2, name: "ots-tonhom", keys: [k(0, [0.4, 6.1, -3.2], [6.8, 5.0, -4.2], 46)], creep: 0.003 },
  { a: L(8) - 2, name: "steal", keys: [k(0, [4.9, 5.2, 2.6], [4.9, 4.4, -4.6], 50)], creep: 0.003 },
  { a: L(9) - 2, name: "hero-smile", keys: [k(0, [3.8, 5.6, 2.6], [3, 5.4, -5], 50)], creep: 0.003 },
  { a: L(10) - 2, name: "dog-story", keys: [k(0, [1.8, 5.2, -1.0], [6.8, 4.2, -4.2], 52)], creep: 0.003 },
  { a: L(11) - 2, name: "square-clouds", keys: [k(0, [3.5, 12.5, 17], [3.8, 5, -5], 52), k(1, [3.5, 11, 14], [3.8, 5.5, -5], 52)] },
  { a: A(11, "ฉัน") - 2, name: "hero-cry", keys: [k(0, [3.0, 5.6, 2.6], [3, 5.2, -5], 48)], creep: 0.003 },
  { a: L(12) - 2, name: "still-none", keys: [k(0, [3.2, 6.2, 4.2], [3, 5.7, -5], 52)], creep: 0.0025 },
  { a: L(13) - 2, name: "tonhom-up", keys: [k(0, [3.2, 3.4, -1.6], [6.8, 6.4, -4.2], 55)], creep: 0.003 },
  { a: A(13, "สูง") - 2, name: "crane", keys: [k(0, [3.3, 6.6, -0.9], [3, 8, -5], 55), k(0.5, [3.5, 26, 2.5], [3, 40, -5], 55), k(1, [3.9, 46, 6], [3, 62, -5], 55)] },
  { a: L(14) - 2, name: "reveal", open: true, keys: [k(0, [240, 140, 320], [3, 25, -5], 46), k(1, [300, 190, 420], [3, 25, -5], 46)] },
  { a: A(14, "มัน") - 2, name: "follow", open: true, keys: [k(0, [70, 9, 95], [3, 4, 46], 40), k(1, [70, 9, 121], [3, 4, 72], 40)] },
  { a: L(15) - 2, name: "edge", open: true, keys: [k(0, [10, 4, 340], [3, 30, -5], 55), k(1, [8, 4, 325], [3, 31, -5], 55)] },
  { a: L(16) - 2, name: "fourth-wall", keys: [k(0, [3.4, 6.3, 2.8], [3, 5.5, -5], 50)], creep: 0.0022 },
];
const S = (name: string) => SHOTS.findIndex((s) => s.name === name);
const KICKS = [A(1, "เมฆ"), A(8, "แย่ง"), A(14, "")];
export const FLASH_AT = L(14) - 2;
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1].a <= f) i++; return i; };

const lerp3 = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shotU = (f: number) => { const i = shotAt(f), a = SHOTS[i].a, b = i + 1 < SHOTS.length ? SHOTS[i + 1].a : TOTAL; return Math.min(1, Math.max(0, (f - a) / Math.max(1, b - a))); };
export const camAt = (f: number) => {
  const s = SHOTS[shotAt(f)], K = s.keys, u = shotU(f);
  let p = K[0].p, l = K[0].l, fov = K[0].fov;
  for (let i = 0; i + 1 < K.length; i++) {
    if (u >= K[i].t) {
      const t = smooth((u - K[i].t) / Math.max(1e-6, K[i + 1].t - K[i].t));
      p = lerp3(K[i].p, K[i + 1].p, t); l = lerp3(K[i].l, K[i + 1].l, t); fov = K[i].fov + (K[i + 1].fov - K[i].fov) * t;
    }
  }
  const c = (s.creep ?? 0.0012) * (f - s.a);
  p = lerp3(p, l, Math.min(0.35, c));
  let kick = 0;
  for (const kf of KICKS) { const d = f - kf; if (d >= 0 && d < 7) kick += (d % 2 ? -1 : 1) * (1 - d / 7) * 0.22; }
  return { p, l: [l[0] + kick, l[1] + kick * 0.6, l[2]] as V, fov, roll: kick * 0.04 };
};

// ---------------- direction ----------------
const faceTo = (c: Char, x: number, z: number) => { c.root.rotation.y = Math.atan2(x - c.root.position.x, z - c.root.position.z); };
const place = (c: Char, v: V, look?: [number, number]) => { c.root.position.set(v[0], v[1], v[2]); if (look) faceTo(c, look[0], look[1]); };
const talking = (f: number, wins: [number, number][]) => wins.some(([a, b]) => f >= a && f < b) && ((f >> 2) & 1) === 0;
const blinkAt = (f: number, seed: number) => ((f + Math.floor(seed * 37)) % 67) < 3;
const rest = (c: Char) => { c.armL.rotation.set(0, 0, 0); c.armR.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); c.hips.rotation.set(0, 0, 0); c.hips.position.y = 0; c.legL.rotation.set(0, 0, 0); c.legR.rotation.set(0, 0, 0); };
const breathe = (c: Char, f: number, seed: number, frozen: boolean) => { if (!frozen) c.hips.position.y = Math.sin(f * 0.09 + seed) * 0.03; };
const walk = (c: Char, f: number, s: number, k = 0.25) => {
  const sw = Math.sin(f * k + s) * 0.45;
  c.legL.rotation.x = sw; c.legR.rotation.x = -sw; c.armL.rotation.x = -sw * 0.7; c.armR.rotation.x = sw * 0.7;
  c.hips.position.y = Math.abs(Math.cos(f * k + s)) * 0.08;
};
const lookUp = (c: Char, a = -0.45) => { c.head.rotation.x = a; };

const TOWN: [number, number][] = [[-7, 0], [-9, -9.5], [-9, 6.5], [-8, 3.5], [18, 4], [-12, 9], [-14, 4], [20, 8], [-16, -2], [-18, -8], [-4, -10.5], [-6, -12], [-14, 14], [14, 15], [-22, 2], [-20, 12]];
// the crowd stands in two groups at the sides of the hero, never behind her: in her close-ups the space
// above her head must stay empty of other people's clouds
const RING: [number, number][] = [
  [-4, -2], [-5, -6], [-6.5, -10], [-8, -3.5], [-9, -8], [-10.5, -12], [-3.5, -13], [-7, -15],
  [11, -1], [12.5, -5], [14.5, -1.5], [16, -6], [17.5, -2], [11.5, 1.5], [14, 3], [18, 1],
];
const QUIET = [L(12) - 2, A(13, "มอง")];
const GREY = new THREE.Color(GREY_HOR), BLUE = new THREE.Color(SKY_HOR);

export class Director {
  stickers: Sticker[] = [];
  splat: THREE.Mesh;
  constructor(public w: World) {
    const c = w.cast, R = w.root;
    const add = (s: Sticker) => { this.stickers.push(s); R.add(s.sprite); };
    const over = (ch: Char, y: number, x = 1.8) => () => ch.root.localToWorld(new THREE.Vector3(x, y, 0));
    add(makeSticker("+1", "#ffd21f", 0.8, A(1, "เมฆ"), 24, over(c.kid, 11.5, 2.4)));
    add(makeSticker("3", "#ffffff", 1.5, A(2, "สาม"), 28, over(c.baker, 9.5, 2.6)));
    add(makeSticker("12", "#ffffff", 2.0, A(2, "สิบสอง"), 34, new THREE.Vector3(-3.2, 12.5, -18.2)));
    add(makeSticker("ขายดี!", "#7cf08a", 1.2, A(3, "ขายดี"), 30, new THREE.Vector3(15, 8.6, -14)));
    add(makeSticker("?", "#ffd21f", 1.0, A(4, "แดด"), 26, over(w.extras[2], 7.6, 1.6)));
    add(makeSticker("0 หยด", "#7cc7ff", 1.0, A(6, "สัก"), 34, new THREE.Vector3(3.9, 7.4, -5)));
    add(makeSticker("???", "#ffd21f", 1.1, A(7, "เป็นไปไม่ได้"), 26, new THREE.Vector3(6.8, 8.6, -4.2)));
    add(makeSticker("!!!", "#ff5a4a", 0.9, A(8, "แย่ง"), 22, new THREE.Vector3(4.9, 6.6, -4.6)));
    add(makeSticker("...", "#ffffff", 1.0, A(9, "ไม่มี"), 24, new THREE.Vector3(3, 7.6, -5)));
    add(makeSticker("0", "#ffffff", 1.2, A(12, "ไม่มี"), 30, new THREE.Vector3(3, 8.0, -5)));
    add(makeSticker("!!!", "#ff5a4a", 0.8, A(13, "มอง"), 20, new THREE.Vector3(7.4, 7.0, -4.2)));
    add(makeSticker("ฉัน", "#ffd21f", 14, A(14, "ฉัน"), 40, () => c.hero.root.localToWorld(new THREE.Vector3(0, 26, 0))));
    add(makeSticker("?", "#ffd21f", 0.9, A(16, "กี่"), 30, new THREE.Vector3(4.2, 7.6, -5)));
    this.splat = box(R, 0.9, 0.12, 0.7, "#ff9ec4", KID[0] + 0.6, 0.06, KID[2] + 1.0, 0.03);
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene?: THREE.Scene) {
    const w = this.w, c = w.cast, si = shotAt(f), shot = SHOTS[si].name, u = shotU(f);
    const frozen = f >= QUIET[0] && f < QUIET[1];
    const lookingUp = f >= A(13, "มอง") && si < S("reveal");
    Object.values(c).forEach(rest); w.extras.forEach(rest); w.queue.forEach(rest);

    // ---- camera, sky, fog: the "sky" is grey from inside the town, blue only once we leave it
    const ca = camAt(f);
    cam.position.set(...ca.p); cam.fov = ca.fov; cam.up.set(0, 1, 0); cam.lookAt(...ca.l);
    cam.rotateZ(ca.roll); cam.far = 3000; cam.updateProjectionMatrix();
    const open = !!SHOTS[si].open;
    skyMat.uniforms.top.value.set(open ? SKY_TOP : GREY_TOP); skyMat.uniforms.hor.value.set(open ? SKY_HOR : GREY_HOR);
    if (scene && scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(open ? BLUE : GREY); scene.fog.near = open ? 700 : 70; scene.fog.far = open ? 2600 : 330;
    }

    // ---- hero (hidden until "except me"), the giant cloud above her
    const heroOn = si >= S("drone-crowd");
    c.hero.root.visible = heroOn;
    const hp: V = shot === "follow" ? ROAD(u) : H;
    place(c.hero, hp); c.hero.root.rotation.y = 0;
    w.big.position.set(hp[0], 52, hp[2]);
    let he: Expr = "smug", htalk: [number, number][] = [];
    const ice = w.ice;
    if (shot === "follow") { c.hero.root.rotation.y = 0; walk(c.hero, f, 0, 0.3); he = "neutral"; }
    if (shot === "hero-never") { he = "proud"; c.hero.armR.rotation.z = Math.PI * 0.86; c.hero.armL.rotation.z = -Math.PI * 0.86; }
    if (si >= S("two-shot") && si <= S("tonhom-up")) faceTo(c.hero, P[0], P[2]);
    if (shot === "two-shot") he = "smile";
    if (shot === "ots-tonhom") he = "smile";
    if (shot === "steal") { he = f >= A(8, "แย่ง") ? "worried" : "smile"; }
    if (shot === "hero-smile") { he = "smile"; c.hero.root.rotation.y = 0.55; c.hero.head.rotation.z = 0.08; }
    if (shot === "dog-story") he = f >= A(10, "หมา") ? "sad" : "neutral";
    if (shot === "square-clouds" || shot === "hero-cry" || shot === "still-none" || shot === "tonhom-up" || shot === "crane") { he = f >= A(11, "ฉัน") || shot !== "square-clouds" ? "cry" : "sad"; }
    if (shot === "hero-cry" || shot === "still-none") { c.hero.root.rotation.y = 0; c.hero.armL.rotation.x = -0.6; c.hero.armR.rotation.x = -0.6; c.hero.armL.rotation.z = 0.3; c.hero.armR.rotation.z = -0.3; }
    if (shot === "fourth-wall") { c.hero.root.rotation.y = 0; he = f >= A(16, "กี่") ? "wink" : "smile"; c.hero.armL.rotation.z = -0.25; c.hero.armR.rotation.z = 0.25; htalk = []; }
    breathe(c.hero, f, 1, frozen);
    c.hero.setFace(he, talking(f, htalk), he !== "wink" && he !== "cry" && !frozen && blinkAt(f, 0.3));

    // ---- the ice cream: the kid's (dropped), then the hero's (stolen by Tonhom)
    const dropAt = SHOTS[S("kid")].a + 5;
    const stealAt = A(8, "แย่ง") + 4, eatAt = A(8, "กิน");
    if (f < SHOTS[S("drone-crowd")].a) { if (ice.g.parent !== c.kid.prop) c.kid.prop.add(ice.g); ice.scoop.visible = f < dropAt; }
    else if (f < stealAt) { if (ice.g.parent !== c.hero.prop) c.hero.prop.add(ice.g); ice.scoop.visible = true; }
    else { if (ice.g.parent !== c.tonhom.prop) c.tonhom.prop.add(ice.g); ice.scoop.visible = true; }
    const eaten = Math.min(1, Math.max(0, (f - eatAt) / 20));
    ice.scoop.scale.set(1, f >= stealAt ? 1 - eaten * 0.7 : 1, 1);
    ice.g.visible = f < SHOTS[S("kid")].a + 40 || (f >= SHOTS[S("drone-crowd")].a && f < SHOTS[S("hero-smile")].a);
    this.splat.visible = f >= dropAt && f < SHOTS[S("drone-crowd")].a;
    if (heroOn && f < stealAt) { c.hero.armR.rotation.x = Math.min(c.hero.armR.rotation.x, -1.1); }

    // ---- Fred (the hook): sad -> first cloud -> walks, the cloud follows him
    const fredWalk = shot === "fred-walk";
    place(c.fred, fredWalk ? [-3 + 8 * u, 0, 2] : [-3, 0, 2]);
    c.fred.root.rotation.y = fredWalk ? Math.PI / 2 - 0.35 : -0.45;
    if (fredWalk) walk(c.fred, f, 2);
    const fc = countAt([[0, 0], [A(0, "เมฆฝน"), 1]], f);
    w.clouds.get(c.fred)!.set(fc.n, fc.since, f);
    c.fred.setFace(f >= A(0, "เศร้า") ? "sad" : "neutral", false, blinkAt(f, 0.7));
    breathe(c.fred, f, 2, frozen);
    if (si >= S("drone-crowd")) { const r = RING[11]; place(c.fred, [r[0], 0, r[1]], [H[0], H[2]]); c.fred.setFace(lookingUp ? "awe" : "sad", false, false); if (lookingUp) lookUp(c.fred); }

    // ---- the kid: drops the ice cream, one little cloud
    place(c.kid, si >= S("drone-crowd") ? [-1.5, 0, 3] : KID, [KID[0] + 0.5, KID[2] + 6]);
    if (si < S("drone-crowd")) { c.kid.armR.rotation.x = f < dropAt ? -1.1 : -0.3; }
    const kc = countAt([[0, 0], [A(1, "เมฆ"), 1]], f);
    w.clouds.get(c.kid)!.set(kc.n, kc.since, f);
    c.kid.setFace(f < dropAt ? "smile" : f < A(1, "เมฆ") ? "shocked" : "sad", false, blinkAt(f, 0.15));
    c.kid.root.visible = si <= S("kid") || si >= S("drone-crowd");

    // ---- baker auntie: three clouds, rain on the bread
    place(c.baker, si >= S("drone-crowd") ? [-1.6, 0, -9.2] : BAKER, si >= S("drone-crowd") ? [H[0], H[2]] : [-12.5, -4]);
    const bc = countAt([[0, 3], [A(11, "เมฆ") + 6, 3]], f);
    w.clouds.get(c.baker)!.set(bc.n, 99, f);
    c.baker.setFace(lookingUp ? "awe" : "sad", false, blinkAt(f, 0.2) && !frozen);
    if (lookingUp) lookUp(c.baker);
    breathe(c.baker, f, 3, frozen);

    // ---- the mayor: twelve clouds and a big black umbrella
    if (si < S("drone-crowd")) place(c.mayor, MAYOR0, [0.5, -5]); else place(c.mayor, [-7.5, 0, -18], [H[0], H[2]]);
    w.clouds.get(c.mayor)!.set(12, 99, f, true, si < S("drone-crowd") ? 8 : 7);
    c.mayor.armR.rotation.x = -0.25; c.mayor.armR.rotation.z = 0.35;
    c.mayor.setFace(lookingUp ? "shocked" : "bored", false, blinkAt(f, 0.5) && !frozen);
    if (lookingUp) lookUp(c.mayor);
    breathe(c.mayor, f, 4, frozen);

    // ---- umbrella seller (happy, no cloud) and the queue
    place(c.seller, SELLER, [15, 0]);
    c.seller.setFace(f >= A(3, "ขายดี") ? "grin" : "smile", talking(f, [[A(3, "ที่สุด"), A(3, "ที่สุด") + 24]]), blinkAt(f, 0.4));
    c.seller.armR.rotation.x = -1.3; c.seller.armR.rotation.z = 0.2;
    if (lookingUp) { c.seller.setFace("awe", false, false); lookUp(c.seller); }
    [[12.6, -10.0], [11.2, -8.6], [9.8, -7.2]].forEach(([x, z], i) => {
      const q = w.queue[i]; place(q, [x, 0, z], [x + 3, z - 2.4]);
      w.clouds.get(q)!.set(1 + (i % 2), 99, f + i * 7);
      q.armR.rotation.x = -0.5; q.setFace(lookingUp ? "awe" : "sad", false, blinkAt(f, 0.1 + i * 0.2));
      if (lookingUp) lookUp(q);
      breathe(q, f, 6 + i, frozen);
    });

    // ---- Tonhom
    if (si >= S("drone-crowd")) {
      place(c.tonhom, P, [H[0], H[2]]);
      let pe: Expr = "suspicious", pt: [number, number][] = [];
      if (shot === "two-shot") { pe = "suspicious"; c.tonhom.armL.rotation.set(0, 0, -0.55); c.tonhom.armR.rotation.set(0, 0, 0.55); }
      if (shot === "ots-tonhom") { pe = "suspicious"; pt = [[A(7, "เป็นไปไม่ได้"), A(7, "เป็นไปไม่ได้") + 26]]; c.tonhom.hips.rotation.x = 0.1; }
      if (shot === "steal") {
        pe = f >= stealAt ? "grin" : "smug";
        if (f >= A(8, "แย่ง") - 2) { c.tonhom.armR.rotation.x = -1.3; c.tonhom.armR.rotation.y = 0.4; }
        if (f >= eatAt) pt = [[eatAt, eatAt + 30]];
      }
      if (shot === "hero-smile") { pe = "suspicious"; c.tonhom.armR.rotation.x = -1.2; }
      const story = shot === "dog-story";
      w.poster.visible = story || shot === "square-clouds";
      if (story) { pe = f >= A(10, "หาย") ? "cry" : "sad"; pt = [[L(10), A(10, "หาย")]]; c.tonhom.armL.rotation.x = -0.45; c.tonhom.armR.rotation.x = -0.45; c.tonhom.armL.rotation.z = -0.3; c.tonhom.armR.rotation.z = 0.3; }
      if (shot === "square-clouds" || shot === "hero-cry" || shot === "still-none") pe = "cry";
      if (frozen) pe = "cry";
      if (lookingUp) { pe = f >= A(13, "สูง") ? "shocked" : "awe"; lookUp(c.tonhom); }
      if (si >= S("reveal")) { pe = "shocked"; lookUp(c.tonhom); c.tonhom.armL.rotation.z = -2.4; c.tonhom.armR.rotation.z = 2.4; }
      c.tonhom.setFace(pe, talking(f, pt), !frozen && pe !== "shocked" && pe !== "cry" && blinkAt(f, 0.9));
      breathe(c.tonhom, f, 5, frozen);
    } else { place(c.tonhom, [80, 0, 80]); w.poster.visible = false; }
    const tc = countAt([[0, 0], [A(10, "หาย"), 1], [A(11, "เมฆ") + 4, 2]], f);
    w.clouds.get(c.tonhom)!.set(tc.n, tc.since, f);

    // ---- the town's people: walking about early, then a ring around the hero
    const surge = A(11, "เมฆ");
    w.extras.forEach((e, i) => {
      const s = e.root.userData.seed as number, base = e.root.userData.base as number;
      const more = 1 + (i % 2);
      const n = countAt([[0, base], [surge + i * 3, base + more]], f);
      w.clouds.get(e)!.set(n.n, n.since, f + i * 9);
      if (si < S("drone-crowd")) {
        const [x, z] = TOWN[i];
        const a = f * 0.012 + s;
        place(e, [x + Math.cos(a) * 1.2, 0, z + Math.sin(a) * 1.2]);
        e.root.rotation.y = -a + Math.PI;
        walk(e, f, s);
        e.setFace(base > 0 ? "sad" : i % 2 ? "bored" : "neutral", false, blinkAt(f, s));
        if (i === 2 && shot === "shrug") { place(e, [-2, 0, 6]); e.root.rotation.y = 0.15; rest(e); lookUp(e, -0.3); e.armL.rotation.z = -0.9; e.armR.rotation.z = 0.9; e.setFace("worried", false, false); }
        if (shot === "ceiling") lookUp(e, -0.35);
      } else {
        const [x, z] = i === 11 ? [-11.5, -5] : RING[i]; // RING[11] is Fred's
        place(e, [x, 0, z], [H[0] + 1.5, H[2]]);
        let ee: Expr = i % 3 === 0 ? "suspicious" : i % 3 === 1 ? "neutral" : "bored";
        if (f >= surge) ee = i % 2 ? "cry" : "sad";
        if (frozen) ee = "sad";
        if (lookingUp || si >= S("reveal")) { ee = i % 2 ? "shocked" : "awe"; lookUp(e); }
        e.setFace(ee, false, !frozen && !lookingUp && blinkAt(f, s));
        breathe(e, f, s, frozen);
      }
    });

    w.root.updateMatrixWorld(true);
    this.stickers.forEach((s) => poseSticker(s, f));
  }
}
