import { v2, add, sub, mul, dot, cross, fromAngle, perp } from './vec.js';

// Every physical thing in the world is an oriented box:
// { body, halfL, halfW, radius, static? }. Static things have infinite mass.

export function corners(e) {
    if (e._corners) return e._corners;
    const { halfL: x, halfW: y, body } = e;
    const pts = [v2(x, y), v2(-x, y), v2(-x, -y), v2(x, -y)].map((p) => body.localToWorld(p));
    if (e.static) e._corners = pts; // static things never move
    return pts;
}

// Nothing to resolve between two things that are both standing still.
const resting = (b) =>
    b.mass === Infinity || (b.vel.x * b.vel.x + b.vel.y * b.vel.y < 1e-4 && Math.abs(b.angVel) < 1e-3);

function project(pts, axis) {
    let min = Infinity, max = -Infinity;
    for (const p of pts) {
        const d = dot(p, axis);
        if (d < min) min = d;
        if (d > max) max = d;
    }
    return [min, max];
}

// Separating-axis test between two boxes. Returns { n, depth, point } with
// n pointing from A to B, or null if they don't overlap.
export function contact(A, B) {
    const ca = corners(A), cb = corners(B);
    let best = null;
    for (const [ref, cRef, cInc] of [[A, ca, cb], [B, cb, ca]]) {
        const f = fromAngle(ref.body.angle);
        for (const axis of [f, perp(f)]) {
            const [a0, a1] = project(ca, axis);
            const [b0, b1] = project(cb, axis);
            const depth = Math.min(a1, b1) - Math.max(a0, b0);
            if (depth <= 0) return null;
            if (!best || depth < best.depth) best = { depth, axis, ref, cRef, cInc };
        }
    }
    let n = best.axis;
    if (dot(sub(B.body.pos, A.body.pos), n) < 0) n = mul(n, -1);

    // Contact point: incident-box corners that are inside the reference box
    // along n, averaged (gives the edge midpoint for flat contacts).
    const into = best.ref === A ? n : mul(n, -1); // from reference toward incident
    const [, refMax] = project(best.cRef, into);
    let hits = best.cInc.filter((p) => dot(p, into) <= refMax + 1e-6);
    if (!hits.length) hits = best.cInc;
    const point = mul(hits.reduce(add, v2()), 1 / hits.length);
    return { n, depth: best.depth, point };
}

const SLOP = 0.01;
const CORRECTION = 0.8;
const RESTITUTION = 0.3;
const FRICTION = 0.35;

export function resolve(A, B, { n, depth, point }) {
    const a = A.body, b = B.body;
    const ima = 1 / a.mass, imb = 1 / b.mass;
    const iia = 1 / a.inertia, iib = 1 / b.inertia;
    if (ima + imb === 0) return;

    // Push apart, split by inverse mass.
    const c = (Math.max(depth - SLOP, 0) * CORRECTION) / (ima + imb);
    a.pos = sub(a.pos, mul(n, c * ima));
    b.pos = add(b.pos, mul(n, c * imb));

    const ra = sub(point, a.pos), rb = sub(point, b.pos);
    const relVel = () => sub(b.pointVelocity(point), a.pointVelocity(point));
    const vn = dot(relVel(), n);
    if (vn >= 0) return;

    const rna = cross(ra, n), rnb = cross(rb, n);
    const kn = ima + imb + rna * rna * iia + rnb * rnb * iib;
    const e = vn < -1 ? RESTITUTION : 0;
    const jn = (-(1 + e) * vn) / kn;
    a.applyImpulse(mul(n, -jn), point);
    b.applyImpulse(mul(n, jn), point);

    // Coulomb friction along the contact tangent.
    const t = perp(n);
    const vt = dot(relVel(), t);
    const rta = cross(ra, t), rtb = cross(rb, t);
    const kt = ima + imb + rta * rta * iia + rtb * rtb * iib;
    const jt = Math.max(-FRICTION * jn, Math.min(FRICTION * jn, -vt / kt));
    a.applyImpulse(mul(t, -jt), point);
    b.applyImpulse(mul(t, jt), point);
}

// Broadphase: only things that are moving need checking. Each moving
// thing is tested against its neighbours in a grid (statics are put in a
// grid once and kept). Then a few resolution passes over the candidate pairs.
const CELL = 8;
const staticGrids = new WeakMap();
function gridOf(items) {
    const g = new Map();
    for (const e of items) {
        const r = e.radius;
        const x0 = Math.floor((e.body.pos.x - r) / CELL), x1 = Math.floor((e.body.pos.x + r) / CELL);
        const y0 = Math.floor((e.body.pos.y - r) / CELL), y1 = Math.floor((e.body.pos.y + r) / CELL);
        for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++) {
                const k = x * 65536 + y;
                let list = g.get(k);
                if (!list) g.set(k, (list = []));
                list.push(e);
            }
    }
    return g;
}
export function collideAll(dynamics, statics, iterations = 2) {
    let sg = staticGrids.get(statics);
    if (!sg || sg.n !== statics.length) { sg = { g: gridOf(statics), n: statics.length }; staticGrids.set(statics, sg); }
    const dg = gridOf(dynamics);
    const pairs = [], seen = new Set();
    for (const A of dynamics) {
        A._cid ??= ++cid;
        if (resting(A.body)) continue;
        const r = A.radius;
        const x0 = Math.floor((A.body.pos.x - r) / CELL), x1 = Math.floor((A.body.pos.x + r) / CELL);
        const y0 = Math.floor((A.body.pos.y - r) / CELL), y1 = Math.floor((A.body.pos.y + r) / CELL);
        for (let x = x0; x <= x1; x++)
            for (let y = y0; y <= y1; y++) {
                const k = x * 65536 + y;
                for (const grid of [dg, sg.g])
                    for (const B of grid.get(k) ?? []) {
                        if (B === A) continue;
                        const key = A._cid < (B._cid ??= ++cid) ? `${A._cid}:${B._cid}` : `${B._cid}:${A._cid}`;
                        if (seen.has(key)) continue;
                        seen.add(key);
                        const dx = A.body.pos.x - B.body.pos.x, dy = A.body.pos.y - B.body.pos.y, rr = A.radius + B.radius;
                        if (dx * dx + dy * dy <= rr * rr) pairs.push([A, B]);
                    }
            }
    }
    for (let it = 0; it < iterations; it++)
        for (const [A, B] of pairs) {
            const c = contact(A, B);
            if (c) resolve(A, B, c);
        }
}
let cid = 0;
