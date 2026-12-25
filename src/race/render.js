// Draws the race: track, cars, effects, and the light. Every frame a small
// "light map" is built (ambient + lamps, headlights, fire...), where solid
// things cast shadows away from each light; the scene is multiplied by it.
// The sun or moon adds long directional shadows, and tall things lean away
// from the camera like in the old top-down games.
import { L } from './i18n.js';
import { v2, fromAngle } from '../vec.js';
import { drawSprite } from '../sprites.js';
import { dressed } from './kit.js';
import { GEAR } from './cars.js';
import { THEMES } from './themes.js';

const LEAN = 0.012;           // how much height (m) pushes things outwards from the camera
const LIGHT_SCALE = 1 / 4;    // light map resolution
const THIN = new Set(['rail', 'tree', 'derrick', 'flare', 'pump']); // light goes through or round these
// How much to draw: sharpness (dots per pixel), particles, whose light casts
// moving shadows (2 = every light, 1 = the player's headlights), light trails.
const QUALITY = { low: { dpr: 1, parts: 200, shadows: 0, trails: false }, mid: { dpr: 1.5, parts: 400, shadows: 1, trails: true }, high: { dpr: 2, parts: 700, shadows: 2, trails: true } };
let Q = QUALITY.high;
export function setQuality(id) { Q = QUALITY[id] ?? QUALITY.high; }
const MAX_SKIDS = 2600;

