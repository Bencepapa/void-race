// Short sounds of real things, worked out rather than recorded. A struck object is
// a set of vibrations that don't fit a scale, each dying away at its own pace; add
// the scrape of the contact, a few bounces and a little room. Every sound has some
// takes that differ, so that no two in a row are the same.
const RATE = 44100;
const R = Math.random, vary = (x, k) => x * (1 + (R() * 2 - 1) * k);

class Take {
    constructor(sec) { this.d = new Float32Array(Math.ceil(sec * RATE)); }
    // Vibrations: [Hz, loudness, seconds until it is 60 dB down]
    ring(at, vol, modes, soft = 0.0004) {
        const { d } = this, i0 = Math.floor(at * RATE);
        for (const [f0, a, sec] of modes) {
            const f = vary(f0, 0.025); if (f > RATE * 0.45) continue;
            const w = (2 * Math.PI * f) / RATE, r = Math.exp(-6.9 / (sec * RATE)), c = 2 * r * Math.cos(w), rr = r * r, ph = R() * 6.28, amp = vol * vary(a, 0.35), n = Math.min(d.length - i0, Math.ceil(sec * RATE)), up = soft * RATE;
            let y1 = Math.sin(ph - w) / r, y2 = Math.sin(ph - 2 * w) / rr;
            for (let i = 0; i < n; i++) { const y = c * y1 - rr * y2; y2 = y1; y1 = y; d[i0 + i] += y * amp * (i < up ? i / up : 1); }
        }
        return this;
    }
    // Rough noise between two pitches. `shape` (0..1 -> loudness) replaces the plain decay.
    hiss(at, sec, vol, lo, hi, shape = null, attack = 0.001) {
        const { d } = this, i0 = Math.floor(at * RATE), n = Math.min(d.length - i0, Math.ceil(sec * RATE)), kl = 1 - Math.exp((-2 * Math.PI * hi) / RATE), kh = 1 - Math.exp((-2 * Math.PI * lo) / RATE);
        let a = 0, b = 0, c = 0, e = 0;
        for (let i = 0; i < n; i++) {
            const x = R() * 2 - 1; a += (x - a) * kl; b += (a - b) * kl; c += (b - c) * kh; e += (b - c - e) * kh;
            const u = i / n; d[i0 + i] += (b - c - e) * vol * 2.2 * (shape ? shape(u, i / RATE) : Math.exp(-5.5 * u)) * Math.min(1, i / RATE / attack);
        }
        return this;
    }
    // A small hard space round it: a few early echoes, then a dull tail.
    room(size = 0.03, wet = 0.22) {
        const { d } = this, dry = d.slice();
        for (const k of [0.31, 0.47, 0.71, 1, 1.37, 1.9, 2.6]) { const n = Math.floor(size * k * RATE), g = (wet * (R() < 0.5 ? -1 : 1)) / (0.6 + k); let lp = 0; for (let i = n; i < d.length; i++) { lp += (dry[i - n] - lp) * 0.35; d[i] += lp * g; } }
        return this;
    }
    // Overdrive rounds the peaks as a loud thing does in the ear and on a tape.
    done(drive = 1.4) {
        const { d } = this; let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x));
        const k = drive / m, top = Math.tanh(drive), tail = Math.min(d.length, 0.012 * RATE);
        for (let i = 0; i < d.length; i++) d[i] = (Math.tanh(d[i] * k) / top) * 0.9 * Math.min(1, (d.length - i) / tail);
        return d;
    }
}
// Vibrations of a kind of thing. n of them from `low` Hz, spread unevenly up to `high`.
function body(low, high, n, sec, bright = 0.6) {
    const out = [];
    for (let i = 0; i < n; i++) { const u = i / Math.max(1, n - 1), f = vary(low * (high / low) ** (u ** 0.85), 0.06); out.push([f, bright ** (u * 4) * (0.5 + R()), sec * (low / f) ** 0.45 * (0.6 + R() * 0.7)]); }
    return out;
}
const steel = (size, sec = 0.3) => body(420 / size, 9000 / Math.sqrt(size), 18, sec, 0.8);   // plate, tool
const brass = () => body(2600, 12000, 7, 0.09, 0.9);                                          // a cartridge case
const clunk = (t, at, vol, size = 1) => t.hiss(at, 0.03, vol * 0.9, 300 / size, 5000 / size).ring(at, vol * 0.5, body(140 / size, 1500 / size, 8, 0.09, 0.45)).ring(at, vol * 0.22, steel(size, 0.16));
const click = (t, at, vol) => t.hiss(at, 0.007, vol, 1500, 9000).ring(at, vol * 0.3, body(1700, 8000, 7, 0.022, 0.8)).hiss(at, 0.02, vol * 0.5, 180, 900);
const wood = (t, at, vol, low = 170) => t.hiss(at, 0.02, vol * 0.8, 250, 3500).ring(at, vol * 0.6, body(low, 2400, 9, 0.075, 0.4));
const bubble = (t, at, f, vol) => { const { d } = t, i0 = Math.floor(at * RATE), n = Math.min(d.length - i0, Math.floor(0.055 * RATE)); let ph = 0; for (let i = 0; i < n; i++) { const u = i / n; ph += (2 * Math.PI * f * (1 + u * 0.9)) / RATE; d[i0 + i] += Math.sin(ph) * vol * Math.sin(Math.PI * Math.min(1, u * 6) / 2) * Math.exp(-4 * u); } };
// Air through metal reeds, as in a lorry's horn.
function reeds(t, at, sec, pitches, vol) {
    const { d } = t, i0 = Math.floor(at * RATE), n = Math.min(d.length - i0, Math.floor(sec * RATE));
    for (const f of pitches) {
        let ph = R(), wob = 0, l1 = 0, l2 = 0, b1 = 0;
        for (let i = 0; i < n; i++) {
            const s = i / RATE, blow = Math.min(1, s / 0.05) * Math.min(1, (sec - s) / 0.09);
            wob += (R() * 2 - 1 - wob) * 0.004; ph += (f * (0.94 + 0.06 * blow) * (1 + wob * 0.05)) / RATE; ph -= Math.floor(ph);
            const reed = ph < 0.32 ? Math.sin((Math.PI * ph) / 0.32) ** 2 : -0.18, x = (reed + (R() - 0.5) * 0.35 * reed) * blow; // it opens, and lets a gust through
            l1 += (x - l1) * 0.42; l2 += (l1 - l2) * 0.42; b1 += (l2 - b1) * 0.03; d[i0 + i] += (l2 - b1) * vol;
        }
    }
}

