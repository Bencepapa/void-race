// The menu's dressing: a road scene behind the title (your car, two hunters on
// its tail, wrecks flying past), a turntable for the chosen car, sparks, and
// the rusty plates the panels are cut from. Everything is drawn from the
// game's own pictures.
import { dressed } from './kit.js';

const TAU = Math.PI * 2;
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- rusty plate, as a CSS background ----------
export function plateTexture(n = 384) {
    const c = canvasOf(n, n), g = c.getContext('2d');
    g.fillStyle = '#2a1f17'; g.fillRect(0, 0, n, n);
    const round = (x, y, r, color) => { for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox + r < 0 || x + ox - r > n || y + oy + r < 0 || y + oy - r > n) continue; const p = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); p.addColorStop(0, color); p.addColorStop(1, 'transparent'); g.fillStyle = p; g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill(); } };
    for (let i = 0; i < 26; i++) round(rnd(0, n), rnd(0, n), rnd(24, 90), ['rgba(122,62,26,0.20)', 'rgba(20,13,9,0.32)', 'rgba(92,70,48,0.16)'][i % 3]);
    for (let i = 0; i < 1500; i++) { g.fillStyle = ['rgba(170,92,42,0.22)', 'rgba(10,6,4,0.35)', 'rgba(210,180,140,0.07)'][i % 3]; g.fillRect(rnd(0, n), rnd(0, n), rnd(0.6, 2.2), rnd(0.6, 2.2)); }
    for (let i = 0; i < 26; i++) { // scratches
        g.strokeStyle = i % 2 ? 'rgba(235,210,170,0.07)' : 'rgba(0,0,0,0.25)'; g.lineWidth = rnd(0.5, 1.2);
        const x = rnd(20, n - 80), y = rnd(20, n - 40), a = rnd(-0.5, 0.2), l = rnd(15, 60);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    return `url(${c.toDataURL('image/webp', 0.8)})`;
}

