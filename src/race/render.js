// Draws the race: track, cars, effects, and the light. Every frame a small
// "light map" is built (ambient + lamps, headlights, fire...), where solid
// things cast shadows away from each light; the scene is multiplied by it.
// The sun or moon adds long directional shadows, and tall things lean away
// from the camera like in the old top-down games.
import { v2, fromAngle } from '../vec.js';
import { drawSprite } from '../sprites.js';
import { GEAR } from './cars.js';

const LEAN = 0.012;           // how much height (m) pushes things outwards from the camera
const LIGHT_SCALE = 1 / 4;    // light map resolution
const MAX_PARTICLES = 700, MAX_SKIDS = 2600;

export const SKIES = {
    night: { name: 'Éjszaka', ambient: '#323963', sun: { x: 0.55, y: -0.5, a: 0.28 }, lamps: 1, head: 1 },
    sunset: { name: 'Alkony', ambient: '#b98573', sun: { x: -1.5, y: -0.55, a: 0.42 }, lamps: 0.5, head: 0.5 },
    day: { name: 'Nappal', ambient: '#f3eee2', sun: { x: 0.6, y: -0.75, a: 0.38 }, lamps: 0, head: 0 },
};
const THEMES = {
    docks: { ground: '#5a5c58', specks: ['#66685f', '#4f524f', '#6f6b5e', '#474b4a'], bank: '#8b8b86', water: '#1d4a5c', wave: '#5f97a6' },
    canyon: { ground: '#b67a4c', specks: ['#c48a5a', '#a86b40', '#cf9a68', '#96603a'], bank: '#7f4c2e', water: '#2f7f86', wave: '#9fd6cf' },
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
    const out = {};
    for (const c of cars) {
        const s = doc.sprites.find((x) => x.id === c.sprite), cut = canvasOf(s.w, s.h), g = cut.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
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
const treeSize = (e) => { const r = Math.max(1.6, e.plant.radius); return { r, h: Math.min(4, r * 1.1), leafy: !e.bare }; };

export class RaceView {
    constructor(canvas, race, skyId, art) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.race = race; this.track = race.track; this.art = art;
        this.sky = SKIES[skyId]; this.skyId = skyId;
        this.theme = THEMES[race.track.def.theme];
        this.groundTile = groundTile(this.theme);
        this.lightMap = canvasOf(8, 8); this.lightCtx = this.lightMap.getContext('2d');
        this.shade = canvasOf(8, 8); this.shadeCtx = this.shade.getContext('2d');
        const p = (race.player ?? race.racers[0]).car.body.pos;
        this.cam = { x: p.x, y: p.y, z: 18, shake: 0 };
        this.t = 0;
        this.particles = []; this.skids = []; this.skidAt = 0; this.lastSkid = new Map();
        this.scorch = []; this.flashes = []; this.tracers = [];
        this.buildPaths();
    }

    // Static shapes, once.
    buildPaths() {
        const T = this.track, M = T.main;
        const poly = (path, get, n, close) => { for (let i = 0; i < n; i++) { const q = get(i); i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y); } if (close) path.closePath(); };
        const N = M.pts.length, off = (lat) => (i) => M.at(M.pts[i].s, lat);
        this.road = new Path2D();
        poly(this.road, off(M.width / 2), N, true);
        poly(this.road, off(-M.width / 2), N, true);
        this.edges = new Path2D();
        for (const l of [1, -1]) poly(this.edges, off(l * (M.width / 2 - 0.5)), N, true);
        // kerbs through the bends
        this.kerbs = new Path2D();
        for (const l of [1, -1]) {
            let on = false;
            for (let i = 0; i < N; i++) {
                const q = off(l * (M.width / 2 - 0.1))(i), bend = Math.abs(M.pts[i].k) > 1 / 70;
                if (bend) on ? this.kerbs.lineTo(q.x, q.y) : this.kerbs.moveTo(q.x, q.y);
                on = bend;
            }
        }
        this.side = T.branches.map((b) => { const p = new Path2D(); poly(p, (i) => b.pts[i], b.pts.length); return { p, b }; });
        this.waters = T.water.map((w) => { const p = new Path2D(); const q = w.pts.map(([x, y]) => v2(x, y));
            poly(p, (i) => q[i], q.length);
            const waves = [-0.4, -0.26, -0.12, 0.03, 0.17, 0.3, 0.42].map((k) => {
                const o = new Path2D();
                poly(o, (i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, d = w.width * k + Math.sin(i * 1.7 + k * 20) * 0.35; return v2(q[i].x - ((b.y - a.y) / l) * d, q[i].y + ((b.x - a.x) / l) * d); }, q.length);
                return o;
            });
            return { p, w: w.width, waves };
        });
    }

    resize() {
        const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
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
        if (this.particles.length > MAX_PARTICLES) return;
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
            const nose = { x: b.pos.x + f.x * car.halfL * 0.7, y: b.pos.y + f.y * car.halfL * 0.7 };
            if (hurt > 0.5 && chance(hurt * 26)) this.puff('smoke', nose.x, nose.y, { size: 0.7, v: 1, life: 0.9, grow: 1.6 });
            if ((hurt > 0.78 || rc.burn > 0) && chance(30)) this.puff('fire', nose.x, nose.y, { size: 0.6, v: 2, life: 0.25 });
            if (rc.boosting) for (const s of [-1, 1]) this.puff('nitro', b.pos.x - f.x * car.halfL - f.y * s * 0.5, b.pos.y - f.y * car.halfL + f.x * s * 0.5, { size: 0.5, a: b.angle + Math.PI, v: 9, life: 0.12, vx: b.vel.x, vy: b.vel.y });
            if (!rc.air && speed > 9 && rc.surf !== 1 && chance(speed * 1.1)) this.puff('dust', b.pos.x - f.x * car.halfL, b.pos.y - f.y * car.halfL, { size: 0.8, v: 1.6, life: 0.8, grow: 2.2 });
            for (const w of car.wheels) {
                const mark = !w.front && !rc.air && rc.surf === 1 && (w.skidding || rc.slick > 0) && speed > 3, last = this.lastSkid.get(w);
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
        const zoom = (17.5 / (1 + speed * 0.016) - focus.z * 0.35) * size;
        cam.z += (zoom - cam.z) * Math.min(1, dt * 2.5);
        // look ahead, but on a small screen keep the car well inside it; held
        // upright with touch controls, the picture is centred above the thumbs
        const thumbs = document.body.classList.contains('touch') && innerHeight > innerWidth ? innerHeight * 0.2 : 0;
        const far = Math.min(1, ((innerHeight - thumbs) * 0.22) / cam.z / Math.max(1, Math.abs(b.vel.y) * 0.42), (innerWidth * 0.26) / cam.z / Math.max(1, Math.abs(b.vel.x) * 0.42)) * 0.42;
        cam.x += (b.pos.x + b.vel.x * far - cam.x) * Math.min(1, dt * 5);
        cam.y += (b.pos.y + b.vel.y * far - thumbs / 2 / cam.z - cam.y) * Math.min(1, dt * 5);
        const s = (this.s = cam.z * this.dpr), shake = cam.shake ** 2 * 0.9;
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
        this.drawTall(statics);
        this.lighting(statics, clutter, racers);
        ctx.setTransform(...this.tf);
        this.drawGlow(statics, racers);
        this.drawLabels(racers, focus);
    }

    fillTiles(tile) {
        const { ctx, view } = this, z = tile.size;
        for (let x = Math.floor(view.x0 / z) * z; x < view.x1; x += z) for (let y = Math.floor(view.y0 / z) * z; y < view.y1; y += z)
            ctx.drawImage(tile.image, 0.5, 0.5, tile.image.width - 1, tile.image.height - 1, x, y, z + 0.02, z + 0.02);
    }

    drawGround() {
        const { ctx, track: T, theme } = this, stroke = (p, w, color) => { ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke(p); };
        this.fillTiles(this.groundTile);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const { p, b } of this.side) {
            if (b.kind === 'dirt') {
                stroke(p, b.width + 1.6, 'rgba(70,40,20,0.28)');
                stroke(p, b.width, T.docks ? '#6d5a43' : '#9a5f38');
                stroke(p, b.width * 0.62, 'rgba(60,34,16,0.22)');
                stroke(p, b.width * 0.24, T.docks ? '#6d5a43' : '#9a5f38');
            } else { stroke(p, b.width + 0.8, '#8d8c86'); stroke(p, b.width, '#4a4d52'); }
        }
        ctx.lineCap = 'butt';
        for (const { p, w, waves } of this.waters) {
            stroke(p, w + 3, theme.bank); stroke(p, w + 1, 'rgba(0,0,0,0.35)'); stroke(p, w, theme.water);
            ctx.globalAlpha = 0.3;
            waves.forEach((k, i) => { ctx.setLineDash([2 + (i % 3) * 1.5, 7 + (i % 2) * 5]); ctx.lineDashOffset = -this.t * (1.6 + (i % 3) * 0.5) - i * 4; stroke(k, 0.16, theme.wave); });
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
        }
        // main road
        stroke(this.road, 1.2, 'rgba(0,0,0,0.3)');
        ctx.save();
        ctx.clip(this.road, 'evenodd');
        this.fillTiles(this.art.asphalt);
        ctx.restore();
        stroke(this.edges, 0.22, 'rgba(235,228,205,0.75)');
        stroke(this.kerbs, 1, '#e8e2d6');
        ctx.setLineDash([2, 2]); stroke(this.kerbs, 1, '#b5291c'); ctx.setLineDash([]);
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
    startLine() {
        const { ctx } = this, M = this.track.main, q = M.at(0), n = 16, c = M.width / n;
        ctx.save();
        ctx.translate(q.x, q.y); ctx.rotate(Math.atan2(q.ty, q.tx));
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = (i + j) % 2 ? '#16130f' : '#ece5d6'; ctx.fillRect(j * c, -M.width / 2 + i * c, c, c); }
        ctx.restore();
        for (const g of this.track.grid) {
            ctx.save();
            ctx.translate(g.x, g.y); ctx.rotate(g.angle);
            ctx.strokeStyle = 'rgba(236,229,214,0.7)'; ctx.lineWidth = 0.18;
            ctx.beginPath(); ctx.moveTo(1.6, 1.7); ctx.lineTo(3.3, 1.7); ctx.lineTo(3.3, -1.7); ctx.lineTo(1.6, -1.7); ctx.stroke();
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
        if (rc.ram > 0 && !rc.dead) {
            ctx.fillStyle = '#9a958c'; ctx.strokeStyle = '#2a2623'; ctx.lineWidth = 0.06;
            ctx.beginPath();
            for (let i = -2; i <= 2; i++) { const y = (i / 2.4) * w; ctx.moveTo(l - 0.15, y + 0.2); ctx.lineTo(l + 0.55, y); ctx.lineTo(l - 0.15, y - 0.2); }
            ctx.fill(); ctx.stroke();
        }
        drawSprite(ctx, this.art.cars[rc.def.id][rc.dead ? 'burnt' : 'live'], l * 2, w * 2 / 0.92);
        if (!rc.dead) {
            for (const s of [-1, 1]) {
                const y = s * w * 0.55, kick = rc.firing && rc.gunSide === s ? 0.12 : 0;
                ctx.fillStyle = '#24211f'; ctx.fillRect(l * 0.3, y - 0.2, 0.75, 0.4);
                ctx.fillStyle = '#4b4743'; ctx.fillRect(l * 0.3 + 0.6 - kick, y - 0.09, l * 0.7 - 0.2, 0.18);
            }
            if (rc.rocket > 0) {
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
                const color = { fire: t > 0.55 ? '#ffd27a' : '#ff6a22', nitro: '#5fc9ff', smoke: '#1d1a1a', dust: this.track.docks ? '#9a927f' : '#d29a6c', drop: '#cfeef2' }[p.type];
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
    drawTree(e) {
        if (!e.plant) return;
        const { ctx } = this, { x, y } = e.body.pos, { h, r } = treeSize(e), o = this.up(x, y, h);
        ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 0.45; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(o.x, o.y); ctx.stroke();
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(e.rot); ctx.drawImage(e.plant.canvas, -r, -r, r * 2, r * 2); ctx.restore();
    }

    // ---------- light ----------
    lights(racers) {
        const { sky, race, t } = this, out = [];
        if (sky.lamps) for (const l of this.track.lamps) {
            if (!this.seen(l.x, l.y, l.r)) continue;
            const k = l.flicker ? (Math.sin(t * 23 + l.seed) + Math.sin(t * 7.3 + l.seed) > -0.9 ? 1 : 0.15) : 1;
            out.push({ x: l.x, y: l.y, r: l.r, color: l.color, a: 0.95 * k * sky.lamps, shadows: true });
        }
        for (const rc of racers) {
            const b = rc.car.body, f = fromAngle(b.angle);
            if (!rc.dead && sky.head) out.push({ x: b.pos.x + f.x * rc.car.halfL * 0.9, y: b.pos.y + f.y * rc.car.halfL * 0.9, r: 44, color: '#fff0cf', a: sky.head, cone: b.angle, shadows: true, self: rc.car });
            if (!rc.dead && (rc.input.throttle < 0 || rc.input.handbrake)) out.push({ x: b.pos.x - f.x * (rc.car.halfL + 0.5), y: b.pos.y - f.y * (rc.car.halfL + 0.5), r: 7, color: '#ff3a24', a: 0.8 });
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
        const solids = [...statics.filter((x) => x.tall > 0.7 && x.kind !== 'rail'), ...clutter.filter((c) => c.kind !== 'cone'), ...racers.filter((r) => r.z < 0.5).map((r) => r.car)];
        for (const l of this.lights(racers)) {
            const x = e * q + l.x * sq, y = f * q - l.y * sq, r = l.r * sq, sprite = lightSprite(l.cone === undefined ? 'round' : 'cone', l.color);
            const near = l.shadows ? solids.filter((o) => o !== l.self && Math.hypot(o.body.pos.x - l.x, o.body.pos.y - l.y) < l.r + o.radius) : [];
            g.globalAlpha = Math.min(1, l.a);
            if (!near.length) {
                g.save(); g.translate(x, y); if (l.cone !== undefined) g.rotate(-l.cone);
                g.drawImage(sprite, -r, -r, r * 2, r * 2); g.restore();
                continue;
            }
            // draw the light by itself, cut the shadows out, then add it
            const n = Math.ceil(r * 2) + 2, sh = this.shade, c = this.shadeCtx;
            if (sh.width < n) sh.width = sh.height = n + 32;
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, n, n);
            c.save(); c.translate(n / 2, n / 2); if (l.cone !== undefined) c.rotate(-l.cone); c.drawImage(sprite, -r, -r, r * 2, r * 2); c.restore();
            c.globalCompositeOperation = 'destination-out';
            c.setTransform(sq, 0, 0, -sq, n / 2 - l.x * sq, n / 2 + l.y * sq);
            c.fillStyle = 'rgba(0,0,0,0.92)';
            for (const o of near) this.castShadow(c, l, o);
            g.drawImage(sh, 0, 0, n, n, x - n / 2, y - n / 2, n, n);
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
    // The dark behind a solid thing: its far edges stretched away from the light.
    castShadow(c, l, o) {
        const p = this.corners(o), far = l.r * 2.2;
        if (o.kind === 'tree') return;
        const low = o.tall < 1.3 || o.kind === 'car'; // low things: the light passes over after a while
        for (let i = 0; i < 4; i++) {
            const a = p[i], b = p[(i + 1) % 4];
            // corners run anticlockwise, so the outward side of a->b is on its right
            if ((b.y - a.y) * (l.x - a.x) - (b.x - a.x) * (l.y - a.y) > 0) continue;
            const ray = (q) => { const dx = q.x - l.x, dy = q.y - l.y, d = Math.hypot(dx, dy) || 0.01, k = low ? Math.min(far, 5 + d * 0.9) / d : far / d; return { x: q.x + dx * k, y: q.y + dy * k }; };
            const a2 = ray(a), b2 = ray(b);
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b2.x, b2.y); c.lineTo(a2.x, a2.y); c.closePath(); c.fill();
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
        this.drawParticles(true);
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
            ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 3; ctx.strokeText(`${rc.place}. ${rc.name}`, x, y - 4);
            ctx.fillStyle = '#f3ebdb'; ctx.fillText(`${rc.place}. ${rc.name}`, x, y - 4);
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