// name: [takes, () => samples]
const MAKE = {
    // a heavy toggle switch: in, and the spring back
    tick: [4, () => { const t = new Take(0.16); click(t, 0.001, 0.7); click(t, vary(0.036, 0.2), 1); return t.room(0.008, 0.2).done(); }],
    // welding: the arc crackles at the mains' pace, then the plate is knocked home
    weld: [2, () => { const t = new Take(0.95); let hot = 1; t.hiss(0, 0.5, 0.5, 700, 9000, (u, s) => { if (R() < 0.004) hot = 0.25 + R() * 1.4; return hot * (0.35 + 0.65 * Math.abs(Math.sin(Math.PI * 100 * s))) * Math.min(1, (1 - u) * 7); }); for (let i = 0; i < 26; i++) t.hiss(R() * 0.48, 0.004, 0.5 + R() * 0.8, 1200, 10000); clunk(t, 0.55, 1.5, 1.3); t.ring(0.55, 0.16, steel(1.6, 0.45)); return t.room(0.03).done(); }],
    // the steel shutters meet: weight, sheet metal, and the chains settle
    slam: [2, () => { const t = new Take(1.5); t.hiss(0, 0.3, 1.6, 30, 420).hiss(0, 0.05, 1, 300, 5000).ring(0, 0.9, body(46, 420, 12, 0.55, 0.5)).ring(0.002, 0.32, body(230, 5200, 26, 0.8, 0.45)); for (let i = 0; i < 9; i++) t.ring(0.07 + i * 0.05 + R() * 0.04, 0.12 * (1 - i / 11), body(900, 7000, 7, 0.09, 0.7)).hiss(0.07 + i * 0.05, 0.02, 0.2 * (1 - i / 11), 800, 6000); return t.room(0.055, 0.35).done(1.8); }],
    // ---- picking things up
    ammo: [3, () => { const t = new Take(0.6); for (let i = 0; i < 9; i++) { const at = i * 0.021 + R() * 0.016, v = 0.25 + R() * 0.4; t.ring(at, v * 0.4, brass()).hiss(at, 0.006, v, 2500, 11000); } clunk(t, 0.235, 1.2, 0.9); click(t, 0.3, 0.7); return t.room(0.015).done(); }],
    rocket: [3, () => { const t = new Take(0.65); t.hiss(0, 0.15, 0.55, 500, 4200, (u) => Math.sin(Math.PI * u) * (0.7 + 0.3 * Math.sin(u * 60))); clunk(t, 0.15, 1.5, 1.7); clunk(t, 0.27, 0.9, 1); click(t, 0.275, 0.8); return t.room(0.025).done(); }],
    mine: [3, () => { const t = new Take(0.6); clunk(t, 0, 1.5, 2.1); t.ring(0, 0.2, steel(2.3, 0.35)); click(t, 0.13, 0.7); click(t, 0.175, 0.9); return t.room(0.025).done(); }],
    oil: [3, () => { const t = new Take(0.7); t.hiss(0, 0.03, 0.7, 200, 3000).ring(0, 0.6, body(165, 1900, 9, 0.2, 0.5)); let at = 0.08; for (let i = 0; i < 7; i++) { bubble(t, at, 210 + R() * 330, 0.4 * (1 - i / 9)); t.hiss(at, 0.06, 0.22, 200, 1500); at += 0.045 + R() * 0.045; } return t.room(0.015).done(); }],
    nitro: [3, () => { const t = new Take(0.75); clunk(t, 0, 0.9, 0.8); t.ring(0, 0.16, body(700, 5200, 8, 0.4, 0.7)); t.hiss(0.05, 0.6, 1, 1800, 12000, (u) => Math.min(1, u * 14) * Math.exp(-4.2 * u) * (0.85 + 0.15 * R())); return t.room(0.012, 0.15).done(); }],
    repair: [3, () => { const t = new Take(0.7), gap = vary(0.043, 0.12); for (let i = 0; i < 8; i++) click(t, i * gap + R() * 0.004, 0.45 + 0.07 * i); clunk(t, 8 * gap + 0.05, 1.1, 0.9); t.ring(8 * gap + 0.05, 0.14, steel(0.8, 0.3)); return t.room(0.02).done(); }],
    shield: [3, () => { const t = new Take(1); clunk(t, 0, 1.4, 2); t.ring(0, 0.34, steel(2, 0.75)); clunk(t, 0.09, 0.6, 1.5); return t.room(0.035, 0.3).done(); }],
    // ---- the race
    relay: [3, () => { const t = new Take(0.4); clunk(t, 0, 1.5, 1.3); click(t, 0.014, 1); t.hiss(0.02, 0.3, 0.13, 90, 1600, (u, s) => (1 - u) * Math.abs(Math.sin(Math.PI * 100 * s)) ** 3); return t.room(0.05, 0.35).done(); }], // the start lamps' big switch, and their hum
    airhorn: [1, () => { const t = new Take(1.1); reeds(t, 0, 0.75, [311, 372, 466], 1); t.hiss(0, 0.8, 0.12, 900, 7000, (u) => Math.min(1, u * 20) * (1 - u)); return t.room(0.07, 0.4).done(2); }],
    horn: [2, () => { const t = new Take(1.1); reeds(t, 0, 0.7, [148, 186, 223], 1); return t.room(0.08, 0.4).done(2); }],
    bell: [2, () => { const t = new Take(1.5), f = 590; const hit = (at, v) => t.hiss(at, 0.006, v * 0.6, 1500, 9000).ring(at, v * 0.4, [[f, 0.7, 1.5], [f * 1.006, 0.5, 1.3], [f * 1.51, 0.45, 0.9], [f * 2.02, 0.8, 1], [f * 2.74, 0.6, 0.7], [f * 3.76, 0.5, 0.5], [f * 5.4, 0.4, 0.3], [f * 7.1, 0.3, 0.2], [f * 9.3, 0.2, 0.12]]); hit(0, 1); hit(0.17, 0.75); return t.room(0.06, 0.3).done(); }], // a hand bell at the line
    clock: [4, () => { const t = new Take(0.12); click(t, 0, 1); t.ring(0, 0.25, body(2300, 9000, 8, 0.05, 0.85)); click(t, 0.011, 0.5); return t.room(0.01, 0.25).done(); }],
    ping: [6, () => { const t = new Take(0.35), s = 0.35 + R() * 0.7; t.hiss(0, 0.006, 1, 2000, 12000).ring(0, 0.4, steel(s, 0.12 + R() * 0.16)); return t.room(0.01, 0.15).done(); }],
    drum: [4, () => { const t = new Take(0.6); t.hiss(0, 0.02, 0.8, 200, 4000).ring(0, 0.7, body(88, 1500, 14, 0.34, 0.5)).ring(0, 0.15, body(900, 5000, 9, 0.12, 0.6)); return t.room(0.02).done(); }],
    crate: [4, () => { const t = new Take(0.3); wood(t, 0, 1, vary(165, 0.2)); wood(t, 0.018 + R() * 0.03, 0.45, 260); return t.room(0.012, 0.18).done(); }],
    rubber: [3, () => new Take(0.25).hiss(0, 0.09, 1, 60, 700).ring(0, 0.6, body(75, 380, 5, 0.09, 0.4)).room(0.012, 0.15).done()],
    splinter: [4, () => { const t = new Take(0.6); wood(t, 0, 1.3, 130); for (let i = 0; i < 15; i++) { const at = 0.012 + R() ** 1.7 * 0.36; wood(t, at, (0.65 - at) * (0.3 + R()), 260 + R() * 700); } return t.room(0.02).done(1.7); }],
    crunch: [5, () => { const t = new Take(0.5); t.hiss(0, 0.12, 1.3, 60, 900).hiss(0, 0.04, 0.8, 600, 6000).ring(0, 0.5, body(95, 1300, 14, 0.16, 0.5)); for (let i = 0; i < 7; i++) t.ring(0.01 + R() * 0.12, 0.1 + R() * 0.1, body(500, 5500, 8, 0.07, 0.7)); return t.room(0.025).done(1.9); }],
    land: [3, () => { const t = new Take(0.5); t.hiss(0, 0.14, 1.5, 35, 380).ring(0, 0.7, body(48, 260, 6, 0.17, 0.5)); for (let i = 0; i < 4; i++) t.ring(0.03 + i * 0.035 + R() * 0.02, 0.1, steel(1.2, 0.08)).hiss(0.03 + i * 0.035, 0.012, 0.2, 500, 5000); return t.room(0.02).done(); }],
    drop: [3, () => { const t = new Take(0.4); click(t, 0, 0.6); clunk(t, 0.05, 1.2, 1.5); clunk(t, 0.13, 0.45, 1.3); return t.room(0.015, 0.18).done(); }],
};
export const NAMES = Object.keys(MAKE);
export const makeTake = (name) => MAKE[name][1]();

export class Sfx {
    constructor(ctx, out) {
        Object.assign(this, { ctx, out, takes: {}, last: {} });
        // make them ahead, one at a time between other work; the menu's own come first
        const queue = NAMES.flatMap((n) => Array.from({ length: MAKE[n][0] }, () => n)), next = () => { const n = queue.shift(); if (!n) return; const have = (this.takes[n] ??= []); if (have.length < MAKE[n][0]) have.push(this.bake(n)); setTimeout(next, 12); };
        setTimeout(next, 30);
    }
    bake(name) { const d = makeTake(name), b = this.ctx.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; }
    play(name, vol = 0.5, { delay = 0, rate = 1 } = {}) {
        const have = (this.takes[name] ??= []);
        if (!have.length) have.push(this.bake(name));
        let i = Math.floor(R() * have.length); if (have.length > 1 && i === this.last[name]) i = (i + 1) % have.length;
        this.last[name] = i;
        const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
        s.buffer = have[i]; s.playbackRate.value = rate * vary(1, 0.035); g.gain.value = vol * vary(1, 0.08);
        s.connect(g).connect(this.out); s.start(c.currentTime + delay);
    }
}