export const SKIES = {
    night: { name: 'Éjszaka', ambient: '#323963', sun: { x: 0.55, y: -0.5, a: 0.28 }, lamps: 1, head: 1 },
    sunset: { name: 'Alkony', ambient: '#b98573', sun: { x: -1.5, y: -0.55, a: 0.42 }, lamps: 0.5, head: 0.5 },
    day: { name: 'Nappal', ambient: '#f3eee2', sun: { x: 0.6, y: -0.75, a: 0.38 }, lamps: 0, head: 0 },
};

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const shade = (hex, k) => { // k < 0 darker, > 0 lighter
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

// ---------- images ----------
// The cars' pictures, cut out of the vehicle atlas, plus a burnt-out version.
export async function loadCarSprites(cars) {
    const doc = await (await fetch('concept/vehicle-atlas-dr.json')).json();
    const img = new Image();
    img.src = 'concept/' + doc.atlas;
    await img.decode();
    const out = { wrecks: cutWrecks(img, doc) };
    for (const c of cars) {
        const own = c.sprite ? null : tankerPicture(img, doc.sprites.find((x) => x.id === 's95'));
        const s = own ? { x: 0, y: 0, w: own.width, h: own.height } : doc.sprites.find((x) => x.id === c.sprite), cut = canvasOf(s.w, s.h), g = cut.getContext('2d', { willReadFrequently: true });
        g.drawImage(own ?? img, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
        const d = g.getImageData(0, 0, s.w, s.h);
        for (let i = 3; i < d.data.length; i += 4) if (d.data[i] < 200) d.data[i] = 0; // soft halo
        g.putImageData(d, 0, 0);
        const burnt = canvasOf(s.w, s.h), b = burnt.getContext('2d');
        b.drawImage(cut, 0, 0);
        b.globalCompositeOperation = 'source-atop';
        b.fillStyle = 'rgba(14,11,10,0.8)';
        b.fillRect(0, 0, s.w, s.h);
        const box = { x: 0, y: 0, w: s.w, h: s.h }, front = { x: 0, y: -1 };
        out[c.id] = { live: { image: cut, box, front }, burnt: { image: burnt, box, front } };
    }
    return out;
}
// The convoy's tanker: a tractor from the atlas pulling a riveted tank. Front is up.
function tankerPicture(img, cab) {
    const W = 128, H = 600, c = canvasOf(W, H), g = c.getContext('2d');
    g.fillStyle = '#211d1a'; g.fillRect(16, 150, W - 32, H - 156);
    for (const y of [420, 462, 504, 546]) { g.fillStyle = '#121113'; g.fillRect(0, y, 18, 34); g.fillRect(W - 18, y, 18, 34); }
    const steel = g.createLinearGradient(6, 0, W - 6, 0);
    [[0, '#4d463c'], [0.18, '#a89b82'], [0.42, '#efe5cd'], [0.6, '#d2c5a8'], [0.85, '#8c7d64'], [1, '#3e372e']].forEach(([k, v]) => steel.addColorStop(k, v));
    g.fillStyle = steel; g.strokeStyle = '#2a241d'; g.lineWidth = 3;
    g.beginPath(); g.roundRect(8, 176, W - 16, H - 184, 30); g.fill(); g.stroke();
    g.fillStyle = 'rgba(190,52,34,0.85)'; g.fillRect(9.5, 262, W - 19, 26); g.fillRect(9.5, 486, W - 19, 26);
    g.strokeStyle = 'rgba(50,40,30,0.55)'; g.lineWidth = 2; g.beginPath();
    for (const y of [230, 318, 388, 456, 540]) { g.moveTo(9, y); g.lineTo(W - 9, y); } g.stroke();
    g.fillStyle = 'rgba(120,70,35,0.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(18 + (i * 37) % 92, 190 + (i * 97) % 380, 3 + (i % 4) * 2, 5 + (i % 5) * 3, i, 0, 7); g.fill(); }
    g.fillStyle = '#4a4238'; g.fillRect(W / 2 - 9, 200, 18, 370); // walkway and hatches
    g.strokeStyle = '#8f836c'; g.lineWidth = 2; g.beginPath(); for (let y = 206; y < 566; y += 9) { g.moveTo(W / 2 - 8, y); g.lineTo(W / 2 + 8, y); } g.stroke();
    for (const y of [245, 352, 422, 530]) { g.fillStyle = '#6d6250'; g.beginPath(); g.arc(W / 2, y, 17, 0, 7); g.fill(); g.strokeStyle = '#2a241d'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#b8ab8f'; g.beginPath(); g.arc(W / 2, y, 8, 0, 7); g.fill(); }
    g.drawImage(img, cab.x, cab.y, cab.w, cab.h, 4, 0, W - 8, 200);
    return c;
}
// Rusty bodies for the scrap heaps, from the same atlas.
function cutWrecks(img, doc) {
    return ['s3', 's4', 's5', 's16', 's18', 's25', 's29', 's30', 's37', 's39', 's42', 's46', 's50', 's57', 's61'].map((id) => {
        const s = doc.sprites.find((x) => x.id === id), c = canvasOf(s.w, s.h), g = c.getContext('2d');
        g.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(82,48,26,0.42)'; g.fillRect(0, 0, s.w, s.h);
        g.fillStyle = 'rgba(14,10,8,0.85)'; g.fillRect(s.w * 0.2, s.h * 0.26, s.w * 0.6, s.h * 0.13); g.fillRect(s.w * 0.22, s.h * 0.74, s.w * 0.56, s.h * 0.1); // no windows left
        return c;
    });
}
export async function loadAsphalt() {
    const img = new Image();
    img.src = 'concept/asphalt.webp';
    await img.decode();
    return tiled((g, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.drawImage(img, i * 128, j * 128); }, 8, 128, 5.7 * 8);
}
function tiled(paint, n, px, metres) {
    const c = canvasOf(n * px, n * px);
    paint(c.getContext('2d'), n);
    return { image: c, size: metres };
}
function groundTile(theme) {
    return tiled((g) => {
        g.fillStyle = theme.ground;
        g.fillRect(0, 0, 768, 768);
        for (let i = 0; i < 2600; i++) {
            const x = Math.random() * 768, y = Math.random() * 768, r = Math.random() < 0.06 ? 8 + Math.random() * 26 : 0.6 + Math.random() * 2.4;
            g.fillStyle = theme.specks[i % 4];
            g.globalAlpha = r > 5 ? 0.13 : 0.55;
            for (const ox of [-768, 0, 768]) for (const oy of [-768, 0, 768]) { // wraps round the edges
                if (x + ox < -40 || x + ox > 808 || y + oy < -40 || y + oy > 808) continue;
                g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.7, i, 0, 7); g.fill();
            }
        }
    }, 1, 768, 42);
}
// Round glow and headlight cone, white; tinted copies are cached per colour.
const sprites = new Map();
function lightSprite(kind, color) {
    const key = kind + color;
    let c = sprites.get(key);
    if (c) return c;
    const N = 128;
    c = canvasOf(N, N);
    const g = c.getContext('2d'), n = parseInt(color.slice(1), 16), d = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = (x - 63.5) / 64, dy = (y - 63.5) / 64, r = Math.hypot(dx, dy);
        let a = Math.max(0, 1 - r) ** (kind === 'halo' ? 2.6 : 1.6);
        if (kind === 'cone') {
            // two beams, bright in the middle, with a little spill round the car
            const t = Math.abs(Math.atan2(dy, dx));
            a = Math.min(1, Math.max(0, 1 - r) ** 0.9 * Math.max(0, 1 - (t / 0.5) ** 2) * 1.05 + Math.max(0, 1 - r * 7) * 0.5);
        }
        const i = (y * N + x) * 4;
        d.data[i] = n >> 16; d.data[i + 1] = (n >> 8) & 255; d.data[i + 2] = n & 255; d.data[i + 3] = a * 255;
    }
    g.putImageData(d, 0, 0);
    sprites.set(key, c);
    return c;
}

// Crown radius and height of a tree (the atlas has some very small dead ones).
const treeSize = (e) => { const r = Math.max(1.6, e.plant.radius); return { r, h: e.plant.flat ? 0.3 : Math.min(4, r * 1.1), leafy: !e.bare }; };

export class RaceView {
    constructor(canvas, race, skyId, art) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.race = race; this.track = race.track; this.art = art;
        this.theme = THEMES[race.track.def.theme];
        this.sky = SKIES[skyId]; this.skyId = skyId;
        if (skyId === 'day' && this.theme.day) this.sky = { ...this.sky, ambient: this.theme.day, sun: { ...this.sky.sun, a: 0.2 } }; // behind the ash
        this.groundTile = groundTile(this.theme);
        this.lightMap = canvasOf(8, 8); this.lightCtx = this.lightMap.getContext('2d');
        this.shade = canvasOf(8, 8); this.shadeCtx = this.shade.getContext('2d');
        const p = (race.player ?? race.racers[0]).car.body.pos;
        this.cam = { x: p.x, y: p.y, z: 18, shake: 0 };
        this.t = 0;
        this.trails = new Map(); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.particles = []; this.skids = []; this.skidAt = 0; this.lastSkid = new Map();
        this.rings = []; this.flakes = null;
        this.scorch = []; this.flashes = []; this.tracers = [];
        this.buildPaths();
    }

    // Static shapes, once.
    buildPaths() {
        const T = this.track, M = T.main;
        // the main road in stretches, so that only those in sight are drawn
        this.stretches = [];
        const LONG = 20, count = Math.floor(M.pts.length / LONG);
        for (let c = 0; c < count; c++) {
            const i0 = c * LONG, i1 = c === count - 1 ? M.pts.length : i0 + LONG, mid = M.at(M.pts[(i0 + i1) >> 1].s);
            const st = { x: mid.x, y: mid.y, r: (i1 - i0) * M.step * 0.5 + M.width, top: new Path2D(), sides: new Path2D(), mid: new Path2D(), posts: [], edges: new Path2D(), kerbs: new Path2D() };
            const line = (p, lat, from, to, dir = 1, start = true) => { for (let i = from; dir > 0 ? i <= to : i >= to; i += dir) { const q = M.at(i * M.step, lat); start ? p.moveTo(q.x, q.y) : p.lineTo(q.x, q.y); start = false; } };
            line(st.top, M.width / 2, i0, i1 + 0.1);
            line(st.top, -M.width / 2, i1, i0, -1, false);
            st.top.closePath();
            line(st.mid, 0, i0, i1);
            for (const l of [1, -1]) {
                for (let i = i0; i < i1; i += 5) st.posts.push(M.at(i * M.step, l * (M.width / 2 + 0.9)));
                line(st.sides, (l * M.width) / 2, i0, i1);
                line(st.edges, l * (M.width / 2 - 0.5), i0, i1);
                let on = false; // kerbs through the bends
                for (let i = i0; i <= i1; i++) {
                    const q = M.at(i * M.step, l * (M.width / 2 - 0.1)), bend = Math.abs(M.pts[i % M.pts.length].k) > 1 / 70;
                    if (bend) on ? st.kerbs.lineTo(q.x, q.y) : st.kerbs.moveTo(q.x, q.y);
                    on = bend;
                }
            }
            this.stretches.push(st);
        }
        const box = (pts, m) => { const X = pts.map((p) => p.x), Y = pts.map((p) => p.y); return { x0: Math.min(...X) - m, x1: Math.max(...X) + m, y0: Math.min(...Y) - m, y1: Math.max(...Y) + m }; };
        const poly = (path, get, n, close) => { for (let i = 0; i < n; i++) { const q = get(i); i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y); } if (close) path.closePath(); };
        this.side = T.branches.map((b) => { const p = new Path2D(); poly(p, (i) => b.pts[i], b.pts.length); return { p, b, box: box(b.pts, b.width) }; });
        this.iced = T.ice.map((row) => { const p = new Path2D(); for (const q of row) { p.moveTo(q.x + q.r, q.y); p.arc(q.x, q.y, q.r, 0, 6.2832); } return { p, row, box: box(row, 7) }; });
        this.waters = T.water.map((w) => { const p = new Path2D(); const q = w.pts.map(([x, y]) => v2(x, y));
            poly(p, (i) => q[i], q.length);
            const waves = [-0.4, -0.26, -0.12, 0.03, 0.17, 0.3, 0.42].map((k) => {
                const o = new Path2D();
                poly(o, (i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, d = w.width * k + Math.sin(i * 1.7 + k * 20) * 0.35; return v2(q[i].x - ((b.y - a.y) / l) * d, q[i].y + ((b.x - a.x) / l) * d); }, q.length);
                return o;
            });
            return { p, w: w.width, waves, box: box(q, w.width) };
        });
    }

    resize() {
        const dpr = Math.min(devicePixelRatio || 1, Q.dpr), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
        if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
        this.dpr = dpr;
    }

    // ---------- things that happened ----------
    onEvent(e) {
        const puff = (type, x, y, o) => this.puff(type, x, y, o), R = Math.random;
        switch (e.type) {
            case 'shot':
                this.flashes.push({ x: e.x, y: e.y, r: 9, color: '#ffcf70', life: 0.05, max: 0.05 });
                puff('fire', e.x, e.y, { size: 0.45, life: 0.06, a: e.a, v: 14 });
                break;
            case 'spark':
                for (let i = 0; i < (e.metal ? 4 : 2); i++) puff(e.metal ? 'spark' : 'chip', e.x, e.y, { v: 8 + R() * 9, life: 0.2 + R() * 0.2, size: 0.12 });
                break;
            case 'nuke':
                this.flashes.push({ x: e.x, y: e.y, r: 95, color: '#fff3c4', life: 0.9, max: 0.9 });
                this.rings.push({ x: e.x, y: e.y, life: 0.8 });
                for (let i = 0; i < 26; i++) puff('fire', e.x, e.y, { size: 2.5 + R() * 3, v: 6 + R() * 26, life: 0.5 + R() * 0.7, grow: 5 });
                for (let i = 0; i < 20; i++) puff('smoke', e.x, e.y, { size: 3 + R() * 3, v: R() * 12, life: 2 + R() * 1.6, grow: 2.4 });
                this.cam.shake = 1.9;
                break;
            case 'explosion': {
                this.flashes.push({ x: e.x, y: e.y, r: 34, color: '#ffb066', life: 0.55, max: 0.55, shadows: true });
                this.scorch.push({ x: e.x, y: e.y, r: e.radius * 0.6, rot: R() * 6 });
                if (this.scorch.length > 60) this.scorch.shift();
                for (let i = 0; i < 24; i++) puff('fire', e.x, e.y, { size: 1 + R() * 2.2, v: R() * 14, life: 0.3 + R() * 0.45, grow: 3 });
                for (let i = 0; i < 14; i++) puff('smoke', e.x, e.y, { size: 1.5 + R() * 2, v: R() * 6, life: 1 + R() * 1.4, grow: 2 });
                for (let i = 0; i < 16; i++) puff('spark', e.x, e.y, { v: 14 + R() * 22, life: 0.4 + R() * 0.5, size: 0.16 });
                const d = Math.hypot(e.x - this.cam.x, e.y - this.cam.y);
                this.cam.shake = Math.min(1.6, this.cam.shake + Math.max(0, 1.3 - d / 45));
                break;
            }
            case 'smash': for (let i = 0; i < 12; i++) puff('chip', e.x, e.y, { v: 3 + R() * 10, life: 0.5 + R() * 0.5, size: 0.3, vx: e.vel.x * 0.5, vy: e.vel.y * 0.5 }); break;
            case 'splash': for (let i = 0; i < 26; i++) puff('drop', e.x, e.y, { v: 3 + R() * 10, life: 0.4 + R() * 0.5, size: 0.5 + R() * 0.6 }); break;
            case 'land': for (let i = 0; i < 12; i++) puff('dust', e.rc.car.body.pos.x, e.rc.car.body.pos.y, { v: 3 + R() * 6, life: 0.5 + R() * 0.4, size: 0.9 }); if (e.rc.isPlayer) this.cam.shake += Math.min(0.7, e.hard * 0.07); break;
            case 'bump': {
                const p = e.rc.car.body.pos;
                for (let i = 0; i < Math.min(12, e.dv * 1.2); i++) puff('spark', p.x + (R() - 0.5) * 3, p.y + (R() - 0.5) * 3, { v: 6 + R() * 10, life: 0.25 + R() * 0.2, size: 0.12 });
                if (e.rc.isPlayer) this.cam.shake += Math.min(0.8, e.dv * 0.05);
                break;
            }
            case 'pickup': this.flashes.push({ x: e.x, y: e.y, r: 11, color: GEAR[e.what].color, life: 0.35, max: 0.35 }); break;
        }
    }
    puff(type, x, y, { v = 0, a = Math.random() * 6.283, life = 0.5, size = 1, grow = 0, vx = 0, vy = 0 } = {}) {
        if (this.particles.length > Q.parts) return;
        this.particles.push({ type, x, y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, life, max: life, size, grow, rot: Math.random() * 6 });
    }

    // Effects that follow the cars, and moving the particles along.
    update(dt) {
        this.t += dt;
        const R = Math.random, chance = (perS) => R() < perS * dt;
        for (const rc of this.race.racers) {
            const car = rc.car, b = car.body, speed = Math.hypot(b.vel.x, b.vel.y);
            if (Math.abs(b.pos.x - this.cam.x) > 110 || Math.abs(b.pos.y - this.cam.y) > 80) { for (const w of car.wheels) this.lastSkid.delete(w); continue; }
            const f = fromAngle(b.angle), hurt = 1 - rc.hp / rc.maxHp;
            if (rc.dead) {
                const age = this.race.t - rc.dead;
                if (age < 25 && chance(26)) this.puff('smoke', b.pos.x, b.pos.y, { size: 1.2, v: 1.6, life: 1.8, grow: 1.6 });
                if (age < 14 && chance(30)) this.puff('fire', b.pos.x + (R() - 0.5) * 2, b.pos.y + (R() - 0.5) * 1.5, { size: 0.9, v: 1.5, life: 0.35 });
                continue;
            }
            const tail = this.trails.get(rc) ?? this.trails.set(rc, []).get(rc), c = f.x, s = f.y;
            const end = { x: b.pos.x - c * car.halfL, y: b.pos.y - s * car.halfL, c, s, t: this.t }, was = tail[tail.length - 1];
            if (was && Math.hypot(was.x - end.x, was.y - end.y) > 8) tail.length = 0; // put back on the road
            tail.push(end);
            while (tail[0].t < this.t - (speed > 15 ? (rc.boosting ? 0.32 : 0.2) : 0.02)) tail.shift();
            const nose = { x: b.pos.x + f.x * car.halfL * 0.7, y: b.pos.y + f.y * car.halfL * 0.7 };
            if (hurt > 0.5 && chance(hurt * 26)) this.puff('smoke', nose.x, nose.y, { size: 0.7, v: 1, life: 0.9, grow: 1.6 });
            if ((hurt > 0.78 || rc.burn > 0) && chance(30)) this.puff('fire', nose.x, nose.y, { size: 0.6, v: 2, life: 0.25 });
            if (rc.flaming) for (let i = 0; i < 3; i++) { const a = rc.turret + (R() - 0.5) * 0.35; this.puff('fire', b.pos.x + Math.cos(a) * 1.8, b.pos.y + Math.sin(a) * 1.8, { size: 0.55, grow: 5, a, v: 20 + R() * 8, life: 0.3, vx: b.vel.x, vy: b.vel.y }); }
            if (rc.boosting) for (const s of [-1, 1]) this.puff('nitro', b.pos.x - f.x * car.halfL - f.y * s * 0.5, b.pos.y - f.y * car.halfL + f.x * s * 0.5, { size: 0.5, a: b.angle + Math.PI, v: 9, life: 0.12, vx: b.vel.x, vy: b.vel.y });
            if (!rc.air && speed > 9 && rc.surf !== 1 && chance(speed * 1.1)) this.puff('dust', b.pos.x - f.x * car.halfL, b.pos.y - f.y * car.halfL, { size: 0.8, v: 1.6, life: 0.8, grow: 2.2 });
            for (const w of car.wheels) {
                const mark = !w.front && !rc.air && (rc.surf === 1 || rc.surf === 4) && (w.skidding || rc.slick > 0) && speed > 3, last = this.lastSkid.get(w);
                if (!mark) { this.lastSkid.delete(w); continue; }
                if (!last) { this.lastSkid.set(w, w.world); continue; }
                if (Math.hypot(w.world.x - last.x, w.world.y - last.y) < 0.7) continue;
                const seg = [last.x, last.y, w.world.x, w.world.y];
                if (this.skids.length < MAX_SKIDS) this.skids.push(seg); else this.skids[this.skidAt++ % MAX_SKIDS] = seg;
                this.lastSkid.set(w, w.world);
                if (chance(14)) this.puff('smoke', w.world.x, w.world.y, { size: 0.5, v: 0.8, life: 0.6, grow: 2 });
            }
        }
        for (const k of this.race.rockets) { this.puff('smoke', k.x, k.y, { size: 0.45, v: 0.6, life: 0.7, grow: 1.4 }); this.puff('fire', k.x - Math.cos(k.a) * 0.8, k.y - Math.sin(k.a) * 0.8, { size: 0.45, v: 1, life: 0.12 }); }
        for (const o of this.race.oils) if (o.fire > 0 && chance(60)) { const a = R() * 6.28, d = R() * o.r; this.puff('fire', o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, { size: 1, v: 1, life: 0.4 }); }
        for (const p of this.particles) {
            p.life -= dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            const slow = Math.exp(-dt * (p.type === 'spark' ? 2.5 : 3.5));
            p.vx *= slow; p.vy *= slow;
            p.size += p.grow * dt;
        }
        this.particles = this.particles.filter((p) => p.life > 0);
        for (const f of this.flashes) f.life -= dt;
        this.flashes = this.flashes.filter((f) => f.life > 0);
        for (const f of this.rings) f.life -= dt;
        this.rings = this.rings.filter((f) => f.life > 0);
        this.cam.shake = Math.max(0, this.cam.shake - dt * 2.6);
    }

    // Where a point `h` metres up appears on the ground plane.
    up(x, y, h) { const k = 1 + h * LEAN; return { x: this.cam.x + (x - this.cam.x) * k, y: this.cam.y + (y - this.cam.y) * k }; }
    corners(e) {
        const c = Math.cos(e.body.angle), s = Math.sin(e.body.angle), { x, y } = e.body.pos;
        return [[e.halfL, e.halfW], [-e.halfL, e.halfW], [-e.halfL, -e.halfW], [e.halfL, -e.halfW]].map(([u, v]) => ({ x: x + u * c - v * s, y: y + u * s + v * c }));
    }

    draw(dt, focus) {
        this.resize();
        this.update(dt);
        const { ctx, canvas, cam, race } = this, b = focus.car.body, speed = Math.hypot(b.vel.x, b.vel.y);
        const W = canvas.width, H = canvas.height, size = Math.max(0.55, Math.min(1.25, Math.min(innerWidth * 0.75, innerHeight) / 760));
        // how fast it should feel: 0 at a crawl, 1 flat out, more on nitro
        const rush = focus.dead ? 0 : Math.max(0, (speed - 22) / 22) * (focus.boosting ? 1.35 : 1);
        this.dt = dt;
        const zoom = (17.5 / (1 + speed * 0.0125) - focus.z * 0.35) * size * (focus.boosting ? 0.93 : 1);
        cam.z += (zoom - cam.z) * Math.min(1, dt * 2.5);
        // look ahead, but on a small screen keep the car well inside it; held
        // upright with touch controls, the picture is centred above the thumbs
        const thumbs = document.body.classList.contains('touch') && innerHeight > innerWidth ? innerHeight * 0.2 : 0;
        const far = Math.min(1, ((innerHeight - thumbs) * 0.22) / cam.z / Math.max(1, Math.abs(b.vel.y) * 0.42), (innerWidth * 0.26) / cam.z / Math.max(1, Math.abs(b.vel.x) * 0.42)) * 0.42;
        cam.x += (b.pos.x + b.vel.x * far - cam.x) * Math.min(1, dt * 5);
        cam.y += (b.pos.y + b.vel.y * far - thumbs / 2 / cam.z - cam.y) * Math.min(1, dt * 5);
        const s = (this.s = cam.z * this.dpr), shake = cam.shake ** 2 * 0.9 + (this.calm || focus.air ? 0 : Math.max(0, rush - 0.5) * 0.09);
        const ox = cam.x + (Math.random() - 0.5) * shake, oy = cam.y + (Math.random() - 0.5) * shake;
        this.tf = [s, 0, 0, -s, W / 2 - ox * s, H / 2 + oy * s];
        const vx = W / s / 2 + 3, vy = H / s / 2 + 3;
        this.view = { x0: ox - vx, x1: ox + vx, y0: oy - vy, y1: oy + vy };
        const seen = (x, y, r) => Math.abs(x - ox) < vx + r && Math.abs(y - oy) < vy + r;
        this.seen = seen;
        const statics = race.statGrid.near(v2(ox, oy), Math.max(vx, vy) + 22).filter((e) => seen(e.body.pos.x, e.body.pos.y, e.radius + e.tall * 1.6));
        const clutter = race.clutter.filter((c) => seen(c.body.pos.x, c.body.pos.y, 3));
        const racers = race.racers.filter((r) => seen(r.car.body.pos.x, r.car.body.pos.y, 8));

        ctx.setTransform(...this.tf);
        this.drawGround();
        this.drawSunShadows(statics, clutter, racers);
        this.drawLow(statics, clutter);
        for (const rc of racers) if (rc.z <= 0.3) this.drawCar(rc);
        this.drawParticles(false);
        for (const rc of racers) if (rc.z > 0.3) this.drawCar(rc);
        this.drawPosts();
        this.drawTall(statics);
        this.drawGates();
        this.lighting(statics, clutter, racers);
        ctx.setTransform(...this.tf);
        this.drawGlow(statics, racers);
        this.drawSnow(dt);
        this.drawSpeed(focus, rush);
        this.drawLabels(racers, focus);
    }

    // A tile repeated over the world, as a fill style.
    pattern(tile) {
        if (!tile.pattern) { tile.pattern = this.ctx.createPattern(tile.image, 'repeat'); tile.pattern.setTransform(new DOMMatrix().scale(tile.size / tile.image.width)); }
        return tile.pattern;
    }
    inView(b) { const v = this.view; return b.x1 > v.x0 && b.x0 < v.x1 && b.y1 > v.y0 && b.y0 < v.y1; }

    drawGround() {
        const { ctx, track: T, theme } = this, stroke = (p, w, color) => { ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(p); };
        ctx.fillStyle = this.pattern(this.groundTile);
        ctx.fillRect(this.view.x0, this.view.y0, this.view.x1 - this.view.x0, this.view.y1 - this.view.y0);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const { p, b, box } of this.side) {
            if (!this.inView(box)) continue;
            if (b.kind === 'dirt') {
                stroke(p, b.width + 1.6, 'rgba(70,40,20,0.28)');
                stroke(p, b.width, theme.dirt);
                stroke(p, b.width * 0.62, 'rgba(60,34,16,0.22)');
                stroke(p, b.width * 0.24, theme.dirt);
            } else if (b.kind === 'ice') { stroke(p, b.width + 1.2, 'rgba(70,84,96,0.35)'); stroke(p, b.width, theme.dirt); stroke(p, b.width * 0.5, 'rgba(230,238,244,0.35)');
            } else { stroke(p, b.width + 0.8, '#8d8c86'); stroke(p, b.width, '#4a4d52'); }
        }
        for (const l of T.lakes) this.drawLake(l);
        for (const c of T.pits) if (this.seen(c.x, c.y, c.r * 1.6)) this.drawCrater(c, 0.75);
        ctx.lineCap = 'butt';
        for (const { p, w, waves, box } of this.waters) {
            if (!this.inView(box)) continue;
            stroke(p, w + 3, theme.bank); stroke(p, w + 1, 'rgba(0,0,0,0.35)'); stroke(p, w, theme.water);
            ctx.globalAlpha = 0.3;
            waves.forEach((k, i) => { ctx.setLineDash([2 + (i % 3) * 1.5, 7 + (i % 2) * 5]); ctx.lineDashOffset = -this.t * (1.6 + (i % 3) * 0.5) - i * 4; stroke(k, 0.16, theme.wave); });
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
        }
        for (const d of T.ships) this.drawShip(d);
        // main road
        const near = this.stretches.filter((r) => this.seen(r.x, r.y, r.r));
        if (theme.walk) { for (const r of near) stroke(r.sides, 7.4, '#33353a'); for (const r of near) stroke(r.sides, 7, theme.walk); ctx.setLineDash([0.12, 1.9]); for (const r of near) stroke(r.sides, 7, 'rgba(0,0,0,0.22)'); ctx.setLineDash([]); }
        for (const r of near) stroke(r.sides, 1.2, 'rgba(0,0,0,0.3)');
        ctx.fillStyle = this.pattern(this.art.asphalt);
        for (const r of near) ctx.fill(r.top);
        if (theme.film) { ctx.fillStyle = theme.film; for (const r of near) ctx.fill(r.top); }
        for (const { p, row, box } of this.iced) {
            if (!this.inView(box)) continue;
            stroke(p, 0.5, 'rgba(238,247,252,0.8)');
            ctx.fillStyle = '#7fa6bd'; ctx.fill(p); ctx.save(); ctx.clip(p);
            ctx.strokeStyle = 'rgba(235,248,255,0.55)'; ctx.lineWidth = 0.3; ctx.beginPath(); // the shine
            for (const q of row) { ctx.moveTo(q.x - 2.6, q.y - 1.6); ctx.lineTo(q.x + 1.2, q.y + 2.2); }
            ctx.stroke(); ctx.restore();
        }
        for (const c of T.craters) if (this.seen(c.x, c.y, c.r * 1.6)) this.drawCrater(c, 1);
        ctx.setLineDash([3, 5]); for (const r of near) stroke(r.mid, 0.24, 'rgba(238,228,200,0.55)'); ctx.setLineDash([]);
        for (const r of near) stroke(r.edges, 0.22, 'rgba(235,228,205,0.75)');
        for (const r of near) stroke(r.kerbs, 1, '#e8e2d6');
        ctx.setLineDash([2, 2]); for (const r of near) stroke(r.kerbs, 1, '#b5291c'); ctx.setLineDash([]);
        if (T.def.square) this.zebras();
        this.startLine();
        for (const { b } of this.side) this.chevrons(b);
        // marks on the road
        ctx.lineCap = 'round'; ctx.lineWidth = 0.32; ctx.strokeStyle = 'rgba(8,8,10,0.42)';
        ctx.beginPath();
        for (const [x0, y0, x1, y1] of this.skids) if (this.seen(x0, y0, 1)) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); }
        ctx.stroke();
        for (const q of this.scorch) if (this.seen(q.x, q.y, q.r)) {
            ctx.globalAlpha = 0.75;
            ctx.drawImage(lightSprite('halo', '#0a0706'), q.x - q.r * 1.5, q.y - q.r * 1.5, q.r * 3, q.r * 3);
            ctx.globalAlpha = 1;
        }
        for (const o of this.race.oils) if (this.seen(o.x, o.y, 5)) this.drawOil(o);
        for (const r of T.ramps) if (this.seen(r.x, r.y, 8)) this.drawRamp(r);
    }
    drawLake(l) {
        if (!this.seen(l.x, l.y, l.rx + 3)) return;
        const { ctx } = this;
        ctx.save(); ctx.translate(l.x, l.y);
        ctx.beginPath(); ctx.ellipse(0, 0, l.rx, l.ry, 0, 0, 6.2832); ctx.lineWidth = 3; ctx.strokeStyle = '#d5dde2'; ctx.stroke();
        ctx.fillStyle = '#7da3b8'; ctx.fill(); ctx.clip();
        ctx.lineWidth = 0.18; ctx.strokeStyle = 'rgba(236,247,253,0.75)'; ctx.beginPath(); // cracks
        for (let i = 0; i < 11; i++) { let x = Math.sin(i * 2.4) * l.rx * 0.2, y = Math.cos(i * 3.1) * l.ry * 0.2, a = i * 0.571; ctx.moveTo(x, y); for (let k = 0; k < 7; k++) { a += Math.sin(i * 7.3 + k * 4.1) * 0.55; x += Math.cos(a) * l.rx * 0.17; y += Math.sin(a) * l.ry * 0.17; ctx.lineTo(x, y); } }
        ctx.stroke();
        ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(235,248,255,0.28)'; ctx.beginPath();
        for (let x = -l.rx; x < l.rx; x += 9) { ctx.moveTo(x, -6 + Math.sin(x) * 14); ctx.lineTo(x + 6, 2 + Math.sin(x) * 14); }
        ctx.stroke(); ctx.restore();
    }
    drawCrater(c, a) {
        const { ctx } = this, r = c.r, ring = (k, color, dx = 0) => { ctx.fillStyle = color; ctx.beginPath(); for (let i = 0; i < 18; i++) { const t = i * 0.349, q = r * k * (1 + 0.09 * Math.sin(t * 4 + c.x) + 0.05 * Math.sin(t * 7 + c.y)); ctx.lineTo(c.x + Math.cos(t) * q + dx, c.y + Math.sin(t) * q - dx); } ctx.closePath(); ctx.fill(); };
        ctx.globalAlpha = a;
        ring(1.4, 'rgba(58,50,44,0.4)'); ring(1.12, '#6d655c'); ring(0.86, '#3b342e'); ring(0.55, '#211c18', r * 0.08);
        ctx.globalAlpha = 1;
    }
    // A bomb that never went off. Nose = +x, `l` half its length.
    drawBomb(l, color = '#5d6844') {
        const { ctx } = this, w = l * 0.36;
        ctx.fillStyle = '#39402b'; ctx.beginPath(); ctx.moveTo(-l * 0.5, 0); ctx.lineTo(-l, -w * 1.35); ctx.lineTo(-l * 1.05, 0); ctx.lineTo(-l, w * 1.35); ctx.closePath(); ctx.fill();
        const g = ctx.createLinearGradient(0, -w, 0, w); g.addColorStop(0, shade(color, -0.45)); g.addColorStop(0.6, shade(color, 0.22)); g.addColorStop(1, shade(color, -0.3));
        ctx.fillStyle = g; ctx.strokeStyle = '#23281a'; ctx.lineWidth = l * 0.045;
        ctx.beginPath(); ctx.moveTo(-l * 0.92, -w * 0.3); ctx.quadraticCurveTo(-l * 0.3, -w * 1.15, l * 0.45, -w); ctx.quadraticCurveTo(l * 0.95, -w * 0.7, l, 0); ctx.quadraticCurveTo(l * 0.95, w * 0.7, l * 0.45, w); ctx.quadraticCurveTo(-l * 0.3, w * 1.15, -l * 0.92, w * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e8b32a'; ctx.fillRect(l * 0.5, -w * 0.96, l * 0.12, w * 1.92);
        ctx.beginPath(); ctx.arc(0, 0, w * 0.68, 0, 7); ctx.fill();
        ctx.fillStyle = '#1c1a12'; for (let i = 0; i < 3; i++) { const t = i * 2.0944; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, w * 0.58, t - 0.52, t + 0.52); ctx.fill(); }
        ctx.fillStyle = '#e8b32a'; ctx.beginPath(); ctx.arc(0, 0, w * 0.2, 0, 7); ctx.fill(); ctx.fillStyle = '#1c1a12'; ctx.beginPath(); ctx.arc(0, 0, w * 0.11, 0, 7); ctx.fill();
    }
    // A shot-up tank: tracks, hull, a turret knocked askew, snow on top.
    drawPanzer(e) {
        const { ctx } = this, { x, y } = e.body.pos, l = e.halfL, w = e.halfW;
        ctx.save(); ctx.translate(x, y); ctx.rotate(e.body.angle);
        ctx.fillStyle = '#23211f'; for (const s of [-1, 1]) ctx.fillRect(-l, s > 0 ? w * 0.55 : -w, l * 2, w * 0.45);
        ctx.strokeStyle = '#4c4843'; ctx.lineWidth = 0.1; ctx.beginPath(); for (let u = -l + 0.3; u < l; u += 0.45) for (const s of [-1, 1]) { ctx.moveTo(u, s * w * 0.57); ctx.lineTo(u, s * w); } ctx.stroke();
        ctx.fillStyle = e.color; ctx.strokeStyle = shade(e.color, -0.5); ctx.lineWidth = 0.14; ctx.beginPath(); ctx.roundRect(-l * 0.95, -w * 0.68, l * 1.85, w * 1.36, 0.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = shade(e.color, -0.35); for (let i = 0; i < 4; i++) ctx.fillRect(-l * 0.88 + i * 0.32, -w * 0.45, 0.17, w * 0.9);
        ctx.restore();
        const o = this.up(x, y, e.tall * 1.5);
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(e.body.angle + e.gun);
        ctx.fillStyle = '#2c2f29'; ctx.fillRect(0.6, -0.15, 3.9, 0.3); ctx.fillRect(4.2, -0.24, 0.55, 0.48);
        ctx.fillStyle = shade(e.color, 0.1); ctx.beginPath(); ctx.moveTo(1.35, -0.6); ctx.lineTo(1.35, 0.6); ctx.lineTo(0.4, 1.15); ctx.lineTo(-1.2, 1); ctx.lineTo(-1.5, 0); ctx.lineTo(-1.2, -1); ctx.lineTo(0.4, -1.15); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(232,240,245,0.8)'; ctx.beginPath(); ctx.ellipse(-0.6, 0.45, 0.75, 0.42, 0.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#14120f'; ctx.beginPath(); ctx.arc(0.1, -0.3, 0.34, 0, 7); ctx.fill();
        ctx.restore();
    }
    // The walls of a bombed house: no roof, a dark inside with snow blown in.
    drawShell(e, top) {
        const { ctx } = this, { x, y } = e.body.pos, mid = this.up(x, y, e.tall), inner = (k, h) => { const o = this.up(x, y, h); return this.corners(e).map((p) => ({ x: o.x + (p.x - x) * k, y: o.y + (p.y - y) * k })); };
        const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fill(); }, rim = top.map((p) => ({ x: mid.x + (p.x - mid.x) * 0.87, y: mid.y + (p.y - mid.y) * 0.87 }));
        poly(top, '#e3eaee'); poly(rim, shade(e.color, -0.62)); poly(inner(0.8, 0.2), '#2b2826');
        ctx.save(); ctx.translate(x, y); ctx.rotate(e.body.angle);
        ctx.fillStyle = 'rgba(214,224,231,0.75)'; ctx.beginPath(); ctx.ellipse(Math.sin(e.broken) * e.halfL * 0.4, Math.cos(e.broken) * e.halfW * 0.35, e.halfL * 0.42, e.halfW * 0.34, 0.3, 0, 7); ctx.fill();
        ctx.strokeStyle = '#15110e'; ctx.lineWidth = 0.35; ctx.lineCap = 'butt'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = (((e.broken * (i + 1.7)) % 1) * 2 - 1) * e.halfL * 0.6; ctx.moveTo(u, -e.halfW * 0.8); ctx.lineTo(u + Math.sin(e.broken + i) * 2, e.halfW * (0.2 + 0.15 * i)); } ctx.stroke();
        ctx.restore();
        // bites out of the walls
        for (let i = 0; i < 3; i++) { const k = (e.broken * (3 + i * 2.7)) % 1, n = Math.floor((e.broken * (i + 1)) % 4), a = top[n], b = top[(n + 1) % 4], q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; ctx.fillStyle = shade(e.color, -0.5); ctx.beginPath(); ctx.arc(q.x, q.y, 0.35 + k * 0.3, 0, 7); ctx.fill(); }
    }
    // A moored ship: hull, deck plates and a lane for those who dare.
    drawShip(d) {
        const { ctx } = this;
        if (!this.seen(d.x, d.y, d.len / 2 + 6)) return;
        const lane = this.side.find(({ b }) => b.kind === 'deck'), shape = (k) => { ctx.beginPath(); for (const p of d.outline) ctx.lineTo(d.x + (p.x - d.x) * k, d.y + (p.y - d.y) * k); ctx.closePath(); };
        const plank = (w, color) => { ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(lane.p); };
        ctx.lineJoin = 'round';
        shape(1.02); ctx.fillStyle = '#0b1c28'; ctx.fill();
        shape(1); ctx.fillStyle = '#7a2f26'; ctx.fill(); ctx.strokeStyle = '#c9c4b6'; ctx.lineWidth = 0.7; ctx.stroke();
        ctx.save(); shape(0.965); ctx.fillStyle = '#6a3a30'; ctx.fill(); ctx.clip();
        ctx.translate(d.x, d.y); ctx.rotate(d.a);
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.12; ctx.beginPath();
        for (let u = -d.len / 2; u < d.len / 2; u += 4) { ctx.moveTo(u, -d.w / 2); ctx.lineTo(u, d.w / 2); }
        for (const v of [-10, -5, 0, 5, 10]) { ctx.moveTo(-d.len / 2, v); ctx.lineTo(d.len / 2, v); }
        ctx.stroke();
        // pipes along the deck, a helipad ring at the bow end
        for (const v of [6.6, 7.3, -6.6, -7.3]) { ctx.strokeStyle = '#2b1a16'; ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(-32, v); ctx.lineTo(28, v); ctx.stroke(); ctx.strokeStyle = '#b9b2a2'; ctx.lineWidth = 0.28; ctx.stroke(); }
        ctx.restore();
        // the lane: gangway over the water first, then plates and hazard stripes
        ctx.save();
        const hullPath = new Path2D(); for (const p of d.outline) hullPath.lineTo(p.x, p.y); hullPath.closePath();
        const clip = new Path2D(); clip.arc(d.at(-d.len / 2, 0).x, d.at(-d.len / 2, 0).y, 14, 0, 7); clip.addPath(hullPath);
        ctx.clip(clip);
        ctx.lineCap = 'butt';
        plank(lane.b.width, '#e0b02c'); plank(lane.b.width - 0.7, '#4c4f52');
        ctx.setLineDash([0.25, 1.6]); plank(lane.b.width - 1, 'rgba(255,255,255,0.10)');
        ctx.setLineDash([3, 5]); plank(0.24, 'rgba(255,190,60,0.8)'); ctx.setLineDash([]);
        ctx.restore();
    }
    startLine() {
        const { ctx } = this, M = this.track.main, q = M.at(0), n = 16, c = M.width / n;
        ctx.save();
        ctx.translate(q.x, q.y); ctx.rotate(Math.atan2(q.ty, q.tx));
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = (i + j) % 2 ? '#16130f' : '#ece5d6'; ctx.fillRect(j * c, -M.width / 2 + i * c, c, c); }
        ctx.restore();
        if (!this.race.hunt) for (const g of this.track.grid) {
            ctx.save();
            ctx.translate(g.x, g.y); ctx.rotate(g.angle);
            ctx.strokeStyle = 'rgba(236,229,214,0.7)'; ctx.lineWidth = 0.18;
            ctx.beginPath(); ctx.moveTo(1.6, 1.7); ctx.lineTo(3.3, 1.7); ctx.lineTo(3.3, -1.7); ctx.lineTo(1.6, -1.7); ctx.stroke();
            ctx.restore();
        }
    }
    // Zebra crossings before and after every street corner.
    zebras() {
        const M = this.track.main, { ctx } = this;
        this.cross ??= (() => { const out = []; let bend = Math.abs(M.at(0).k) > 0.02; for (let s = 0; s < M.length; s += 1) { const now = Math.abs(M.at(s).k) > 0.02; if (now !== bend) out.push(M.at(s + (now ? -5 : 5))); bend = now; } return out; })();
        ctx.fillStyle = 'rgba(232,228,214,0.62)';
        for (const q of this.cross) {
            if (!this.seen(q.x, q.y, 12)) continue;
            ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(Math.atan2(q.ty, q.tx));
            for (let v = -M.width / 2 + 1; v < M.width / 2 - 1; v += 1.7) ctx.fillRect(-1.6, v, 3.2, 0.85);
            ctx.restore();
        }
    }
    // Painted arrows into an alternative route.
    chevrons(b) {
        const { ctx } = this;
        ctx.lineWidth = 0.55; ctx.strokeStyle = 'rgba(255,166,43,0.9)'; ctx.lineCap = 'butt';
        for (let i = 0; i < 3; i++) {
            const q = b.at(13 + i * 3.4);
            if (!this.seen(q.x, q.y, 4)) return;
            ctx.save();
            ctx.translate(q.x, q.y); ctx.rotate(Math.atan2(q.ty, q.tx));
            ctx.beginPath(); ctx.moveTo(-1, 1.9); ctx.lineTo(0.8, 0); ctx.lineTo(-1, -1.9); ctx.stroke();
            ctx.restore();
        }
    }
    drawOil(o) {
        const { ctx } = this;
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) { const a = (i / 48) * 6.283, r = o.r * (0.92 + 0.07 * Math.sin(a * 3 + o.seed) + 0.04 * Math.sin(a * 5 + o.seed * 2)); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.fillStyle = 'rgba(9,8,14,0.9)'; ctx.fill();
        ctx.clip();
        ctx.globalAlpha = 0.22; ctx.lineWidth = 0.3;
        ['#7d4bd6', '#2a8fb0', '#c08a2c'].forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(-o.r * 0.35, o.r * 0.3, o.r * (0.5 + i * 0.13), 3.4, 6.6); ctx.stroke(); });
        ctx.restore();
    }
    drawRamp(r) {
        const { ctx } = this, P = (u, v, h) => { const x = r.x + u * r.dx - v * r.dy, y = r.y + u * r.dy + v * r.dx; return h ? this.up(x, y, h * 2.5) : { x, y }; };
        const l = r.len / 2, w = r.w / 2, face = (pts, fill) => { ctx.beginPath(); pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
        // shadow behind the lip, sides, then the deck
        face([P(l, w), P(l, -w), P(l + 2.6, -w * 0.9), P(l + 2.6, w * 0.9)], 'rgba(0,0,0,0.4)');
        for (const v of [w, -w]) face([P(-l, v), P(l, v), P(l, v, r.h)], '#3a2d22');
        face([P(l, w), P(l, -w), P(l, -w, r.h), P(l, w, r.h)], '#2b211a');
        const a = P(-l, w), b = P(-l, -w), c = P(l, -w, r.h), d = P(l, w, r.h), e = P(-l, 0), f = P(l, 0, r.h);
        const g = ctx.createLinearGradient(e.x, e.y, f.x, f.y);
        g.addColorStop(0, '#6f5a42'); g.addColorStop(1, '#c9a877');
        face([a, b, c, d], g);
        const mix = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
        ctx.strokeStyle = 'rgba(50,34,20,0.5)'; ctx.lineWidth = 0.12;
        ctx.beginPath();
        for (let i = 1; i < 8; i++) { const p = mix(a, d, i / 8), q = mix(b, c, i / 8); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
        ctx.stroke();
        for (let i = 0; i < 8; i++) face([mix(mix(d, c, i / 8), mix(a, b, i / 8), 0.1), mix(d, c, i / 8), mix(d, c, (i + 1) / 8), mix(mix(d, c, (i + 1) / 8), mix(a, b, (i + 1) / 8), 0.1)], i % 2 ? '#17130f' : '#f2b51d');
    }

    // Long shadows from the sun or the moon, all in one shape so they don't add up.
    drawSunShadows(statics, clutter, racers) {
        const { ctx, sky: { sun } } = this;
        ctx.beginPath();
        const quad = (p) => {
            let area = 0;
            for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; area += a.x * b.y - b.x * a.y; }
            if (area < 0) p.reverse();
            ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y); ctx.lineTo(p[2].x, p[2].y); ctx.lineTo(p[3].x, p[3].y); ctx.closePath();
        };
        const cast = (c, h, from = 0) => {
            const at = (p, k) => ({ x: p.x + sun.x * k, y: p.y + sun.y * k });
            const lo = c.map((p) => at(p, from)), hi = c.map((p) => at(p, from + h));
            for (let i = 0; i < 4; i++) quad([lo[i], lo[(i + 1) % 4], hi[(i + 1) % 4], hi[i]]);
            quad([...hi]); quad([...lo]);
        };
        for (const e of statics) {
            if (e.kind === 'tree') { if (!e.plant) continue;
                const { x, y } = e.body.pos, { h, r, leafy } = treeSize(e), l = Math.hypot(sun.x, sun.y), nx = (-sun.y / l) * 0.25, ny = (sun.x / l) * 0.25, X = x + sun.x * h, Y = y + sun.y * h;
                quad([{ x: x + nx, y: y + ny }, { x: x - nx, y: y - ny }, { x: X - nx, y: Y - ny }, { x: X + nx, y: Y + ny }]);
                const k = r * (leafy ? 0.85 : 0.5);
                ctx.moveTo(X + k, Y); ctx.arc(X, Y, k, 0, 6.283); } else cast(this.corners(e), Math.min(e.tall, 9));
        }
        for (const c of clutter) cast(this.corners(c), c.tall);
        for (const rc of racers) cast(this.corners(rc.car), 1.1, rc.z * 1.6);
        ctx.fillStyle = `rgba(10,8,22,${sun.a})`;
        ctx.fill();
    }

    box(e, fill, line) {
        const { ctx } = this;
        ctx.save();
        ctx.translate(e.body.pos.x, e.body.pos.y); ctx.rotate(e.body.angle);
        ctx.fillStyle = fill; ctx.fillRect(-e.halfL, -e.halfW, e.halfL * 2, e.halfW * 2);
        if (line) { ctx.strokeStyle = line; ctx.lineWidth = 0.1; ctx.strokeRect(-e.halfL, -e.halfW, e.halfL * 2, e.halfW * 2); }
        ctx.restore();
    }

    // Things on the ground that cars drive among: items, mines, clutter, barriers.
    drawLow(statics, clutter) {
        const { ctx, race } = this;
        for (const it of race.items) if (it.wait <= 0 && this.seen(it.x, it.y, 2)) this.drawItem(it);
        for (const m of race.mines) if (this.seen(m.x, m.y, 2)) {
            ctx.fillStyle = '#26221f'; ctx.beginPath(); ctx.arc(m.x, m.y, 0.75, 0, 7); ctx.fill();
            ctx.strokeStyle = '#80715c'; ctx.lineWidth = 0.14; ctx.stroke();
            ctx.fillStyle = '#57493a'; ctx.beginPath(); ctx.arc(m.x, m.y, 0.36, 0, 7); ctx.fill();
        }
        for (const e of statics) if (e.tall < 1) {
            if (e.kind === 'rail') this.box(e, '#8f8a80');
            else this.box(e, e.stripe ? '#c8c2b4' : '#b5452f', 'rgba(0,0,0,0.35)');
        }
        for (const c of clutter) {
            const { x, y } = c.body.pos, h = c.halfL;
            ctx.save();
            ctx.translate(x, y); ctx.rotate(c.body.angle);
            if (c.kind === 'crate') {
                ctx.fillStyle = '#a87b4a'; ctx.fillRect(-h, -h, 2 * h, 2 * h);
                ctx.strokeStyle = '#5e4126'; ctx.lineWidth = 0.13; ctx.strokeRect(-h, -h, 2 * h, 2 * h);
                ctx.beginPath(); ctx.moveTo(-h, -h); ctx.lineTo(h, h); ctx.moveTo(-h, 0); ctx.lineTo(0, h); ctx.moveTo(0, -h); ctx.lineTo(h, 0); ctx.stroke();
            } else if (c.kind === 'barrel') {
                ctx.fillStyle = '#c23a20'; ctx.beginPath(); ctx.arc(0, 0, h * 1.15, 0, 7); ctx.fill();
                ctx.strokeStyle = '#4c140a'; ctx.lineWidth = 0.12; ctx.stroke();
                ctx.fillStyle = '#f2b51d'; ctx.beginPath(); ctx.moveTo(0, h * 0.7); ctx.lineTo(h * 0.62, -h * 0.4); ctx.lineTo(-h * 0.62, -h * 0.4); ctx.fill();
            } else if (c.kind === 'bomb') {
                this.drawBomb(1.75);
                if (c.fused && Math.sin(this.t * 40) > 0) { ctx.fillStyle = 'rgba(255,60,30,0.75)'; ctx.beginPath(); ctx.arc(0, 0, 0.5, 0, 7); ctx.fill(); }
            } else if (c.kind === 'wreck') {
                ctx.rotate(Math.PI / 2);
                ctx.drawImage(this.art.cars.wrecks[c.look % this.art.cars.wrecks.length], -c.halfW * 1.08, -c.halfL, c.halfW * 2.16, c.halfL * 2);
            } else if (c.kind === 'tyres') {
                ctx.lineWidth = h * 0.62; ctx.strokeStyle = '#1b1b1d'; ctx.beginPath(); ctx.arc(0, 0, h * 0.8, 0, 7); ctx.stroke();
                ctx.lineWidth = 0.08; ctx.strokeStyle = '#4d4d52'; ctx.beginPath(); ctx.arc(0, 0, h * 0.95, 0, 7); ctx.stroke();
            } else {
                ctx.fillStyle = '#d4571f'; ctx.fillRect(-h, -h, 2 * h, 2 * h);
                ctx.fillStyle = '#f3ead9'; ctx.beginPath(); ctx.arc(0, 0, h * 0.75, 0, 7); ctx.fill();
                ctx.fillStyle = '#e8641f'; ctx.beginPath(); ctx.arc(0, 0, h * 0.45, 0, 7); ctx.fill();
            }
            ctx.restore();
        }
    }
    drawItem(it) {
        const { ctx } = this, g = GEAR[it.type], bob = Math.sin(this.t * 3 + it.x) * 0.08, p = this.up(it.x, it.y, 1.2);
        ctx.save();
        ctx.translate(p.x, p.y); ctx.scale(1 + bob, 1 + bob);
        ctx.fillStyle = '#1b1613'; ctx.strokeStyle = g.color; ctx.lineWidth = 0.2;
        ctx.beginPath(); ctx.roundRect(-1.05, -1.05, 2.1, 2.1, 0.35); ctx.fill(); ctx.stroke();
        ctx.fillStyle = g.color;
        drawIcon(ctx, it.type, 0.72);
        ctx.restore();
    }

    drawCar(rc) {
        const { ctx } = this, { car } = rc, b = car.body, l = car.halfL, w = car.halfW, k = 1 + rc.z * 0.06;
        const p = this.up(b.pos.x, b.pos.y, rc.z * 2.4);
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(b.angle); ctx.scale(k, k);
        if (rc.foe) drawSprite(ctx, this.art.cars[rc.def.id][rc.dead ? 'burnt' : 'live'], l * 2, w * 2 / 0.92);
        else { const m = dressed(this.art, rc.def, rc.up, !!rc.dead); drawSprite(ctx, m, m.length, m.width); }
        if (rc.foe && !rc.dead) this.drawGear(rc, l, w);
        if (!rc.dead) {
            if (rc.rocket > 0 && !rc.foe) {
                ctx.fillStyle = '#35312c'; ctx.fillRect(-l * 0.35, -0.62, 1.3, 1.24);
                ctx.fillStyle = '#d9452b';
                for (let i = 0; i < Math.min(4, rc.rocket); i++) { ctx.beginPath(); ctx.arc(-l * 0.35 + 1.3, -0.44 + i * 0.29, 0.12, 0, 7); ctx.fill(); }
            }
            const brake = rc.input.throttle < 0 || rc.input.handbrake;
            ctx.fillStyle = brake ? '#ff3b28' : '#8d1c14';
            for (const s of [-1, 1]) ctx.fillRect(-l + 0.05, s * w * 0.68 - 0.2, 0.16, 0.4);
        }
        ctx.restore();
    }

    // What the escort and the boss have bolted on (car frame, front = +x).
    drawGear(rc, l, w) {
        const { ctx } = this, gear = rc.def.gear, aim = (rc.turret ?? rc.car.body.angle) - rc.car.body.angle;
        const spikes = (n, reach, color) => {
            ctx.fillStyle = color; ctx.strokeStyle = '#1d1916'; ctx.lineWidth = 0.08; ctx.beginPath();
            for (let i = 0; i < n; i++) { const y = ((i + 0.5) / n * 2 - 1) * w, k = w / n; ctx.moveTo(l - 0.2, y - k); ctx.lineTo(l + reach * (1 - 0.35 * Math.abs(y / w)), y); ctx.lineTo(l - 0.2, y + k); }
            ctx.fill(); ctx.stroke();
        };
        const turret = (x, size, barrels) => {
            ctx.save(); ctx.translate(x, 0); ctx.rotate(aim);
            ctx.fillStyle = '#14110f'; for (const y of barrels) ctx.fillRect(0.2, y - 0.1, 1.9 * size, 0.2);
            ctx.fillStyle = '#4c463e'; ctx.strokeStyle = '#1a1613'; ctx.lineWidth = 0.1; ctx.beginPath(); ctx.arc(0, 0, 0.72 * size, 0, 7); ctx.fill(); ctx.stroke();
            ctx.fillStyle = rc.color; ctx.fillRect(-0.5 * size, -0.62 * size, 0.24, 1.24 * size); ctx.restore();
        };
        if (gear === 'plough') { spikes(4, 1.1, '#b9b2a4'); ctx.fillStyle = '#c8452a'; ctx.fillRect(l - 0.45, -w, 0.3, 2 * w); }
        else if (gear === 'turret') turret(-0.5, 1, [-0.24, 0.24]);
        else if (gear === 'rack') {
            ctx.save(); ctx.translate(-l * 0.4, 0); ctx.rotate(aim); ctx.fillStyle = '#35312c'; ctx.fillRect(-0.9, -0.95, 1.8, 1.9);
            ctx.fillStyle = '#d9452b'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0.9, -0.66 + i * 0.44, 0.19, 0, 7); ctx.fill(); } ctx.restore();
        } else if (gear === 'crates') for (let i = 0; i < 4; i++) { ctx.fillStyle = '#26221f'; ctx.beginPath(); ctx.arc(-l * 0.25 - (i >> 1) * 1.05, i % 2 ? 0.5 : -0.5, 0.45, 0, 7); ctx.fill(); ctx.fillStyle = '#d8342b'; ctx.beginPath(); ctx.arc(-l * 0.25 - (i >> 1) * 1.05, i % 2 ? 0.5 : -0.5, 0.15, 0, 7); ctx.fill(); }
        else if (gear === 'flame') {
            ctx.fillStyle = '#b5452f'; ctx.strokeStyle = '#2a1410'; ctx.lineWidth = 0.08; for (const y of [-0.45, 0.45]) { ctx.beginPath(); ctx.roundRect(-l * 0.75, y - 0.36, 1.7, 0.72, 0.3); ctx.fill(); ctx.stroke(); }
            ctx.save(); ctx.rotate(aim); ctx.fillStyle = '#1a1613'; ctx.fillRect(0, -0.16, 1.7, 0.32); ctx.restore();
        } else if (gear === 'cross') { ctx.fillStyle = '#efe8d8'; ctx.beginPath(); ctx.arc(l * 0.42, 0, 0.6, 0, 7); ctx.fill(); ctx.fillStyle = '#2fae57'; ctx.fillRect(l * 0.42 - 0.42, -0.14, 0.84, 0.28); ctx.fillRect(l * 0.42 - 0.14, -0.42, 0.28, 0.84); }
        else if (gear === 'throne') {
            spikes(6, 1.5, '#d8cfb8');
            ctx.strokeStyle = '#2a211c'; ctx.lineWidth = 0.34; ctx.strokeRect(-l * 0.92, -w * 0.94, l * 1.5, w * 1.88);
            ctx.fillStyle = '#7c1f38'; ctx.fillRect(-l * 0.86, -w * 0.5, l * 0.5, w); // banner over the bed
            ctx.fillStyle = '#e9b93a'; ctx.beginPath(); const x = -l * 0.62; // a crown on it
            ctx.moveTo(x - 0.45, -0.75); ctx.lineTo(x + 0.55, -0.85); ctx.lineTo(x + 0.05, -0.4); ctx.lineTo(x + 0.75, 0); ctx.lineTo(x + 0.05, 0.4); ctx.lineTo(x + 0.55, 0.85); ctx.lineTo(x - 0.45, 0.75); ctx.fill();
            turret(l * 0.12, 1.35, [-0.42, 0, 0.42]);
        }
    }
    drawParticles(glow) {
        const { ctx } = this;
        for (const p of this.particles) {
            const hot = p.type === 'fire' || p.type === 'spark' || p.type === 'nitro';
            if (hot !== glow || !this.seen(p.x, p.y, 3)) continue;
            const t = p.life / p.max;
            if (p.type === 'spark') {
                ctx.strokeStyle = `rgba(255,${150 + 90 * t | 0},90,${t})`; ctx.lineWidth = p.size;
                ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
            } else if (p.type === 'chip') {
                ctx.fillStyle = p.rot > 3 ? '#8a6238' : '#5e4126';
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 9); ctx.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7); ctx.restore();
            } else {
                const color = { fire: t > 0.55 ? '#ffd27a' : '#ff6a22', nitro: '#5fc9ff', smoke: '#1d1a1a', dust: this.theme.dust, drop: '#cfeef2' }[p.type];
                const r = p.size * (hot ? 1.5 : 1.7);
                ctx.globalAlpha = Math.min(1, t * (p.type === 'smoke' ? 0.75 : p.type === 'dust' ? 0.5 : 0.95));
                ctx.drawImage(lightSprite('halo', color), p.x - r, p.y - r, r * 2, r * 2);
                ctx.globalAlpha = 1;
            }
        }
    }

    // Houses, containers, rocks and trees: walls first, then the roof above them.
    drawTall(statics) {
        const { ctx, cam, sky } = this;
        const list = statics.filter((e) => e.tall >= 1).sort((a, b) => Math.hypot(b.body.pos.x - cam.x, b.body.pos.y - cam.y) - Math.hypot(a.body.pos.x - cam.x, a.body.pos.y - cam.y));
        const sl = Math.hypot(sky.sun.x, sky.sun.y);
        this.windows = [];
        for (const e of list) {
            const { x, y } = e.body.pos;
            if (e.kind === 'tree') { this.drawTree(e); continue; }
            if (e.kind === 'heap') { this.drawHeap(e); continue; }
            if (e.kind === 'pump') { this.drawPump(e); continue; }
            if (e.kind === 'panzer') { this.drawPanzer(e); continue; }
            if (e.kind === 'warhead') { ctx.save(); ctx.translate(x, y); ctx.rotate(e.body.angle); ctx.fillStyle = 'rgba(40,36,30,0.5)'; ctx.beginPath(); ctx.ellipse(0.8, 0, 2.6, 1.7, 0, 0, 7); ctx.fill(); this.drawBomb(2.7, e.color); ctx.restore(); continue; }
            if (e.kind === 'derrick' || e.kind === 'flare') { this.drawDerrick(e); continue; }
            const c = e.outline ? this.outline(e) : this.corners(e), top = c.map((p) => this.up(p.x, p.y, e.tall)), n = c.length;
            for (let i = 0; i < n; i++) {
                const a = c[i], b = c[(i + 1) % n];
                let nx = b.y - a.y, ny = a.x - b.x;
                const l = Math.hypot(nx, ny) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
                nx /= l; ny /= l;
                if (nx * (mx - x) + ny * (my - y) < 0) { nx = -nx; ny = -ny; }
                if (nx * (cam.x - mx) + ny * (cam.y - my) <= 0) continue; // facing away from the camera
                const lit = -(nx * sky.sun.x + ny * sky.sun.y) / sl;
                ctx.fillStyle = shade(e.color, -0.42 + lit * 0.24);
                const t0 = top[i], t1 = top[(i + 1) % n];
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(t0.x, t0.y); ctx.closePath(); ctx.fill();
                if (e.lit && l > 5) this.windows.push([a, b, t0, t1, l]);
            }
            if (e.kind === 'shell') { this.drawShell(e, top); continue; }
            ctx.beginPath(); top.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath();
            ctx.fillStyle = e.color; ctx.fill();
            ctx.strokeStyle = shade(e.color, 0.22); ctx.lineWidth = 0.18; ctx.stroke();
            if (e.kind === 'container') {
                ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.12; ctx.beginPath();
                const m = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
                for (let i = 1; i < 12; i++) { const p = m(top[0], top[1], i / 12), q = m(top[3], top[2], i / 12); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
                ctx.stroke();
            } else if (e.kind === 'rock') {
                // a smaller, lighter cap
                const o = this.up(x, y, e.tall * 1.25);
                ctx.beginPath(); top.forEach((p, i) => ctx.lineTo(o.x + (p.x - o.x) * (0.5 + (i % 3) * 0.08), o.y + (p.y - o.y) * (0.5 + (i % 3) * 0.08))); ctx.closePath();
                ctx.fillStyle = shade(e.color, 0.16); ctx.fill();
            } else if (e.kind === 'ruin') {
                // steps up to a dark doorway
                for (const [k, h] of [[0.72, 1.35], [0.42, 1.75]]) {
                    const o = this.up(x, y, e.tall * h), q = top.map((p) => ({ x: o.x + (p.x - this.up(x, y, e.tall).x) * k, y: o.y + (p.y - this.up(x, y, e.tall).y) * k }));
                    ctx.beginPath(); q.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath();
                    ctx.fillStyle = shade(e.color, k > 0.5 ? -0.12 : 0.1); ctx.fill(); ctx.strokeStyle = shade(e.color, -0.45); ctx.lineWidth = 0.22; ctx.stroke();
                }
                const o = this.up(x, y, e.tall * 1.75); ctx.fillStyle = '#23281c'; ctx.beginPath(); ctx.arc(o.x, o.y, e.halfL * 0.16, 0, 7); ctx.fill();
                ctx.fillStyle = 'rgba(74,112,44,0.75)'; for (let i = 0; i < 4; i++) { const p = top[i], q = this.up(x, y, e.tall); ctx.beginPath(); ctx.arc(q.x + (p.x - q.x) * 0.86, q.y + (p.y - q.y) * 0.86, 0.5 + ((x * 7 + i * 3) % 1 + 1) % 1 * 0.7, 0, 7); ctx.fill(); }
            } else if (e.kind === 'tank') {
                const o = this.up(x, y, e.tall), r = e.halfL;
                ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 0.14; ctx.beginPath(); ctx.arc(o.x, o.y, r * 0.72, 0, 7); ctx.moveTo(o.x + r * 0.36, o.y); ctx.arc(o.x, o.y, r * 0.36, 0, 7);
                for (let i = 0; i < 6; i++) { const a = i * 1.047; ctx.moveTo(o.x + Math.cos(a) * r * 0.36, o.y + Math.sin(a) * r * 0.36); ctx.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); }
                ctx.stroke();
                ctx.fillStyle = shade(e.color, -0.45); ctx.beginPath(); ctx.arc(o.x + r * 0.5, o.y - r * 0.2, r * 0.12, 0, 7); ctx.fill();
            } else if (e.kind === 'house') {
                const o = this.up(x + e.halfL * 0.3, y, e.tall + 1);
                ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(e.body.angle); ctx.fillStyle = shade(e.color, -0.3); ctx.fillRect(-1.3, -1, 2.6, 2); ctx.restore();
            }
        }
    }
    outline(e) {
        const c = Math.cos(e.body.angle), s = Math.sin(e.body.angle), { x, y } = e.body.pos;
        return e.outline.map(([u, v]) => ({ x: x + u * c - v * s, y: y + u * s + v * c }));
    }
    // Scrap heap: car bodies in layers, the upper ones leaning further out.
    drawHeap(e) {
        const { ctx } = this, { x, y } = e.body.pos, c = Math.cos(e.body.angle), s = Math.sin(e.body.angle), W = this.art.cars.wrecks;
        if (e.halfL > 3) { ctx.fillStyle = 'rgba(38,26,18,0.75)'; ctx.beginPath(); ctx.ellipse(x, y, e.halfL * 1.15, e.halfW * 1.15, e.body.angle, 0, 7); ctx.fill(); }
        for (const w of e.cars) {
            const im = W[w.i % W.length], o = this.up(x + w.u * c - w.v * s, y + w.u * s + w.v * c, w.h * 1.6), k = 1 + w.h * 0.02;
            ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(e.body.angle + w.rot + Math.PI / 2);
            ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(-1.2 * k, -2.45 * k, 2.4 * k, 4.9 * k);
            ctx.drawImage(im, -1.12 * k, -2.35 * k, 2.24 * k, 4.7 * k); ctx.restore();
        }
    }
    // Pumpjack: a beam nodding on its frame.
    drawPump(e) {
        const { ctx } = this, { x, y } = e.body.pos, c = Math.cos(e.body.angle), s = Math.sin(e.body.angle), nod = Math.sin(this.t * 1.5 + e.phase);
        const P = (u, v, h) => this.up(x + u * c - v * s, y + u * s + v * c, h), line = (a, b, w, color) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
        ctx.save(); ctx.translate(x, y); ctx.rotate(e.body.angle); ctx.fillStyle = '#4a4036'; ctx.fillRect(-4.2, -1.5, 8.4, 3); ctx.fillStyle = '#2c2621'; ctx.fillRect(-3.9, -1.1, 2.6, 2.2); ctx.restore();
        ctx.lineCap = 'butt';
        const pivot = P(0.2, 0, 6);
        for (const [u, v] of [[-1, 1.2], [-1, -1.2], [1.4, 1.2], [1.4, -1.2]]) line(P(u, v, 0), pivot, 0.28, '#322c27');
        const head = P(4.4, 0, 6 + nod * 2.4), tail = P(-3.2, 0, 6 - nod * 2);
        line(P(4.6, 0, 0), head, 0.12, '#191512');
        line(tail, head, 0.85, shade(e.color, -0.35)); line(tail, head, 0.5, e.color);
        const f = Math.atan2(head.y - tail.y, head.x - tail.x);
        ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(f); ctx.fillStyle = shade(e.color, 0.2); ctx.fillRect(-0.5, -0.75, 1.1, 1.5); ctx.restore();
        ctx.save(); ctx.translate(tail.x, tail.y); ctx.rotate(f); ctx.fillStyle = '#2a2521'; ctx.fillRect(-0.7, -1.1, 1.5, 2.2); ctx.restore();
    }
    // Lattice tower, or the thin one with a flame on top.
    drawDerrick(e) {
        const { ctx } = this, { x, y } = e.body.pos, base = this.corners(e), k = 0.3, H = e.tall, at = (i, t) => { const p = base[i % 4], f = 1 - (1 - k) * t; return this.up(x + (p.x - x) * f, y + (p.y - y) * f, H * t); };
        ctx.fillStyle = 'rgba(30,24,20,0.6)'; ctx.beginPath(); base.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fill();
        ctx.lineCap = 'round'; ctx.strokeStyle = shade(e.color, 0.18); ctx.lineWidth = 0.2; ctx.beginPath();
        for (let i = 0; i < 4; i++) for (let n = 0; n < 5; n++) { const a = at(i, n / 5), b = at(i + 1, (n + 1) / 5), d = at(i, (n + 1) / 5); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(a.x, a.y); }
        ctx.stroke();
        ctx.fillStyle = shade(e.color, 0.3); ctx.beginPath(); for (let i = 0; i < 4; i++) { const p = at(i, 1); ctx.lineTo(p.x, p.y); } ctx.closePath(); ctx.fill();
    }
    // Reflector posts and the bridges over the road: close to the eye, so they rush by.
    drawPosts() {
        const { ctx } = this, near = this.stretches.filter((r) => this.seen(r.x, r.y, r.r));
        ctx.lineCap = 'butt';
        for (const [h0, h1, w, color] of [[0, 2.4, 0.3, '#ddd6c4'], [1.5, 2.1, 0.32, '#d8342b']]) {
            ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
            for (const r of near) for (const q of r.posts) { const a = this.up(q.x, q.y, h0), b = this.up(q.x, q.y, h1); ctx.moveTo(a.x, a.y - 0.16); ctx.lineTo(b.x, b.y + 0.16); }
            ctx.stroke();
        }
    }
    drawGates() {
        const { ctx } = this;
        for (const g of this.track.gates) {
            if (!this.seen(g.x, g.y, g.half + 4)) continue;
            const P = (v, u, h) => this.up(g.x - g.ty * v + g.tx * u, g.y + g.tx * v + g.ty * u, h), H = 11, face = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.fill(); };
            ctx.lineCap = 'round'; ctx.strokeStyle = '#2e2a27'; ctx.lineWidth = 0.5; ctx.beginPath();
            for (const v of [-g.half, g.half]) { const a = P(v, 0, 0), b = P(v, 0, H); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
            ctx.stroke();
            const d = g.start ? 0.8 : 0.42;
            if (g.start) for (let i = 0; i < 16; i++) for (const j of [0, 1]) { const v0 = -g.half + (i / 16) * g.half * 2, v1 = v0 + g.half / 8; face([P(v0, -d + j * d, H), P(v1, -d + j * d, H), P(v1, j * d, H), P(v0, j * d, H)], (i + j) % 2 ? '#16130f' : '#ece5d6'); }
            else { face([P(-g.half, -d, H), P(g.half, -d, H), P(g.half, d, H), P(-g.half, d, H)], '#4b4641'); for (let i = 0; i < 12; i += 2) { const v0 = -g.half + (i / 12) * g.half * 2, v1 = v0 + g.half / 6; face([P(v0, -d * 0.45, H), P(v1, -d * 0.45, H), P(v1, d * 0.45, H), P(v0, d * 0.45, H)], '#f2b51d'); } }
        }
    }
    // Snow and ash, falling through the picture at three depths.
    drawSnow(dt) {
        if (!this.theme.snow || this.calm) return;
        const { ctx, dpr, cam, t } = this, W = innerWidth, H = innerHeight, n = Q.trails ? 130 : 50;
        this.flakes ??= Array.from({ length: 130 }, (_, i) => ({ x: Math.random(), y: Math.random(), d: 0.6 + (i % 3) * 0.45 }));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const px = cam.x * cam.z, py = cam.y * cam.z, wrap = (v, m) => ((v % m) + m) % m;
        for (const d of [0.6, 1.05, 1.5]) {
            ctx.fillStyle = `rgba(240,246,250,${0.35 + d * 0.25})`; ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const f = this.flakes[i]; if (f.d !== d) continue;
                const x = wrap(f.x * W + t * 34 * d - px * d * 0.8 + Math.sin(t * 1.6 + i) * 9, W + 20) - 10, y = wrap(f.y * H + t * 52 * d + py * d * 0.8, H + 20) - 10, r = 0.9 + d * 1.1;
                ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832);
            }
            ctx.fill();
        }
    }
    // Wind: streaks past the edges of the picture, along the way we're going.
    drawSpeed(focus, k) {
        const { ctx, dpr } = this, b = focus.car.body, v = Math.hypot(b.vel.x, b.vel.y);
        if (k <= 0 || this.calm) return;
        const W = innerWidth, H = innerHeight, dx = b.vel.x / v, dy = -b.vel.y / v, R = Math.hypot(W, H) / 2 + 60;
        this.wind = ((this.wind ?? 0) + (this.dt * v * this.cam.z * 1.5) / (R * 2)) % 64;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = 'round';
        for (const [phase, w, a] of [[0, 1.1, 0.2], [1, 2, 0.26]]) {
            ctx.strokeStyle = `rgba(${focus.boosting ? '150,215,255' : '255,246,228'},${a * Math.min(1.5, k)})`; ctx.lineWidth = w; ctx.beginPath();
            for (let i = phase; i < 34; i += 2) {
                const side = ((i * 0.6180339) % 1) * 2 - 1, off = Math.sign(side) * (0.3 + 0.7 * Math.abs(side)) * R; // none over the car
                const along = (1 - ((this.wind * (1 + (i % 5) * 0.12) + i * 0.377) % 1) * 2) * R, l = (26 + (i % 7) * 13) * k;
                const x = W / 2 + dx * along - dy * off, y = H / 2 + dy * along + dx * off;
                ctx.moveTo(x, y); ctx.lineTo(x - dx * l, y - dy * l);
            }
            ctx.stroke();
        }
    }
    // Tail lights smear at speed; nitro leaves a blue streak.
    drawTrails(racers) {
        if (!Q.trails) return;
        const { ctx } = this;
        ctx.lineCap = 'butt';
        for (const [color, width, boost] of [['255,52,30', 0.26, false], ['90,190,255', 0.6, true]]) for (let band = 0; band < 4; band++) {
            ctx.strokeStyle = `rgba(${color},${[0.42, 0.28, 0.16, 0.07][band]})`; ctx.lineWidth = width; ctx.beginPath();
            for (const rc of racers) {
                const T = this.trails.get(rc);
                if (!T || rc.dead || !!rc.boosting !== boost) continue;
                const n = T.length, hi = n - 1 - Math.floor((band * n) / 4), lo = Math.max(0, n - 1 - Math.floor(((band + 1) * n) / 4));
                for (const s of [-1, 1]) for (let i = hi; i > lo; i--) { const a = T[i], b = T[i - 1], w = rc.car.halfW * 0.68 * s; ctx.moveTo(a.x - a.s * w, a.y + a.c * w); ctx.lineTo(b.x - b.s * w, b.y + b.c * w); }
            }
            ctx.stroke();
        }
    }
    drawTree(e) {
        if (!e.plant) return;
        const { ctx } = this, { x, y } = e.body.pos, { h, r } = treeSize(e), o = this.up(x, y, h);
        ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 0.45; ctx.lineCap = 'round';
        if (!e.plant.flat) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(e.rot); ctx.drawImage(e.plant.canvas, -r, -r, r * 2, r * 2); ctx.restore();
    }

    // ---------- light ----------
    lights(racers) {
        const { sky, race, t } = this, out = [];
        for (const l of this.track.lamps) {
            if (!sky.lamps && !l.fire && !l.glow) continue;
            if (!this.seen(l.x, l.y, l.r)) continue;
            const k = l.flicker ? (Math.sin(t * 23 + l.seed) + Math.sin(t * 7.3 + l.seed) > -0.9 ? 1 : 0.15) : 1;
            out.push({ x: l.x, y: l.y, r: l.r, color: l.color, a: l.glow ? 0.55 + 0.2 * Math.sin(t * 2.2 + l.seed) : l.fire ? 0.8 + 0.15 * Math.sin(t * 17 + l.seed) : 0.95 * k * sky.lamps, shadows: true, lamp: l });
        }
        for (const rc of racers) {
            const b = rc.car.body, f = fromAngle(b.angle);
            if (!rc.dead && sky.head) out.push({ x: b.pos.x + f.x * rc.car.halfL * 0.9, y: b.pos.y + f.y * rc.car.halfL * 0.9, r: 44, color: '#fff0cf', a: sky.head, cone: b.angle, shadows: true, self: rc.car });
            if (!rc.dead && (rc.input.throttle < 0 || rc.input.handbrake)) out.push({ x: b.pos.x - f.x * (rc.car.halfL + 0.5), y: b.pos.y - f.y * (rc.car.halfL + 0.5), r: 7, color: '#ff3a24', a: 0.8 });
            if (rc.flaming) out.push({ x: b.pos.x + Math.cos(rc.turret) * 5, y: b.pos.y + Math.sin(rc.turret) * 5, r: 15, color: '#ff8a35', a: 1 });
            if (rc.boosting) out.push({ x: b.pos.x - f.x * 3.5, y: b.pos.y - f.y * 3.5, r: 13, color: '#4ab8ff', a: 0.9 });
            if (rc.shield > 0) out.push({ x: b.pos.x, y: b.pos.y, r: 9, color: '#7fe9ff', a: 0.7 });
            if ((rc.dead && race.t - rc.dead < 14) || rc.burn > 0) out.push({ x: b.pos.x, y: b.pos.y, r: 17 + Math.sin(t * 19 + rc.dist) * 2, color: '#ff8a35', a: 0.95, shadows: true, self: rc.car });
        }
        for (const k of race.rockets) out.push({ x: k.x, y: k.y, r: 14, color: '#ff9a4a', a: 1 });
        for (const o of race.oils) if (o.fire > 0) out.push({ x: o.x, y: o.y, r: 17 + Math.sin(t * 17) * 2, color: '#ff7a2a', a: 1, shadows: true });
        for (const f of this.flashes) out.push({ x: f.x, y: f.y, r: f.r, color: f.color, a: f.life / f.max, shadows: f.shadows });
        for (const it of race.items) if (it.wait <= 0) out.push({ x: it.x, y: it.y, r: 5, color: GEAR[it.type].color, a: 0.75 });
        return out.filter((l) => this.seen(l.x, l.y, l.r));
    }

    lighting(statics, clutter, racers) {
        const { ctx, canvas, lightMap: lm, lightCtx: g, sky, s } = this, q = LIGHT_SCALE;
        const W = Math.ceil(canvas.width * q), H = Math.ceil(canvas.height * q);
        if (lm.width !== W || lm.height !== H) { lm.width = W; lm.height = H; }
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        g.fillStyle = sky.ambient; g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'lighter';
        const sq = s * q, [, , , , e, f] = this.tf;
        const still = statics.filter((x) => x.tall > 0.7 && !THIN.has(x.kind)), moving = [...clutter.filter((c) => c.kind !== 'cone'), ...racers.filter((r) => r.z < 0.5).map((r) => r.car)], solids = [...still, ...moving];
        const cut = []; // lights with something in the way
        for (const l of this.lights(racers)) {
            const cone = l.cone !== undefined, c = cone ? Math.cos(l.cone) : 1, d = cone ? Math.sin(l.cone) : 0;
            l.x0 = e * q + l.x * sq; l.y0 = f * q - l.y * sq;
            l.sprite = l.lamp ? this.lampSprite(l.lamp) : lightSprite(cone ? 'cone' : 'round', l.color);
            // the lit part in the light's own frame (m): a cone needs no room behind or far aside
            const [u0, u1, v] = cone ? [-l.r * 0.15, l.r, l.r * 0.42] : [-l.r, l.r, l.r];
            const near = l.shadows && (Q.shadows === 2 || (Q.shadows === 1 && cone && l.self === this.race.player?.car)) ? (l.lamp ? moving : solids).filter((o) => {
                if (o === l.self || o.kind === 'tree') return false;
                const dx = o.body.pos.x - l.x, dy = o.body.pos.y - l.y, R = o.radius, a = dx * c + dy * d, b = -dx * d + dy * c;
                return a > u0 - R && a < u1 + R && Math.abs(b) < v + R && dx * dx + dy * dy < (l.r + R) ** 2;
            }) : [];
            if (near.length) { cut.push(Object.assign(l, { near, c, d, u0, v, w: Math.ceil((u1 - u0) * sq) + 2, h: Math.ceil(v * 2 * sq) + 2 })); continue; }
            const r = l.r * sq;
            g.globalAlpha = Math.min(1, l.a);
            g.setTransform(c, -d, d, c, l.x0, l.y0);
            g.drawImage(l.sprite, -r, -r, r * 2, r * 2);
        }
        // Draw those side by side on one sheet, cut all the shadows out there, then
        // add them up. Going back and forth between canvases for every light is
        // what phones are slow at.
        const sh = this.shade, k = this.shadeCtx;
        cut.sort((a, b) => b.h - a.h);
        let px = 0, py = 0, row = 0;
        const wide = Math.max(1024, ...cut.map((l) => l.w));
        for (const l of cut) {
            if (px + l.w > wide) { px = 0; py += row; row = 0; }
            l.px = px; l.py = py; px += l.w; row = Math.max(row, l.h);
        }
        if (sh.width < wide || sh.height < py + row) { sh.width = wide; sh.height = Math.max(sh.height, Math.ceil((py + row) / 256) * 256); }
        k.setTransform(1, 0, 0, 1, 0, 0);
        k.globalCompositeOperation = 'source-over';
        k.clearRect(0, 0, wide, py + row);
        k.fillStyle = 'rgba(0,0,0,0.92)';
        for (const l of cut) {
            k.save();
            k.beginPath(); k.rect(l.px, l.py, l.w, l.h); k.clip();
            const r = l.r * sq, x = l.px + 1 - l.u0 * sq, y = l.py + 1 + l.v * sq;
            k.setTransform(1, 0, 0, 1, x, y);
            k.drawImage(l.sprite, -r, -r, r * 2, r * 2);
            k.globalCompositeOperation = 'destination-out';
            // world -> the light's own frame, y down
            k.setTransform(l.c * sq, l.d * sq, l.d * sq, -l.c * sq, x - (l.x * l.c + l.y * l.d) * sq, y + (l.y * l.c - l.x * l.d) * sq);
            k.beginPath();
            for (const o of l.near) this.castShadow(k, l, o);
            k.fill();
            k.restore();
        }
        for (const l of cut) {
            g.globalAlpha = Math.min(1, l.a);
            g.setTransform(l.c, -l.d, l.d, l.c, l.x0, l.y0);
            g.drawImage(sh, l.px, l.py, l.w, l.h, l.u0 * sq - 1, -l.v * sq - 1, l.w, l.h);
        }
        g.globalAlpha = 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(lm, 0, 0, W, H, 0, 0, W / q, H / q);
        // a little haze where it's bright
        if (this.skyId !== 'day') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = this.skyId === 'night' ? 0.09 : 0.04; ctx.drawImage(lm, 0, 0, W, H, 0, 0, W / q, H / q); ctx.globalAlpha = 1; }
        ctx.globalCompositeOperation = 'source-over';
    }
    // A street lamp's light with the shadows of everything that never moves, made once.
    lampSprite(l) {
        if (l.sprite) return l.sprite;
        const n = Math.ceil(l.r * 2 * 5), k = n / (l.r * 2), c = canvasOf(n, n), g = c.getContext('2d');
        g.drawImage(lightSprite('round', l.color), 0, 0, n, n);
        g.globalCompositeOperation = 'destination-out';
        g.setTransform(k, 0, 0, -k, n / 2 - l.x * k, n / 2 + l.y * k);
        g.fillStyle = 'rgba(0,0,0,0.92)';
        g.beginPath();
        for (const o of this.race.statGrid.near(v2(l.x, l.y), l.r + 14)) if (o.tall > 0.7 && !THIN.has(o.kind) && Math.hypot(o.body.pos.x - l.x, o.body.pos.y - l.y) > 0.5 && Math.hypot(o.body.pos.x - l.x, o.body.pos.y - l.y) < l.r + o.radius) this.castShadow(g, l, o);
        g.fill();
        return (l.sprite = c);
    }
    // Adds to the path the dark behind a solid thing: its far edges stretched away from the light.
    castShadow(c, l, o) {
        const p = this.corners(o), far = l.r * 2.2;
        const low = o.tall < 1.3 || o.kind === 'car'; // low things: the light passes over after a while
        for (let i = 0; i < 4; i++) {
            const a = p[i], b = p[(i + 1) % 4];
            // corners run anticlockwise, so the outward side of a->b is on its right
            if ((b.y - a.y) * (l.x - a.x) - (b.x - a.x) * (l.y - a.y) > 0) continue;
            const ray = (q) => { const dx = q.x - l.x, dy = q.y - l.y, d = Math.hypot(dx, dy) || 0.01, k = low ? Math.min(far, 5 + d * 0.9) / d : far / d; return { x: q.x + dx * k, y: q.y + dy * k }; };
            const a2 = ray(a), b2 = ray(b);
            c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b2.x, b2.y); c.lineTo(a2.x, a2.y); c.closePath();
        }
    }

    // Things that glow by themselves, drawn over the darkness.
    drawGlow(statics, racers) {
        const { ctx, race, sky, t } = this;
        const halo = (x, y, r, color, a = 1) => { ctx.globalAlpha = a; ctx.drawImage(lightSprite('halo', color), x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };
        ctx.globalCompositeOperation = 'lighter';
        if (sky.lamps && this.skyId !== 'day') for (const [a, b, c, d, l] of this.windows) {
            const n = Math.floor(l / 2.4), m = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
            ctx.strokeStyle = 'rgba(255,196,110,0.55)'; ctx.lineWidth = 0.5; ctx.beginPath();
            for (let i = 0; i < n; i++) if ((i * 7 + Math.round(a.x)) % 3) { const u = (i + 0.3) / n, w = (i + 0.7) / n, p = m(m(a, b, u), m(c, d, u), 0.6), q = m(m(a, b, w), m(c, d, w), 0.6); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
            ctx.stroke();
        }
        for (const l of this.track.lamps) if (l.fire && this.seen(l.x, l.y, 10)) { const p = this.up(l.x, l.y, 9), w = Math.sin(t * 13 + l.seed) * 0.4; halo(p.x + w, p.y, 4.4, '#ff6a22'); halo(p.x + w * 1.6, p.y + 0.5, 2.6, '#ffd27a'); }
        for (const k of this.rings) { const u = 1 - k.life / 0.8; ctx.strokeStyle = `rgba(255,236,190,${(1 - u) * 0.8})`; ctx.lineWidth = 3 * (1 - u) + 0.3; ctx.beginPath(); ctx.arc(k.x, k.y, 3 + u * 30, 0, 6.2832); ctx.stroke(); }
        for (const c of race.clutter) if (c.kind === 'bomb' && c.fused && this.seen(c.body.pos.x, c.body.pos.y, 6)) halo(c.body.pos.x, c.body.pos.y, 5, '#ff4a20', 0.5 + 0.5 * Math.sin(t * 40));
        this.drawTrails(racers);
        this.drawParticles(true);
        const T = race.target;
        if (T && !T.dead) {
            const p = T.car.body.pos, f = fromAngle(T.car.body.angle);
            // the mender's hose, and where to drive to take the crippled tanker
            for (const rc of racers) if (rc.mending && !rc.dead) { const o = rc.car.body.pos; ctx.strokeStyle = `rgba(83,224,122,${0.45 + 0.3 * Math.sin(t * 14)})`; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(p.x - f.x * T.car.halfL, p.y - f.y * T.car.halfL); ctx.stroke(); }
            if (race.crippled) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(T.car.body.angle); ctx.fillStyle = `rgba(83,224,122,${race.boarding ? 0.34 : 0.13 + 0.07 * Math.sin(t * 6)})`; for (const s of [-1, 1]) ctx.fillRect(-8, s > 0 ? 1.9 : -5.6, 16, 3.7); ctx.restore(); }
        }
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,214,130,0.9)'; ctx.lineWidth = 0.16; ctx.beginPath();
        for (const k of race.bullets) { ctx.moveTo(k.x, k.y); ctx.lineTo(k.x - k.vx * 0.022, k.y - k.vy * 0.022); }
        ctx.stroke();
        for (const m of race.mines) if (Math.sin(t * 9 + m.x) > 0.2) halo(m.x, m.y, 1.3, '#ff3020');
        for (const rc of racers) {
            if (rc.dead) continue;
            const b = rc.car.body, f = fromAngle(b.angle), l = rc.car.halfL, w = rc.car.halfW, p = this.up(b.pos.x, b.pos.y, rc.z * 2.4);
            const spot = (u, v, r, color, a) => halo(p.x + f.x * u - f.y * v, p.y + f.y * u + f.x * v, r, color, a);
            if (sky.head) for (const s of [-1, 1]) spot(l * 0.95, s * w * 0.66, 0.9, '#fff3d6', 0.9);
            const brake = rc.input.throttle < 0 || rc.input.handbrake;
            if (brake || sky.head === 1) for (const s of [-1, 1]) spot(-l, s * w * 0.68, brake ? 1.1 : 0.6, '#ff2a1a', brake ? 1 : 0.6);
        }
        ctx.globalCompositeOperation = 'source-over';
        for (const k of race.rockets) {
            ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a);
            ctx.fillStyle = '#ded6c6'; ctx.fillRect(-0.7, -0.17, 1.2, 0.34);
            ctx.fillStyle = '#d9452b'; ctx.beginPath(); ctx.moveTo(0.5, 0.17); ctx.lineTo(0.95, 0); ctx.lineTo(0.5, -0.17); ctx.fill();
            ctx.fillRect(-0.85, -0.38, 0.3, 0.76);
            ctx.restore();
        }
        for (const rc of racers) if (rc.shield > 0) {
            const { x, y } = rc.car.body.pos;
            ctx.strokeStyle = `rgba(127,233,255,${rc.shield < 1.5 ? 0.35 + 0.35 * Math.sin(t * 25) : 0.75})`; ctx.lineWidth = 0.18;
            ctx.beginPath(); ctx.arc(x, y, rc.car.radius + 0.5 + Math.sin(t * 8) * 0.08, 0, 7); ctx.stroke();
        }
    }

    // Names and health over the rivals; brackets on the rocket's target.
    drawLabels(racers, focus) {
        const { ctx, race, dpr } = this, [s, , , , e, f] = this.tf;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const S = (p) => [(e + p.x * s) / dpr, (f - p.y * s) / dpr];
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
        for (const rc of racers) {
            if (rc === focus || rc.dead) continue;
            const [x, y0] = S(rc.car.body.pos), y = y0 - (rc.car.radius * s) / dpr - 8;
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 21, y, 42, 5);
            ctx.fillStyle = rc.hp / rc.maxHp > 0.35 ? '#e9dfce' : '#ff5a3c'; ctx.fillRect(x - 20, y + 1, 40 * Math.max(0, rc.hp / rc.maxHp), 3);
            const name = rc.foe ? L(rc.name) : `${rc.place}. ${L(rc.name)}`;
            ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3; ctx.strokeText(name, x, y - 4);
            ctx.fillStyle = rc.foe ? rc.color : '#f3ebdb'; ctx.fillText(name, x, y - 4);
        }
        // the target is out of the picture: which way?
        const T = race.target;
        if (T && !T.dead && !this.seen(T.car.body.pos.x, T.car.body.pos.y, 0)) {
            const p = focus.car.body.pos, q = T.car.body.pos, [x0, y0] = S(p), a = Math.atan2(-(q.y - p.y), q.x - p.x), r = Math.min(innerWidth, innerHeight) * 0.2;
            const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r;
            ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#ffb52e'; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-7, 9); ctx.lineTo(-3, 0); ctx.lineTo(-7, -9); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
            const m = `${Math.round(Math.hypot(q.x - p.x, q.y - p.y))} m`;
            ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3; ctx.strokeText(m, x, y + 24); ctx.fillStyle = '#ffb52e'; ctx.fillText(m, x, y + 24);
        }
        const aim = focus.isPlayer && !focus.dead && focus.rocket > 0 ? race.lock(focus) : null;
        const mark = (rc, color, grow) => {
            const [x, y] = S(rc.car.body.pos), r = (rc.car.radius * s) / dpr + grow;
            ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
            for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(x + a * r, y + b * r * 0.55); ctx.lineTo(x + a * r, y + b * r); ctx.lineTo(x + a * r * 0.55, y + b * r); }
            ctx.stroke();
        };
        if (aim) mark(aim, '#ff5a3c', 3);
    }
}

