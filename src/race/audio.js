import { EngineVoice, Gearbox, engineOf } from './engine.js';

// All sounds are synthesised with Web Audio: no files to load.
export class RaceAudio {
    constructor() { this.ctx = null; this.muted = false; this.last = {}; }

    // Browsers only allow sound after a click or key press: call this from one.
    start() {
        if (this.ctx) { this.ctx.resume(); return; }
        try { this.ctx = new AudioContext(); } catch { return; }
        const c = this.ctx;
        this.out = c.createGain();
        this.out.gain.value = this.muted ? 0 : 0.6;
        const comp = c.createDynamicsCompressor();
        this.out.connect(comp).connect(c.destination);
        const n = c.sampleRate, buf = (this.noise = c.createBuffer(1, n, n)), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.6; }

    // The player's engine, tyres, wind and nitro run all the time, and so do the
    // engines of the few cars nearest to us; set() moves them.
    engineOn(def) {
        if (!this.ctx || this.eng) return;
        const c = this.ctx;
        const loop = (freq, q) => {
            const s = c.createBufferSource(), bp = c.createBiquadFilter(), gg = c.createGain();
            s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q; gg.gain.value = 0;
            s.connect(bp).connect(gg).connect(this.out); s.start();
            return { s, g: gg, f: bp };
        };
        const e = engineOf(def);
        this.eng = {
            box: new Gearbox(e, def.top), me: new EngineVoice(c, this.out, e), load: 0,
            others: [1450, 1450, 3000].map((mass) => ({ who: null, v: new EngineVoice(c, this.out, engineOf({ mass }), { rungs: [1700, 3800] }) })),
            skid: loop(1500, 5), jet: loop(700, 0.8), wind: loop(1100, 0.4), intake: loop(420, 1.4),
        };
    }
    engineOff() {
        const e = this.eng;
        if (!e) return;
        e.me.stop(); for (const o of e.others) o.v.stop();
        for (const k of ['skid', 'jet', 'wind', 'intake']) e[k].s.stop();
        this.eng = null;
    }
    // others: [{ id, speed, top, heavy, near 0..1, pan -1..1, closing m/s }], nearest first
    set({ speed, throttle, skid, nitro, air, others = [], dt = 1 / 60, off = false }) {
        const e = this.eng;
        if (!e) return;
        const t = this.ctx.currentTime, box = e.box, rpm = box.update(dt, speed, throttle, air, nitro), rev = rpm / box.e.red;
        const want = off || box.cut > 0 ? 0 : Math.max(0, throttle);
        e.load += (want - e.load) * (1 - Math.exp(-dt * (want > e.load ? 14 : 9)));
        e.me.set(rpm, e.load, off ? 0 : 0.42);
        if (box.shifted) this.burst({ freq: 240, to: 70, dur: 0.09, vol: 0.22 });
        // lifting off at high revs: pops in the exhaust
        if (!off && want < 0.1 && rev > 0.55 && Math.random() < dt * 9) this.burst({ freq: 900, to: 160, dur: 0.05, vol: 0.05 + Math.random() * 0.13 });
        e.intake.f.frequency.setTargetAtTime(260 + rev * 900, t, 0.05);
        e.intake.g.gain.setTargetAtTime(off ? 0 : e.load * rev * 0.09, t, 0.06);
        e.skid.g.gain.setTargetAtTime(skid ? 0.16 : 0, t, 0.05);
        e.wind.g.gain.setTargetAtTime(Math.min(1.3, speed / 45) ** 2.5 * 0.11, t, 0.15);
        e.jet.g.gain.setTargetAtTime(nitro ? 0.3 : 0, t, 0.05);
        // rivals: a voice stays with its car while that is among the nearest
        const free = [];
        for (const o of e.others) { const c = others.find((x) => x.id === o.who); if (c) { o.now = c; c.taken = true; } else { o.now = null; free.push(o); } }
        for (const c of others) {
            if (c.taken || !free.length) continue;
            const k = Math.max(0, free.findIndex((o) => (o.v.e.red < 5000) === c.heavy)), o = free.splice(k, 1)[0];
            o.who = c.id; o.now = c;
        }
        for (const o of e.others) {
            const c = o.now, r = o.v.e;
            if (!c) { o.who = null; o.v.gain.gain.setTargetAtTime(0, t, 0.08); continue; }
            const g = (c.speed / c.top) * 3.4 % 1, k = c.speed / c.top; // rough gears
            o.v.set(r.idle + (r.red - r.idle) * Math.min(1, 0.35 + g * 0.3 + k * 0.3), 0.75, 0.3 * c.near, c.pan, 343 / (343 - Math.max(-60, Math.min(60, c.closing))));
        }
    }

