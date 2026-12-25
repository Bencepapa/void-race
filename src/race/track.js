// Turns a track definition (tracks.js) into everything the race needs:
// sampled paths, a surface map, solid scenery, loose clutter, ramps, items,
// lamps and the starting grid. No drawing here, so it also runs in Node.
import { v2 } from '../vec.js';
import { Body } from '../body.js';
import { solid } from '../city.js';
import { rng } from '../level.js';
import { THEMES } from './themes.js';

const STEP = 2;            // m between path samples
export const OFF = 0, ASPHALT = 1, DIRT = 2, WATER = 3, SNOW = 4, ICE = 5;
// How well tyres hold on to each.
export const GRIP = { [OFF]: 0.68, [ASPHALT]: 1, [DIRT]: 0.78, [WATER]: 1, [SNOW]: 0.76, [ICE]: 0.3 };

function catmull(p0, p1, p2, p3, t) {
    const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

// A polyline with arc length, tangents and curvature (+ = left).
export class Path {
    constructor(raw, { closed = false, width, kind = 'asphalt', name = '' }) {
        Object.assign(this, { closed, width, kind, name });
        // resample evenly
        const S = [0];
        const src = closed ? [...raw, raw[0]] : raw;
        for (let i = 1; i < src.length; i++) S.push(S[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]));
        this.length = S[S.length - 1];
        const n = Math.round(this.length / STEP);
        this.step = this.length / n;
        this.pts = [];
        for (let i = 0, j = 0; i < (closed ? n : n + 1); i++) {
            const s = i * this.step;
            while (j < S.length - 2 && S[j + 1] < s) j++;
            const f = (s - S[j]) / (S[j + 1] - S[j] || 1);
            this.pts.push({ x: src[j][0] + (src[j + 1][0] - src[j][0]) * f, y: src[j][1] + (src[j + 1][1] - src[j][1]) * f, s });
        }
        const N = this.pts.length, at = (i) => this.pts[closed ? (i + N) % N : Math.max(0, Math.min(N - 1, i))];
        this.pts.forEach((p, i) => {
            const a = at(i - 1), b = at(i + 1), d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            p.tx = (b.x - a.x) / d; p.ty = (b.y - a.y) / d;
        });
        this.pts.forEach((p, i) => {
            const a = at(i - 2), b = at(i + 2);
            p.k = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty) / (4 * this.step);
        });
    }
    // Position (and direction) at arc length s, shifted `lat` metres to the left.
    at(s, lat = 0) {
        const N = this.pts.length;
        if (this.closed) s = ((s % this.length) + this.length) % this.length;
        else s = Math.max(0, Math.min(this.length, s));
        const f = s / this.step, i = Math.min(Math.floor(f), N - 1), u = f - i;
        const a = this.pts[i], b = this.closed ? this.pts[(i + 1) % N] : this.pts[Math.min(N - 1, i + 1)];
        const tx = a.tx + (b.tx - a.tx) * u, ty = a.ty + (b.ty - a.ty) * u, l = Math.hypot(tx, ty) || 1;
        return { x: a.x + (b.x - a.x) * u - (ty / l) * lat, y: a.y + (b.y - a.y) * u + (tx / l) * lat, tx: tx / l, ty: ty / l, k: a.k, g: a.g ?? 1 };
    }
}