// Little pictures for the pick-ups and the HUD, in a -1..1 box (y up), current fill colour.
export function drawIcon(g, type, k = 1) {
    g.save();
    g.scale(k, k);
    g.strokeStyle = g.fillStyle; g.lineWidth = 0.24; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    if (type === 'rocket') { g.rotate(-0.78); g.moveTo(-0.28, -0.6); g.lineTo(-0.28, 0.35); g.lineTo(0, 1); g.lineTo(0.28, 0.35); g.lineTo(0.28, -0.6); g.fill(); g.beginPath(); g.moveTo(-0.65, -0.9); g.lineTo(-0.28, -0.2); g.lineTo(0.28, -0.2); g.lineTo(0.65, -0.9); g.fill(); }
    else if (type === 'mine') { g.arc(0, 0, 0.52, 0, 7); g.fill(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.moveTo(Math.cos(a) * 0.5, Math.sin(a) * 0.5); g.lineTo(Math.cos(a) * 0.88, Math.sin(a) * 0.88); } g.stroke(); }
    else if (type === 'oil') { g.moveTo(0, 1); g.bezierCurveTo(0.35, 0.35, 0.7, 0, 0.7, -0.32); g.arc(0, -0.32, 0.7, 0, -Math.PI, true); g.bezierCurveTo(-0.7, 0, -0.35, 0.35, 0, 1); g.fill(); }
    else if (type === 'nitro') { g.moveTo(0.25, 1); g.lineTo(-0.6, -0.12); g.lineTo(-0.05, -0.12); g.lineTo(-0.25, -1); g.lineTo(0.6, 0.18); g.lineTo(0.05, 0.18); g.closePath(); g.fill(); }
    else if (type === 'ammo') for (const x of [-0.6, 0, 0.6]) { g.rect(x - 0.2, -0.85, 0.4, 1); g.moveTo(x + 0.2, 0.25); g.arc(x, 0.25, 0.2, 0, Math.PI); g.fill(); }
    else if (type === 'repair') { g.rect(-0.27, -0.85, 0.54, 1.7); g.rect(-0.85, -0.27, 1.7, 0.54); g.fill(); }
    else { g.moveTo(0, 0.95); g.lineTo(0.75, 0.6); g.lineTo(0.7, -0.2); g.quadraticCurveTo(0.45, -0.75, 0, -0.98); g.quadraticCurveTo(-0.45, -0.75, -0.7, -0.2); g.lineTo(-0.75, 0.6); g.closePath(); g.stroke(); }
    g.restore();
}