    burst({ freq = 800, to = freq, type = 'lowpass', dur = 0.2, vol = 0.3, q = 1 }) {
        const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q;
        f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        s.connect(f).connect(g).connect(this.out);
        s.start(t, Math.random() * 0.8); s.stop(t + dur);
    }
    tone({ freq, to = freq, type = 'square', dur = 0.12, vol = 0.15, delay = 0 }) {
        const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.out); o.start(t); o.stop(t + dur);
    }
    // At most one of a kind per `gap` seconds.
    rare(kind, gap) { const t = this.ctx.currentTime; if (t - (this.last[kind] ?? -9) < gap) return false; this.last[kind] = t; return true; }

    // Menu noises: 'tick' choosing, 'weld' an upgrade, 'slam' the shutters
    ui(kind) {
        if (!this.ctx) return;
        if (kind === 'tick') { this.burst({ freq: 3200, to: 900, type: 'bandpass', dur: 0.05, vol: 0.22 }); this.tone({ freq: 340, to: 190, type: 'triangle', dur: 0.07, vol: 0.14 }); }
        else if (kind === 'weld') { this.burst({ freq: 5200, to: 2600, type: 'bandpass', dur: 0.45, vol: 0.3 }); this.tone({ freq: 620, to: 540, type: 'triangle', dur: 0.4, vol: 0.12 }); }
        else { this.burst({ freq: 700, to: 60, dur: 0.4, vol: 0.7 }); this.tone({ freq: 82, to: 40, type: 'sine', dur: 0.35, vol: 0.5 }); this.tone({ freq: 480, to: 430, type: 'triangle', dur: 0.5, vol: 0.07 }); }
    }
    beep(go) { if (this.ctx) this.tone({ freq: go ? 880 : 440, dur: go ? 0.5 : 0.18, vol: 0.2 }); }
    // `near` 0..1: how loud, by distance; `me`: it's about the player
    event(e, near, me) {
        if (!this.ctx || near <= 0.02) return;
        switch (e.type) {
            case 'shot': if (this.rare('shot', 0.05)) this.burst({ freq: 2600, to: 500, dur: 0.09, vol: 0.26 * near }); break;
            case 'spark': if (this.rare('spark', 0.07)) this.tone({ freq: 1900 + Math.random() * 1400, to: 900, type: 'triangle', dur: 0.05, vol: 0.06 * near }); break;
            case 'explosion': this.burst({ freq: 900, to: 45, dur: 1.1, vol: 0.95 * near }); this.tone({ freq: 95, to: 28, type: 'sine', dur: 0.7, vol: 0.7 * near }); break;
            case 'nuke': this.burst({ freq: 420, to: 24, dur: 2.6, vol: 1.1 * near }); this.tone({ freq: 60, to: 18, type: 'sine', dur: 2.2, vol: 0.95 * near }); break;
            case 'tick': for (let i = 0; i < 5; i++) this.tone({ freq: 1500, dur: 0.05, vol: 0.2 * near, delay: i * 0.2 }); break;
            case 'rocket': this.burst({ freq: 500, to: 2600, type: 'bandpass', dur: 0.7, vol: 0.5 * near }); break;
            case 'bump': if (this.rare('bump', 0.12)) this.burst({ freq: 500 + e.dv * 40, to: 90, dur: 0.18, vol: Math.min(0.7, e.dv * 0.06) * near }); break;
            case 'knock': if (this.rare('knock', 0.06)) this.tone({ freq: e.kind === 'barrel' ? 210 : 130, to: 70, type: 'triangle', dur: 0.12, vol: 0.3 * near }); break;
            case 'smash': this.burst({ freq: 1800, to: 300, type: 'bandpass', dur: 0.22, vol: 0.5 * near }); break;
            case 'splash': this.burst({ freq: 1600, to: 260, dur: 0.6, vol: 0.55 * near }); break;
            case 'land': this.tone({ freq: 90, to: 40, type: 'sine', dur: 0.18, vol: 0.5 * near }); break;
            case 'drop': this.tone({ freq: 320, to: 160, type: 'triangle', dur: 0.12, vol: 0.25 * near }); break;
            case 'horn': this.tone({ freq: 233, dur: 0.5, vol: 0.13 * near }); this.tone({ freq: 294, dur: 0.5, vol: 0.11 * near }); break;
            case 'crippled': this.burst({ freq: 2400, to: 700, type: 'bandpass', dur: 0.9, vol: 0.4 }); break;
            case 'pickup': if (me) { this.tone({ freq: 620, dur: 0.07, vol: 0.12 }); this.tone({ freq: 930, dur: 0.12, vol: 0.12, delay: 0.07 }); } break;
            case 'lap': if (me) { this.tone({ freq: 523, dur: 0.1, vol: 0.14 }); this.tone({ freq: 784, dur: 0.2, vol: 0.14, delay: 0.1 }); } break;
        }
    }
}
