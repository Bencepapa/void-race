// The track on the table in the menu: a slab of ground with the circuit raised on
// it, drawn in perspective on a plain 2D canvas. It sways by itself and can be
// turned with a finger. No race logic in here.
import { THEMES } from './themes.js';
import { hull } from './track.js';

const PITCH = 0.84, FAR = 3.6;    // how steeply we look down (rad), eye distance (slab half widths)
const mix = (hex, to, k) => { const f = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(f(hex, i) + (f(to, i) - f(hex, i)) * k)).join(',')})`; };

export class Board {
    constructor(canvas) {
        Object.assign(this, { canvas, ctx: canvas.getContext('2d'), t: 0, yaw: 0, spin: 0, rise: 1, T: null });
        let from = null;
        canvas.addEventListener('pointerdown', (e) => { from = e.clientX; canvas.setPointerCapture(e.pointerId); });
        canvas.addEventListener('pointermove', (e) => { if (from === null) return; this.yaw += (e.clientX - from) * 0.009; from = e.clientX; this.dirty = true; this.onturn?.(); });
        for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { from = null; });
    }
    // T: a built track; name: what is cut into the front of the slab
    set(T, name) {
        if (this.T === T && this.name === name) return;
        this.name = name; this.dirty = true;
        if (this.T === T) return;
        this.T = T; this.yaw = 0; this.rise = 0;
        const xs = T.paths.flatMap((p) => p.pts.map((q) => q.x)), ys = T.paths.flatMap((p) => p.pts.map((q) => q.y));
        this.fine = T.def.square ? 2.5 : 7;
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(0.88 / ((x1 - x0) / 2), 0.62 / ((y1 - y0) / 2)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const P = (x, y) => [(x - cx) * k, (y - cy) * k];
        this.hx = Math.max(0.72, ((x1 - x0) / 2) * k + 0.12); this.hy = ((y1 - y0) / 2) * k + 0.12;
        const edge = (p, side) => { const out = []; for (let s = 0; s <= p.length; s += this.fine) { const q = p.at(s, side * (p.width / 2 + 1)); out.push(P(q.x, q.y)); } return out; };
        this.roads = T.paths.map((p) => ({ l: edge(p, 1), r: edge(p, -1), l2: this.shrink(p, 1, P), r2: this.shrink(p, -1, P), main: p === T.main, closed: p.closed, kind: p.kind }));
        const inside = ([x, y]) => Math.abs(x) < this.hx && Math.abs(y) < this.hy, cut = ([x, y]) => [Math.max(-this.hx, Math.min(this.hx, x)), Math.max(-this.hy, Math.min(this.hy, y))];
        this.water = T.water.map((w) => { const c = w.pts.map(([x, y]) => P(x, y)), h = (w.width / 2) * k, a = [], b = []; c.forEach((q, i) => { const u = c[Math.max(0, i - 1)], v = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = (-(v[1] - u[1]) / l) * h, ny = ((v[0] - u[0]) / l) * h; a.push(cut([q[0] + nx, q[1] + ny])); b.push(cut([q[0] - nx, q[1] - ny])); }); return c.length > 3 && w.pts.length > 2 && Math.hypot(w.pts[0][0] - w.pts.at(-1)[0], w.pts[0][1] - w.pts.at(-1)[1]) > w.width * 0.4 ? [...a, ...b.reverse()] : Array.from({ length: 14 }, (_, i) => [c[0][0] + Math.cos(i * 0.449) * h, c[0][1] + Math.sin(i * 0.449) * h]); });
        this.lakes = T.lakes.map((l) => Array.from({ length: 24 }, (_, i) => cut(P(l.x + Math.cos(i * 0.262) * l.rx, l.y + Math.sin(i * 0.262) * l.ry))));
        this.ice = T.ice.flatMap((row) => { const a = row.map((q) => P(q.x, q.y)); return [{ a, w: row[row.length >> 1].r * k * 1.7 }]; });
        this.ships = T.ships.map((d) => hull(d.len, d.w).map(([u, v]) => { const q = d.at(u, v); return P(q.x, q.y); }));
        this.ramps = T.ramps.map((r) => { const q = (u, v) => P(r.x + u * r.dx - v * r.dy, r.y + u * r.dy + v * r.dx), l = r.len * 0.8, w = r.w * 0.62; return [q(-l, w), q(-l, -w), q(l, -w), q(l, w)]; });
        // the biggest things that stand about, and some of the trees
        const solid = T.statics.filter((e) => e.tall > 1 && !['edge', 'tree', 'barrier', 'rail'].includes(e.kind)).sort((a, b) => b.radius * b.tall - a.radius * a.tall).slice(0, 110);
        this.things = solid.map((e) => { const c = Math.cos(e.body.angle), s = Math.sin(e.body.angle), { x, y } = e.body.pos; return { at: P(x, y), c: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => P(x + u * e.halfL * c - v * e.halfW * s, y + u * e.halfL * s + v * e.halfW * c)), h: Math.min(12, e.tall) * k * 1.5, color: e.color ?? '#6b5a4a' }; }).filter((o) => o.c.every(inside));
        const n = Math.ceil(T.trees.length / 260);
        this.trees = T.trees.filter((_, i) => i % n === 0).map((e) => ({ at: P(e.body.pos.x, e.body.pos.y), bare: e.bare })).filter((o) => inside(o.at));
        const q = T.main.at(0), W = T.main.width / 2; // the line, and an arrow the way they go
        const loc = (u, v) => P(q.x + u * q.tx - v * q.ty, q.y + u * q.ty + v * q.tx);
        this.line = Array.from({ length: 24 }, (_, i) => { const r = i % 3, c = Math.floor(i / 3), u = r * 5 - 7, v = -W + (c * W) / 4; return { dark: (r + c) % 2, p: [loc(u, v), loc(u + 5, v), loc(u + 5, v + W / 4), loc(u, v + W / 4)] }; });
        this.arrow = [loc(32, 0), loc(14, W * 0.62), loc(19, 0), loc(14, -W * 0.62)];
        this.theme = THEMES[T.def.theme]; this.green = T.def.theme === 'jungle';
    }
    shrink(p, side, P) { const out = []; for (let s = 0; s <= p.length; s += this.fine) { const q = p.at(s, side * (p.width / 2 - 2.2)); out.push(P(q.x, q.y)); } return out; }

    draw(dt, moving = true) {
        const { canvas, ctx } = this, W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
        if (!W || !H || !this.T) return;
        if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); this.dirty = true; }
        if (!moving) this.rise = 1; else if (!this.dirty && (this.t += dt) < 1 / 32) return; // it sways slowly: 30 pictures a second will do
        const step = Math.max(dt, this.t); this.t = 0; this.dirty = false;
        if (moving) { this.spin += step * 0.5; this.rise = Math.min(1, this.rise + step * 1.7); }
        const up = 1 - (1 - this.rise) ** 3, a = this.yaw + Math.sin(this.spin) * 0.16 + (1 - up) * 0.7, c = Math.cos(a), s = Math.sin(a), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
        const { hx, hy, theme } = this, D = 0.22, corner = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
        // as big as fits: how far do the corners reach at scale 1?
        let u0 = 9, u1 = -9, v0 = 9, v1 = -9;
        for (const [x, y] of corner) for (const z of [0.06, -D * 1.1]) { const Y = x * s + y * c, d = FAR + Y * cp - z * sp, u = (x * c - y * s) / d, v = (Y * sp + z * cp) / d; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
        const scale = Math.min((W * 0.95) / (u1 - u0), (H * 0.92) / (v1 - v0)) * (0.8 + 0.2 * up), ox = W / 2 - ((u0 + u1) / 2) * scale, oy = H / 2 + ((v0 + v1) / 2) * scale;
        // slab units, z up -> screen
        const S = (x, y, z = 0) => { const X = x * c - y * s, Y = x * s + y * c, d = FAR + Y * cp - z * sp; return [ox + (X * scale) / d, oy - ((Y * sp + z * cp) * scale) / d]; };
        const face = (pts, fill, z = 0) => { ctx.fillStyle = fill; ctx.beginPath(); for (const p of pts) { const q = S(p[0], p[1], p[2] ?? z); ctx.lineTo(q[0], q[1]); } ctx.closePath(); ctx.fill(); };
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // blueprint paper
        ctx.fillStyle = '#071a26'; ctx.fillRect(0, 0, W, H);
        const lamp = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, W * 0.6); lamp.addColorStop(0, 'rgba(52,122,152,0.38)'); lamp.addColorStop(1, 'rgba(10,40,58,0)'); ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(86,160,190,0.17)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = (W / 2) % 18; x < W; x += 18) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 9; y < H; y += 18) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
        const R = 0.045 * up, base = theme.ground;
        ctx.save(); ctx.filter = 'none'; face(corner.map(([x, y]) => [x * 1.07 + 0.02, y * 1.07 - 0.03]), 'rgba(0,0,0,0.35)', -D * 1.25); ctx.restore();
        // the sides we can see
        corner.forEach((p, i) => {
            const q = corner[(i + 1) % 4], nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny);
            if ((nx * s + ny * c) / l > -0.02) return; // turned away
            const side = 0.36 + 0.2 * ((nx * c - ny * s) / l);
            face([[...p, 0], [...q, 0], [...q, -D], [...p, -D]], mix(base, '#120c08', side));
            if (i % 2 === 0) this.letters(S, p, q, D, mix(base, '#0c0806', 0.86));
        });
        face(corner, mix(base, '#fff4e0', 0.12));
        ctx.strokeStyle = mix(base, '#ffffff', 0.35); ctx.lineWidth = 1.2; ctx.beginPath(); for (const p of corner) { const q = S(...p); ctx.lineTo(q[0], q[1]); } ctx.closePath(); ctx.stroke();
        for (const p of this.water) face(p, theme.water);
        for (const p of this.lakes) face(p, '#8db4c8');
        // roads: shadow, walls, then tops
        ctx.lineJoin = 'round';
        for (const r of this.roads) face([...r.l, ...[...r.r].reverse()].map(([x, y]) => [x + 0.018, y - 0.022]), 'rgba(0,0,0,0.22)');
        const h = (r) => (r.main ? R : R * 0.55), pale = mix(base, '#fff6e6', 0.62), dark = mix(base, '#1c140e', 0.42);
        for (const main of [false, true]) {
            for (const r of this.roads) if (r.main === main) for (const e of [r.l, r.r]) {
                ctx.fillStyle = dark; ctx.beginPath();
                for (let i = 0; i < e.length - (r.closed ? 0 : 1); i++) { const p = e[i], q = e[(i + 1) % e.length], a0 = S(...p, 0), a1 = S(...q, 0), b1 = S(...q, h(r)), b0 = S(...p, h(r)); ctx.moveTo(...a0); ctx.lineTo(...a1); ctx.lineTo(...b1); ctx.lineTo(...b0); ctx.closePath(); }
                ctx.fill('nonzero'); ctx.strokeStyle = dark; ctx.lineWidth = 0.8; ctx.stroke();
            }
            for (const r of this.roads) if (r.main === main) {
                this.ribbon(S, r, r.l, r.r, h(r), main ? pale : '#e59a35');
                this.ribbon(S, r, r.l2, r.r2, h(r), main ? '#24252a' : r.kind === 'deck' ? '#6a3a30' : r.kind === 'ice' ? '#a9c6d4' : mix(theme.dirt, '#1c140e', 0.25));
            }
            if (!main) { for (const p of this.ships) face(p, '#7a2f26', R * 0.5); for (const r of this.roads) if (r.kind === 'deck') { this.ribbon(S, r, r.l, r.r, R * 0.6, '#e59a35'); this.ribbon(S, r, r.l2, r.r2, R * 0.6, '#4c4f52'); } }
        }
        ctx.lineCap = 'round'; for (const { a: pts, w } of this.ice) { ctx.strokeStyle = '#9cc4d8'; ctx.lineWidth = (w * scale) / FAR; ctx.beginPath(); for (const p of pts) ctx.lineTo(...S(...p, R)); ctx.stroke(); }
        for (const p of this.ramps) face(p, '#f2b51d', R);
        for (const q of this.line) face(q.p, q.dark ? '#17130f' : '#f4eee0', R);
        face(this.arrow, '#ff4a35', R * 1.1);
        // scenery, far to near
        const depth = (p) => p[0] * s + p[1] * c, all = [...this.things, ...this.trees].sort((p, q) => depth(q.at) - depth(p.at));
        for (const o of all) {
            if (!o.c) { const [x, y] = S(...o.at, 0.03 * up), r = (this.green ? 0.022 : 0.013) * scale / FAR; ctx.fillStyle = this.green ? '#2f5a28' : o.bare ? '#5c4a3a' : '#5b7a3a'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,220,0.16)'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.55, 0, 7); ctx.fill(); continue; }
            const z = o.h * up;
            for (let i = 0; i < 4; i++) { const p = o.c[i], q = o.c[(i + 1) % 4], nx = q[1] - p[1], ny = p[0] - q[0]; if (nx * s + ny * c > 0) continue; face([[...p, 0], [...q, 0], [...q, z], [...p, z]], mix(o.color, '#0e0906', 0.42 + 0.14 * (nx * c - ny * s) / (Math.hypot(nx, ny) || 1))); }
            face(o.c, mix(o.color, '#ffffff', 0.12), z);
        }
    }
    ribbon(S, r, l, rr, z, fill) {
        const { ctx } = this; ctx.fillStyle = fill; ctx.beginPath();
        if (r.closed) { for (const e of [l, [...rr].reverse()]) { e.forEach((p, i) => { const q = S(...p, z); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.closePath(); } ctx.fill('evenodd'); return; }
        for (const p of [...l, ...[...rr].reverse()]) ctx.lineTo(...S(...p, z));
        ctx.closePath(); ctx.fill();
    }
    // The name, letter by letter along the side from p to q (its outside to us).
    letters(S, p, q, D, color) {
        const { ctx } = this, l = Math.hypot(q[0] - p[0], q[1] - p[1]), text = this.name.toUpperCase();
        ctx.save(); ctx.font = '400 100px "Halal Stencil", "Arial Narrow", Impact, sans-serif'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
        const wide = ctx.measureText(text).width + text.length * 5, k = Math.min((D * 0.72) / 78, (l * 0.86) / wide);
        let u = (l - wide * k) / 2;
        const at = (d, z) => S(p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l, z), z0 = -D / 2 - 36 * k, tf = ctx.getTransform();
        for (const ch of text) {
            const w = ctx.measureText(ch).width, a = at(u, z0), b = at(u + w * k, z0), t = at(u, z0 + 78 * k);
            for (const [dy, fill] of [[1.1, 'rgba(255,240,215,0.28)'], [0, color]]) { ctx.setTransform(tf); ctx.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (a[0] - t[0]) / 78, (a[1] - t[1]) / 78, a[0], a[1] + dy); ctx.fillStyle = fill; ctx.fillText(ch, 0, 0); }
            u += (w + 5) * k;
        }
        ctx.restore();
    }
}