// ---------- the road behind the title ----------
export class MenuScene {
    constructor(canvas, art, cars) {
        Object.assign(this, { canvas, art, cars, ctx: canvas.getContext('2d'), t: rnd(0, 50), x: 0, dust: [], lines: [], car: cars[0], change: 1 });
        const n = 512, sand = canvasOf(n, n), g = sand.getContext('2d');
        g.fillStyle = '#b67a4c'; g.fillRect(0, 0, n, n);
        for (let i = 0; i < 1500; i++) {
            const r = i % 14 ? rnd(0.6, 2.4) : rnd(10, 34), x = rnd(40, n - 40), y = rnd(40, n - 40);
            g.globalAlpha = r > 5 ? 0.15 : 0.5; g.fillStyle = ['#c98d5a', '#a0623a', '#d6a26e', '#8c5533'][i % 4];
            g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, TAU); g.fill();
        }
        this.sand = this.ctx.createPattern(sand, 'repeat');
        this.tar = this.ctx.createPattern(art.asphalt.image, 'repeat');
        // what stands along the road: repeats every 160 m
        this.props = Array.from({ length: 26 }, (_, i) => ({ x: i * 6.15 + rnd(0, 3), y: (i % 2 ? 1 : -1) * rnd(8.6, 13.5), rot: rnd(0, TAU), kind: i % 4 === 0 ? 'cactus' : i % 9 === 1 ? 'bones' : 'wreck', i }));
        this.hunters = [{ x: -10.5, y: 2.6, k: 1.1, p: 0 }, { x: -17, y: -2.4, k: 0.8, p: 2 }];
        this.pick();
    }
    pick() { const o = this.cars.filter((c) => c !== this.car); this.hunters.forEach((h, i) => (h.car = o[(Math.floor(Math.random() * 3) + i * 3) % o.length])); }
    setCar(car, up) { this.up = up; if (car === this.car) return; this.old = this.car; this.car = car; this.change = 0; if (this.hunters.some((h) => h.car === car)) this.pick(); }

    sprite(car, x, y, a, s, up) {
        const { ctx } = this, m = dressed(this.art, car, up), w = car.width * 1.12, l = car.length;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = 'rgba(20,8,2,0.42)'; ctx.beginPath(); ctx.roundRect(-l / 2 - 0.9, -w / 2 + 0.7, l, w, 0.6); ctx.fill();
        const beam = ctx.createLinearGradient(l / 2, 0, l / 2 + 15, 0); beam.addColorStop(0, `rgba(255,226,160,${s})`); beam.addColorStop(1, 'rgba(255,226,160,0)');
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(l / 2 - 0.2, -w * 0.4); ctx.lineTo(l / 2 + 15, -4.6); ctx.lineTo(l / 2 + 15, 4.6); ctx.lineTo(l / 2 - 0.2, w * 0.4); ctx.fill();
        ctx.rotate(Math.PI / 2); ctx.drawImage(m.image, -m.width / 2, -m.length / 2, m.width, m.length); ctx.restore();
    }
    draw(dt) {
        const { canvas, ctx } = this, W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
        if (!W || !H) return;
        if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
        this.t += dt; this.x += dt * 34; this.change = Math.min(1, this.change + dt * 1.6);
        const t = this.t, z = Math.max(9, H / 21), half = 6.6, x0 = W * 0.62 / z, y0 = H * 0.66 / z, left = -x0, right = W / z - x0, top = -y0, bottom = H / z - y0;
        const shake = 0.03;
        ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * W * 0.62 + rnd(-shake, shake) * z, dpr * H * 0.66 + rnd(-shake, shake) * z);
        const fill = (pat, scale, y, h) => { pat.setTransform(new DOMMatrix().translate(-this.x, 0).scale(scale)); ctx.fillStyle = pat; ctx.fillRect(left - 1, y, right - left + 2, h); };
        fill(this.sand, 0.07, top - 1, bottom - top + 2);
        fill(this.tar, this.art.asphalt.size / this.art.asphalt.image.width, -half, half * 2);
        ctx.fillStyle = 'rgba(150,84,40,0.22)'; ctx.fillRect(left, -half, right - left, half * 2);
        // markings
        ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(240,226,196,0.75)'; ctx.lineWidth = 0.22;
        ctx.beginPath(); for (const y of [-half + 0.5, half - 0.5]) { ctx.moveTo(left - 1, y); ctx.lineTo(right + 1, y); } ctx.stroke();
        ctx.setLineDash([3, 5]); ctx.lineDashOffset = (this.x + left) % 8; ctx.beginPath(); ctx.moveTo(left, 0); ctx.lineTo(right, 0); ctx.stroke(); ctx.setLineDash([]);
        for (const p of this.props) {
            let x = (((p.x - this.x) % 160) + 160) % 160; if (x > right + 6) x -= 160;
            if (x < left - 6 || p.y < top - 4 || p.y > bottom + 4) continue;
            const own = p.kind === 'wreck' ? null : this.art.plants[p.kind];
            ctx.save(); ctx.translate(x, p.y);
            ctx.fillStyle = 'rgba(30,12,4,0.35)'; ctx.beginPath(); ctx.ellipse(-1.1, 0.5, 2.3, 1.4, 0, 0, TAU); ctx.fill();
            ctx.rotate(p.rot);
            if (own) { const o = own[p.i % own.length], r = o.radius; ctx.drawImage(o.canvas, -r, -r, r * 2, r * 2); }
            else { const W2 = this.art.cars.wrecks; ctx.drawImage(W2[p.i % W2.length], -1.1, -2.3, 2.2, 4.6); }
            ctx.restore();
        }
        // dust off the wheels
        const mineY = Math.sin(t * 0.7) * 1.7, mineA = Math.cos(t * 0.7) * 0.035, drive = 1 - (1 - this.change) ** 3, mineX = (1 - drive) * (left - 8);
        const kick = (x, y) => { if (this.dust.length < 90 && Math.random() < dt * 34) this.dust.push({ x, y: y + rnd(-0.9, 0.9), r: rnd(0.4, 0.8), life: 1, v: rnd(12, 21), w: rnd(-0.8, 0.8) }); };
        kick(mineX - 2.4, mineY);
        const place = this.hunters.map((h) => ({ h, x: h.x + Math.sin(t * 0.45 * h.k + h.p) * 3.4, y: h.y + Math.sin(t * h.k + h.p) * 1.3, a: Math.cos(t * h.k + h.p) * 0.05 }));
        for (const p of place) kick(p.x - 2.4, p.y);
        this.dust = this.dust.filter((d) => (d.life -= dt * 0.9) > 0);
        for (const d of this.dust) { d.x -= d.v * dt; d.y += d.w * dt; d.r += dt * 2.6; ctx.fillStyle = `rgba(226,170,112,${0.24 * d.life})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); }
        for (const p of place) if (p.x > left - 8) this.sprite(p.h.car, p.x, p.y, p.a, 0.32);
        // tracers from behind, now and then
        if (t % 5.2 < 1.1 && Math.random() < dt * 9) { const p = place[Math.floor(t / 5.2) % 2]; this.lines.push({ x: p.x + 2.6, y: p.y + rnd(-0.5, 0.5), w: rnd(-1.6, 1.6) }); }
        ctx.strokeStyle = 'rgba(255,214,120,0.9)'; ctx.lineWidth = 0.13; ctx.beginPath();
        this.lines = this.lines.filter((l) => l.x < right + 4);
        for (const l of this.lines) { l.x += 62 * dt; l.y += l.w * dt; ctx.moveTo(l.x, l.y); ctx.lineTo(l.x - 2.6, l.y); }
        ctx.stroke();
        if (this.old && this.change < 0.6) this.sprite(this.old, this.change * this.change * (right + 20) * 3, mineY, 0, 0.4);
        this.sprite(this.car, mineX, mineY, mineA, 0.5, this.up);
        // low sun, and the page's own dark at the foot
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const sun = ctx.createLinearGradient(0, 0, W, 0); sun.addColorStop(0, 'rgba(58,16,8,0.72)'); sun.addColorStop(0.5, 'rgba(150,52,14,0.32)'); sun.addColorStop(1, 'rgba(255,146,40,0.30)');
        ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
        const foot = ctx.createLinearGradient(0, 0, 0, H); foot.addColorStop(0, 'rgba(21,16,13,0.45)'); foot.addColorStop(0.45, 'rgba(21,16,13,0)'); foot.addColorStop(1, 'rgba(21,16,13,0.35)');
        ctx.fillStyle = foot; ctx.fillRect(0, 0, W, H);
    }
}

// ---------- the chosen car on a turntable ----------
export class Turntable {
    constructor(canvas, art) { Object.assign(this, { canvas, art, ctx: canvas.getContext('2d'), a: 0.6, sparks: [], drop: 1 }); }
    setCar(car, up) { if (this.car && this.car !== car) this.drop = 0; this.car = car; this.up = up; }
    weld() { for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), v = rnd(40, 190); this.sparks.push({ x: rnd(-16, 16), y: rnd(-16, 16), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rnd(0.35, 0.9) }); } }
    draw(dt) {
        const { canvas, ctx, car } = this, W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
        if (!W || !car) return;
        if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
        this.a += dt * 0.35; this.drop = Math.min(1, this.drop + dt * 2.6);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
        ctx.translate(W / 2, H / 2);
        const R = Math.min(H * 0.47, W * 0.4);
        const lamp = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.5); lamp.addColorStop(0, 'rgba(255,190,96,0.34)'); lamp.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = lamp; ctx.fillRect(-W / 2, -H / 2, W, H);
        ctx.save(); ctx.rotate(this.a);
        ctx.fillStyle = '#221914'; ctx.strokeStyle = '#6a503a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.stroke();
        for (let i = 0; i < 24; i++) { ctx.fillStyle = i % 2 ? '#e8a92a' : '#17110d'; ctx.beginPath(); ctx.arc(0, 0, R - 3, (i / 24) * TAU, ((i + 1) / 24) * TAU); ctx.arc(0, 0, R - 10, ((i + 1) / 24) * TAU, (i / 24) * TAU, true); ctx.fill(); }
        ctx.fillStyle = '#0f0b08'; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.arc(Math.cos(a) * (R - 19), Math.sin(a) * (R - 19), 2.6, 0, TAU); ctx.fill(); }
        // dropped on to it from above
        const e = this.drop, k = 1 + (1 - e) ** 2 * 0.55, l = R * 1.42 * (car.length / 5.4), w = l * (car.width * 1.12 / car.length);
        ctx.globalAlpha = Math.min(1, e * 2); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w * 0.46 + 4 * k, -l * 0.48 + 6 * k, w * 0.92, l * 0.96);
        ctx.imageSmoothingQuality = 'high'; const m = dressed(this.art, car, this.up), z = (l / car.length) * k; ctx.drawImage(m.image, (-m.width / 2) * z, (-m.length / 2) * z, m.width * z, m.length * z);
        ctx.restore();
        ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        this.sparks = this.sparks.filter((s) => (s.life -= dt) > 0);
        for (const s of this.sparks) { s.vy += 380 * dt; s.x += s.vx * dt; s.y += s.vy * dt; ctx.strokeStyle = `rgba(255,${150 + s.life * 110 | 0},90,${Math.min(1, s.life * 3)})`; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); ctx.stroke(); }
    }
}