// Straight streets with round corners of radius R through the points. Returns the
// line and, for each point, which sample of the line belongs to it.
function streets(pts, R, closed) {
    const out = [], at = [], n = pts.length;
    pts.forEach((p, i) => {
        const a = pts[closed ? (i + n - 1) % n : i - 1], b = pts[closed ? (i + 1) % n : i + 1];
        if (a && b) {
            const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
            const turn = Math.acos(Math.max(-1, Math.min(1, -(ua[0] * ub[0] + ua[1] * ub[1]))));
            if (turn > 0.02) {
                const d = Math.min(R * Math.tan(turn / 2), la * 0.49, lb * 0.49), r = d / Math.tan(turn / 2), l = Math.hypot(ua[0] + ub[0], ua[1] + ub[1]), h = r / Math.cos(turn / 2);
                const c = [p[0] + ((ua[0] + ub[0]) / l) * h, p[1] + ((ua[1] + ub[1]) / l) * h], a0 = Math.atan2(p[1] + ua[1] * d - c[1], p[0] + ua[0] * d - c[0]);
                let da = Math.atan2(p[1] + ub[1] * d - c[1], p[0] + ub[0] * d - c[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
                for (let k = 0; k <= 12; k++) { if (k === 6) at.push(out.length); out.push([c[0] + Math.cos(a0 + (da * k) / 12) * r, c[1] + Math.sin(a0 + (da * k) / 12) * r]); }
                return;
            }
        }
        at.push(out.length); out.push([...p]);
    });
    return { line: out, at };
}

// Loose things: mass, friction (1/s) and size. They all get pushed around by cars.
const LOOSE = {
    crate: { half: [0.65, 0.95], mass: 110, drag: 2.6, hp: 14, tall: 1.2 },
    barrel: { half: [0.48, 0.48], mass: 60, drag: 1.6, hp: 8, tall: 1.1 },
    tyres: { half: [0.7, 0.7], mass: 90, drag: 2.2, hp: 60, tall: 0.9 },
    bomb: { half: [0.95, 0.95], mass: 1100, drag: 3.2, hp: 26, tall: 1.4 },
    cone: { half: [0.3, 0.3], mass: 9, drag: 2, hp: 4, tall: 0.7 },
};
export function loose(kind, x, y, r, angle) {
    if (kind === 'wreck') { // a burnt-out car: heavy, but it can be shoved into someone
        const body = new Body({ mass: 800, inertia: (800 * (4.6 ** 2 + 2.1 ** 2)) / 12 });
        body.pos = v2(x, y); body.angle = angle ?? r() * 6.28;
        return { kind, body, halfL: 2.3, halfW: 1.05, radius: Math.hypot(2.3, 1.05), drag: 1.7, hp: 1e9, tall: 1.2, look: Math.floor(r() * 100) };
    }
    const d = LOOSE[kind], half = d.half[0] + r() * (d.half[1] - d.half[0]);
    const body = new Body({ mass: d.mass, inertia: (d.mass * 8 * half * half) / 12 });
    body.pos = v2(x, y);
    body.angle = r() * 6.28;
    return { kind, body, halfL: half, halfW: half, radius: Math.SQRT2 * half, drag: d.drag, hp: d.hp, tall: d.tall };
}

// The hull of a ship in its own frame: square stern, blunt bow.
export const hull = (l, w) => [[-l / 2, -w * 0.42], [-l / 2, w * 0.42], [-l / 2 + 8, w / 2], [l / 2 - 26, w / 2], [l / 2 - 8, w * 0.36], [l / 2, w * 0.2], [l / 2, -w * 0.2], [l / 2 - 8, -w * 0.36], [l / 2 - 26, -w / 2], [-l / 2 + 8, -w / 2]];

// With { mapOnly } just the paths, for the little map in the menu.
export function buildTrack(def, { mapOnly = false } = {}) {
    const r = rng(def.seed);
    const M = def.main, N = M.length, m = (i) => M[(i + N) % N];

    // ---------- paths ----------
    const raw = [], ctrlS = [];
    const grid2 = def.square ? streets(M, def.square, true) : null; // a town
    if (grid2) raw.push(...grid2.line);
    else for (let i = 0; i < N; i++) for (let k = 0; k < 16; k++) raw.push(catmull(m(i - 1), m(i), m(i + 1), m(i + 2), k / 16));
    const main = new Path(raw, { closed: true, width: def.width, name: 'main' });
    let acc = 0;
    raw.forEach((p, i) => {
        if (i) acc += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
        if (grid2 ? grid2.at.includes(i) : i % 16 === 0) ctrlS.push(acc);
    });
    const L = main.length;
    const branches = def.branches.map((b) => {
        // leave and rejoin along the main road's direction
        const A = main.at(ctrlS[b.a]), B = main.at(ctrlS[b.b]);
        const c = [[A.x - A.tx * 45, A.y - A.ty * 45], [A.x, A.y], ...b.pts, [B.x, B.y], [B.x + B.tx * 45, B.y + B.ty * 45]];
        const pts = b.square ? streets([[A.x, A.y], ...b.pts, [B.x, B.y]], b.square, false).line.slice(0, -1) : [];
        if (!b.square) for (let i = 1; i < c.length - 2; i++) for (let k = 0; k < 16; k++) pts.push(catmull(c[i - 1], c[i], c[i + 1], c[i + 2], k / 16));
        pts.push([B.x, B.y]);
        const p = new Path(pts, { width: b.width, kind: b.kind, name: b.name });
        p.aS = ctrlS[b.a]; p.bS = ctrlS[b.b]; p.planks = b.planks ?? 0;
        return p;
    });
    const paths = [main, ...branches];
    if (mapOnly) return { def, main, branches, paths };
    // race distance (0..L) of every sample; a branch is stretched over the main road it replaces
    for (const p of paths) for (const q of p.pts) q.m = p === main ? q.s : p.aS + (q.s / p.length) * (p.bS - p.aS);
    const pathOf = (k) => (k === 'main' ? main : branches[k]);

    // ---------- bounds and surface map (1 m cells) ----------
    const all = paths.flatMap((p) => p.pts), PAD = 55;
    const bounds = {
        x0: Math.min(...all.map((p) => p.x)) - PAD, x1: Math.max(...all.map((p) => p.x)) + PAD,
        y0: Math.min(...all.map((p) => p.y)) - PAD, y1: Math.max(...all.map((p) => p.y)) + PAD,
    };
    const gw = Math.ceil(bounds.x1 - bounds.x0), gh = Math.ceil(bounds.y1 - bounds.y0), map = new Uint8Array(gw * gh);
    const paint = (x, y, rad, v) => {
        const cx = x - bounds.x0, cy = y - bounds.y0;
        for (let j = Math.max(0, Math.floor(cy - rad)); j <= Math.min(gh - 1, cy + rad); j++)
            for (let i = Math.max(0, Math.floor(cx - rad)); i <= Math.min(gw - 1, cx + rad); i++)
                if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= rad * rad) map[j * gw + i] = v;
    };
    const lakes = def.lakes ?? [];
    for (const l of lakes) for (let y = -l.ry; y <= l.ry; y += 0.7) for (let x = -l.rx; x <= l.rx; x += 0.7) if ((x / l.rx) ** 2 + (y / l.ry) ** 2 < 1) map[Math.floor(l.y + y - bounds.y0) * gw + Math.floor(l.x + x - bounds.x0)] = ICE;
    const road = THEMES[def.theme].snow ? SNOW : ASPHALT, kinds = { dirt: DIRT, ice: SNOW };
    for (const p of branches) for (const q of p.pts) if (!lakes.some((l) => ((q.x - l.x) / l.rx) ** 2 + ((q.y - l.y) / l.ry) ** 2 < 1)) paint(q.x, q.y, p.width / 2, kinds[p.kind] ?? ASPHALT);
    // where it jumps to matters when a circuit is run backwards
    const gang = (p, q) => (def.backwards ? p.length - q.s : q.s) < p.planks * p.length;
    const water = def.water.map((w) => {
        const pts = [], P = (i) => w.pts[Math.max(0, Math.min(w.pts.length - 1, i))];
        for (let i = 0; i < w.pts.length - 1; i++) for (let k = 0; k < 40; k++) pts.push(catmull(P(i - 1), P(i), P(i + 1), P(i + 2), k / 40));
        pts.push(w.pts[w.pts.length - 1]);
        for (const [x, y] of pts) paint(x, y, w.width / 2, WATER);
        return { pts, width: w.width };
    });
    // ships: solid ground in the water, with a gangway up to them
    const ships = (def.ships ?? []).map((d) => {
        const c = Math.cos(d.a), s = Math.sin(d.a), at = (u, v) => ({ x: d.x + u * c - v * s, y: d.y + u * s + v * c }), shape = hull(d.len, d.w);
        const half = (u) => { for (let i = 1; i < 5; i++) if (u <= shape[i + 1][0]) return shape[i][1] + (shape[i + 1][1] - shape[i][1]) * (u - shape[i][0]) / (shape[i + 1][0] - shape[i][0]); return 0; };
        for (let u = -d.len / 2; u <= d.len / 2; u += 0.5) for (let v = -half(u); v <= half(u); v += 0.5) { const q = at(u, v); map[Math.floor(q.y - bounds.y0) * gw + Math.floor(q.x - bounds.x0)] = ASPHALT; }
        return { ...d, at, outline: shape.map(([u, v]) => at(u, v)) };
    });
    for (const p of branches) if (p.planks) for (const q of p.pts) if (gang(p, q)) paint(q.x, q.y, p.width / 2, ASPHALT);
    // the main road goes over the water on a bridge
    const bridges = [];
    for (const q of main.pts) {
        const i = Math.floor(q.x - bounds.x0), j = Math.floor(q.y - bounds.y0);
        if (map[j * gw + i] === WATER) bridges.push(q.s);
    }
    for (const q of main.pts) paint(q.x, q.y, main.width / 2, road);
    // ice patches: a string of discs, fat in the middle
    const ice = (def.ice ?? []).map((d) => {
        const p = pathOf(d.path), n = Math.ceil(d.len / 1.5);
        return Array.from({ length: n + 1 }, (_, i) => {
            const t = i / n, q = p.at(d.at * p.length + (t - 0.5) * d.len, (d.lat ?? 0) + Math.sin(t * 5 + d.len) * 1.2), rad = (d.w / 2) * (0.35 + 0.65 * Math.sin(Math.PI * t) ** 0.6);
            paint(q.x, q.y, rad, ICE);
            return { x: q.x, y: q.y, r: rad };
        });
    });
    const craters = (def.craters ?? []).map((d) => { const p = pathOf(d.path), q = p.at(d.at * p.length, d.lat ?? 0); paint(q.x, q.y, d.r * 0.8, OFF); return { x: q.x, y: q.y, r: d.r }; });
    const surface = (x, y) => {
        const i = Math.floor(x - bounds.x0), j = Math.floor(y - bounds.y0);
        return i < 0 || j < 0 || i >= gw || j >= gh ? OFF : map[j * gw + i];
    };

    // the grip the drivers reckon with
    for (const p of paths) for (const q of p.pts) q.g = Math.min(...[-0.25, 0, 0.25].map((k) => GRIP[surface(q.x - q.ty * k * p.width, q.y + q.tx * k * p.width)] || 1));

    // ---------- ramps ----------
    // Backwards, the ramp stands behind what it should jump (water, or a row of
    // things): move it as far before that as it was after.
    const START = 60; // m before the line where the grid stands
    const turned = (d) => {
        const p = pathOf(d.path), s = d.at * p.length, near = s - d.len / 2, wet = (x) => { const q = p.at(x, d.lat ?? 0); return surface(q.x, q.y) === WATER; };
        let from = null, to = null;
        for (let x = near; x > near - 50 && x > 0; x -= 0.5) { if (wet(x)) { to ??= x; from = x; } else if (to !== null) break; }
        if (to === null) {
            const row = def.clutter.find((c) => c.path === d.path && Math.abs((c.lat ?? 0) - (d.lat ?? 0)) < 3 && c.at * p.length < near && c.at * p.length > near - 24);
            if (row) { from = row.at * p.length - 1; to = from + 3.5; }
        }
        let at = to === null ? s : from - (near - to) - d.len / 2;
        if (p === main && at > L - START - 6) at = L - START - 6;
        return at / p.length;
    };
    const ramps = def.ramps.map((d) => {
        const p = pathOf(d.path), q = p.at((def.backwards ? turned(d) : d.at) * p.length, d.lat ?? 0);
        return { x: q.x, y: q.y, dx: q.tx, dy: q.ty, len: d.len, w: d.w, h: d.h, angle: Math.atan2(q.ty, q.tx), radius: Math.hypot(d.len, d.w) / 2 };
    });
    // Height of the ground at a point: only ramps stick up.
    const ground = (x, y) => {
        for (const p of ramps) {
            const rx = x - p.x, ry = y - p.y, u = rx * p.dx + ry * p.dy, v = -rx * p.dy + ry * p.dx;
            if (Math.abs(u) <= p.len / 2 && Math.abs(v) <= p.w / 2) return p.h * (u / p.len + 0.5);
        }
        // a crater's rim is a bump that throws a fast car over the hole
        for (const c of craters) { const d = Math.abs(Math.hypot(x - c.x, y - c.y) - c.r); if (d < 2) return 0.2 * (1 - d / 2); }
        return 0;
    };

    // ---------- scenery ----------
    const statics = [], trees = [], lamps = [], barriers = [];
    const roadGap = (x, y) => { // distance from the nearest road edge or water
        let d = Infinity;
        for (const p of paths) for (let i = 0; i < p.pts.length; i += 2) { const dx = p.pts[i].x - x, dy = p.pts[i].y - y, q = dx * dx + dy * dy, w = p.width / 2; if (q < (d + w) ** 2) d = Math.sqrt(q) - w; }
        for (const l of lakes) d = Math.min(d, (Math.hypot((x - l.x) / l.rx, (y - l.y) / l.ry) - 1) * Math.min(l.rx, l.ry));
        for (const w of water) for (let i = 0; i < w.pts.length; i += 3) d = Math.min(d, Math.hypot(w.pts[i][0] - x, w.pts[i][1] - y) - w.width / 2);
        return d;
    };
    const free = (x, y, rad, gap, road = roadGap(x, y)) => road > rad + gap && !statics.some((s) => { const dx = s.body.pos.x - x, dy = s.body.pos.y - y, R = s.radius + rad + 0.5; return dx * dx + dy * dy < R * R; });
    const docks = def.theme === 'docks', theme = THEMES[def.theme];
    const CONTAINERS = ['#8c3b2e', '#2f5d7c', '#4d6b3c', '#a9772b', '#6b6f75', '#7a3f5c'];
    const BRICK = ['#4a4643', '#57504a', '#3f464d', '#5a4a40'];
    const ROCK = ['#8f4f33', '#9c5a3a', '#7e432b', '#a86643'];
    const pick = (a) => a[Math.floor(r() * a.length)];

    // Barriers on the outside of bends: concrete blocks a car can jump but not push.
    const blocks = (x, y) => paths.some((p) => p.pts.some((q) => Math.hypot(q.x - x, q.y - y) - p.width / 2 < (p === main ? 1.6 : 3.5)));
    for (let s = 0; s < L; s += def.square ? 2.4 : 4) {
        const q = main.at(s);
        if (Math.abs(q.k) < 1 / 75) continue;
        const side = q.k > 0 ? -1 : 1, b = main.at(s, side * (main.width / 2 + 2.6));
        if (blocks(b.x, b.y) || surface(b.x, b.y) === WATER) continue;
        const e = solid('barrier', b.x, b.y, 2.1, 0.45, { tall: 0.9, stripe: Math.round(s / 4) % 2 }, Math.atan2(b.ty, b.tx));
        statics.push(e); barriers.push(e);
    }
    // Bridge railings
    for (const s of bridges) for (const side of [-1, 1]) {
        const b = main.at(s, side * (main.width / 2 - 0.1));
        statics.push(solid('rail', b.x, b.y, main.step / 2 + 0.1, 0.25, { tall: 0.8 }, Math.atan2(b.ty, b.tx)));
    }
    // Big things lining the road, then a scatter further out.
    // In a town the houses stand in rows, square to the street: exact boxes.
    const boxes = [], houseAt = (x, y, a, o) => {
        const flip = Math.abs(Math.sin(a)) > 0.7, w = flip ? o.hw : o.hl, h = flip ? o.hl : o.hw;
        if (boxes.some((b) => Math.abs(b.x - x) < b.w + w + 0.6 && Math.abs(b.y - y) < b.h + h + 0.6)) return;
        for (let u = -w; u <= w + 0.1; u += w / 3) for (let v = -h; v <= h + 0.1; v += h / 3) if (roadGap(x + u, y + v) < 3.4) return;
        boxes.push({ x, y, w, h });
        statics.push(solid(o.kind, x, y, o.hl, o.hw, o.extra, a));
    };
    const place = (x, y, a) => {
        if (theme.row) { houseAt(x, y, Math.round(a / (Math.PI / 2)) * (Math.PI / 2), theme.scatter(r)); return; }
        if (theme.scatter) {
            const o = theme.scatter(r), rad = Math.hypot(o.hl, o.hw);
            if (!free(x, y, o.hl > o.hw * 1.8 ? o.hl * 0.75 : rad * 0.97, 2.2)) return;
            if (o.round) o.extra.outline = Array.from({ length: 18 }, (_, i) => [Math.cos(i * 0.349) * o.hl * 1.06, Math.sin(i * 0.349) * o.hl * 1.06]);
            statics.push(solid(o.kind, x, y, o.hl, o.hw, o.extra, a + (o.turn ?? 0)));
            return;
        }
        if (docks) {
            const big = r() < 0.3;
            const hl = big ? 7 + r() * 6 : 6.1, hw = big ? 5 + r() * 4 : 2.45, rad = Math.hypot(hl, hw);
            if (!free(x, y, big ? rad : hl * 0.75, 2.2)) return;
            const stack = 1 + Math.floor(r() * 3);
            statics.push(solid(big ? 'house' : 'container', x, y, hl, hw, { tall: big ? 7 + r() * 9 : 2.6 * stack, color: big ? pick(BRICK) : pick(CONTAINERS), lit: big && r() < 0.6 }, a));
        } else {
            const hl = 3 + r() * 7, hw = 3 + r() * 5, rad = Math.hypot(hl, hw);
            if (!free(x, y, rad * 0.85, 2.2)) return;
            // an irregular outline inside the collision box
            const outline = [];
            for (let k = 0; k < 9; k++) { const t = (k / 9) * 6.283, f = 0.86 + r() * 0.2; outline.push([Math.cos(t) * hl * f * 1.12, Math.sin(t) * hw * f * 1.12]); }
            statics.push(solid('rock', x, y, hl * 0.93, hw * 0.93, { tall: 4 + r() * 10, color: pick(ROCK), outline }, a + (r() - 0.5) * 0.6));
        }
    };
    for (const p of paths) for (let s = 0; s < p.length; s += theme.every ?? (docks ? 9 : 8)) for (const side of [-1, 1]) {
        if (theme.row) {
            const o = theme.scatter(r), q = p.at(s + r() * 3, side * (p.width / 2 + theme.row + o.hw));
            if (Math.abs(q.k) < 0.004) houseAt(q.x, q.y, Math.atan2(q.ty, q.tx), o);
            continue;
        }
        if (r() < 0.25) continue;
        const q = p.at(s, side * (p.width / 2 + 5 + r() * 9));
        place(q.x, q.y, Math.atan2(q.ty, q.tx));
    }
    for (let i = 0; i < (theme.dense ?? 700); i++) {
        const x = bounds.x0 + r() * (bounds.x1 - bounds.x0), y = bounds.y0 + r() * (bounds.y1 - bounds.y0);
        const road = roadGap(x, y);
        if (road > 14 && !(theme.dense && i % 16)) place(x, y, docks || theme.square ? Math.round(r()) * Math.PI / 2 : r() * 3);
        else if (theme.plants) {
            if (r() > theme.plants[0] || !free(x, y, 1.4, 1.8, road)) continue;
            const sort = pick(theme.plants[1]), t = solid('tree', x, y, 0.45, 0.45, { tall: 4.5, bare: sort === 'bare', sort, rot: r() * 6.28 });
            statics.push(t); trees.push(t);
        } else if (r() < (docks ? 0.12 : 0.35) && free(x, y, 1.6, 2)) {
            const t = solid('tree', x, y, 0.45, 0.45, { tall: 4.5, bare: !docks || r() < 0.5, rot: r() * 6.28 });
            statics.push(t); trees.push(t);
        }
    }
    // What stands on the ships, and a railing round them where no road crosses it
    for (const d of ships) {
        for (const [kind, u, v, hl, hw, tall, color] of d.props) {
            const q = d.at(u, v), extra = { tall, color, lit: kind === 'house' };
            if (kind === 'tank') extra.outline = Array.from({ length: 14 }, (_, i) => [Math.cos(i * 0.449) * hl, Math.sin(i * 0.449) * hl]);
            statics.push(solid(kind, q.x, q.y, kind === 'tank' ? hl * 0.9 : hl, kind === 'tank' ? hw * 0.9 : hw, extra, d.a));
        }
        d.outline.forEach((a, i) => {
            const b = d.outline[(i + 1) % d.outline.length], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(l / 3));
            for (let k = 0; k < n; k++) {
                const x = a.x + ((b.x - a.x) * (k + 0.5)) / n, y = a.y + ((b.y - a.y) * (k + 0.5)) / n;
                if (branches.some((p) => p.pts.some((q) => Math.hypot(q.x - x, q.y - y) < p.width / 2 + 1.4))) continue;
                statics.push(solid('rail', x, y, l / n / 2, 0.2, { tall: 0.8 }, Math.atan2(b.y - a.y, b.x - a.x)));
            }
        });
    }
    // Edge walls
    const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2, hx = (bounds.x1 - bounds.x0) / 2, hy = (bounds.y1 - bounds.y0) / 2;
    for (const [x, y, a, b] of [[cx, bounds.y0, hx, 1], [cx, bounds.y1, hx, 1], [bounds.x0, cy, 1, hy], [bounds.x1, cy, 1, hy]]) statics.push(solid('edge', x, y, a, b, { tall: 3 }));

    // Street lamps along the roads, alternating sides (light only: nothing to hit).
    for (const p of paths) for (let s = 14, i = 0; s < p.length - 8; s += p === main ? 38 : 30, i++) {
        const q = p.at(s, (i % 2 ? 1 : -1) * (p.width / 2 + 1.4));
        if (surface(q.x, q.y) === OFF) lamps.push({ x: q.x, y: q.y, color: theme.lamps[0][i % 3 ? 0 : 1], r: theme.lamps[1], flicker: r() < 0.12, seed: r() * 100 });
    }

    // Gas flares burn day and night, and a warhead glows.
    for (const e of statics) if (e.kind === 'warhead') lamps.push({ x: e.body.pos.x, y: e.body.pos.y, color: '#9dff5a', r: 13, glow: true, seed: e.body.pos.x });
    for (const w of theme.snow ? water : []) lamps.push({ x: w.pts[0][0], y: w.pts[0][1], color: '#9dff5a', r: 26, glow: true, seed: 3 });
    for (const e of statics) if (e.kind === 'flare') lamps.push({ x: e.body.pos.x, y: e.body.pos.y, color: '#ff8a35', r: 30, fire: true, flicker: false, seed: e.body.pos.x });

    // Things over the road: the start gate and sign bridges on straight bits.
    // Nothing to hit, but they rush past nicely.
    const gates = [{ s: 3, start: true }];
    for (const f of [0.17, 0.34, 0.5, 0.67, 0.84]) {
        let best = null;
        for (let s = f * L - 45; s < f * L + 45; s += 3) { const k = Math.abs(main.at(s).k) + Math.abs(main.at(s + 6).k); if (!best || k < best.k) best = { s, k }; }
        gates.push({ s: best.s });
    }
    for (const g of gates) { const q = main.at(g.s); Object.assign(g, { x: q.x, y: q.y, tx: q.tx, ty: q.ty, half: main.width / 2 + 1.8 }); }

    // ---------- loose clutter and items ----------
    const clutter = [];
    for (const c of def.clutter) {
        const p = pathOf(c.path);
        if (def.backwards && p === main && c.at * L > L - START) continue; // the grid stands there now
        if (def.backwards && ramps.some((o) => { const q = p.at(c.at * p.length, c.lat ?? 0), u = (q.x - o.x) * o.dx + (q.y - o.y) * o.dy; return u > -16 && u < o.len / 2 + 2 && Math.abs(-(q.x - o.x) * o.dy + (q.y - o.y) * o.dx) < o.w / 2 + 2; })) continue; // on the run-up
        for (let i = 0; i < c.n; i++) {
            const q = p.at(c.at * p.length + (i % 2) * 1.7 + r(), (c.lat ?? 0) + (i - (c.n - 1) / 2) * (c.kind === 'cone' ? 1.3 : 1.7));
            clutter.push(loose(c.kind, q.x, q.y, r));
        }
    }
    // Hunts: wrecks across the road. { at, lat, kind: 'wreck' (loose) | 'pile' (solid) }
    const hazards = [];
    for (const h of def.hazards ?? []) {
        const q = main.at(h.at * L, h.lat), a = Math.atan2(q.ty, q.tx) + (h.turn ?? 1.2);
        if (h.kind === 'wreck') { clutter.push(loose('wreck', q.x, q.y, r, a)); continue; }
        const n = h.n ?? 2;
        statics.push(solid('heap', q.x, q.y, 2.3, 1.1, { tall: 1.25 * n, color: '#5b4636', cars: Array.from({ length: n }, (_, k) => ({ u: 0, v: 0, h: 0.2 + k * 1.25, rot: k * 0.12, i: Math.floor(r() * 1000) })) }, a));
        hazards.push({ x: q.x, y: q.y, r: 2.6 });
    }
    const items = [];
    for (const c of def.items) {
        const p = pathOf(c.path);
        for (let i = 0; i < c.n; i++) {
            const q = p.at(c.at * p.length, (i - (c.n - 1) / 2) * Math.min(4.6, (p.width - 3) / Math.max(1, c.n - 1)));
            items.push({ x: q.x, y: q.y });
        }
    }
    // old craters beside the road, only to look at
    const pits = [];
    for (let i = 0; i < (theme.pits ?? 0); i++) { const x = bounds.x0 + r() * (bounds.x1 - bounds.x0), y = bounds.y0 + r() * (bounds.y1 - bounds.y0), R = 2 + r() * 4.5; if (roadGap(x, y) > R * 0.6 + 1) pits.push({ x, y, r: R }); }
    const grid = [];
    for (let i = 0; i < 6; i++) {
        const back = def.hunt ? 0 : 10 + i * 7, q = main.at(-back, i % 2 ? -3.4 : 3.4);
        grid.push({ x: q.x, y: q.y, angle: Math.atan2(q.ty, q.tx), dist: -back });
    }
    return { def, main, branches, paths, length: L, bounds, surface, ground, ramps, water, bridges, statics, trees, lamps, clutter, items, grid, docks, ships, gates, hazards, ice, lakes, craters, pits };
}

// Closest point of the race to (x, y), looking only near race distance `hint`
// (so crossing over to another part of the loop doesn't count as progress).
export function locate(track, x, y, hint, window = 70) {
    const L = track.length;
    let best = null, bd = Infinity;
    for (const p of track.paths) for (const q of p.pts) {
        let dm = q.m - hint;
        dm -= Math.round(dm / L) * L;
        if (Math.abs(dm) > window) continue;
        const d = (q.x - x) ** 2 + (q.y - y) ** 2;
        if (d < bd) { bd = d; best = { path: p, q, dm }; }
    }
    if (best) best.d = Math.sqrt(bd);
    return best;
}
