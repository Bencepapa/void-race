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

    // The player's engine, tyres and nitro run all the time; set() moves them.
    engineOn() {
        if (!this.ctx || this.eng) return;
        const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter();
        g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 500;
        const osc = [['sawtooth', 1], ['square', 0.5], ['sawtooth', 1.01]].map(([type, k]) => { const o = c.createOscillator(); o.type = type; o.frequency.value = 50 * k; o.connect(f); o.start(); return { o, k }; });
        f.connect(g).connect(this.out);
        const loop = (freq, q) => {
            const s = c.createBufferSource(), bp = c.createBiquadFilter(), gg = c.createGain();
            s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q; gg.gain.value = 0;
            s.connect(bp).connect(gg).connect(this.out); s.start();
            return { s, g: gg };
        };
        this.eng = { g, f, osc, skid: loop(1500, 5), jet: loop(700, 0.8), wind: loop(1100, 0.4) };
    }
    engineOff() {
        const e = this.eng;
        if (!e) return;
        for (const { o } of e.osc) o.stop();
        e.skid.s.stop(); e.jet.s.stop(); e.wind.s.stop();
        this.eng = null;
    }
    set({ speed, throttle, skid, nitro, air }) {
        const e = this.eng;
        if (!e) return;
        const t = this.ctx.currentTime, gears = [0, 9, 17, 26, 36, 70];
        let k = 1;
        while (speed > gears[k]) k++;
        const rev = (speed - gears[k - 1]) / (gears[k] - gears[k - 1]), hz = 44 + 20 * (k > 1 ? 1 : 0) + rev * 62 + (air ? 30 : 0);
        for (const { o, k: m } of e.osc) o.frequency.setTargetAtTime(hz * m, t, 0.05);
        e.f.frequency.setTargetAtTime(350 + rev * 500 + (throttle > 0 ? 700 : 0), t, 0.08);
        e.g.gain.setTargetAtTime(throttle > 0 ? 0.13 : 0.075, t, 0.08);
        e.skid.g.gain.setTargetAtTime(skid ? 0.16 : 0, t, 0.05);
        e.wind.g.gain.setTargetAtTime(Math.min(1.3, speed / 45) ** 2.5 * 0.11, t, 0.15);
        e.jet.g.gain.setTargetAtTime(nitro ? 0.3 : 0, t, 0.05);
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

    beep(go) { if (this.ctx) this.tone({ freq: go ? 880 : 440, dur: go ? 0.5 : 0.18, vol: 0.2 }); }
    // `near` 0..1: how loud, by distance; `me`: it's about the player
    event(e, near, me) {
        if (!this.ctx || near <= 0.02) return;
        switch (e.type) {
            case 'shot': if (this.rare('shot', 0.05)) this.burst({ freq: 2600, to: 500, dur: 0.09, vol: 0.26 * near }); break;
            case 'spark': if (this.rare('spark', 0.07)) this.tone({ freq: 1900 + Math.random() * 1400, to: 900, type: 'triangle', dur: 0.05, vol: 0.06 * near }); break;
            case 'explosion': this.burst({ freq: 900, to: 45, dur: 1.1, vol: 0.95 * near }); this.tone({ freq: 95, to: 28, type: 'sine', dur: 0.7, vol: 0.7 * near }); break;
            case 'rocket': this.burst({ freq: 500, to: 2600, type: 'bandpass', dur: 0.7, vol: 0.5 * near }); break;
            case 'bump': if (this.rare('bump', 0.12)) this.burst({ freq: 500 + e.dv * 40, to: 90, dur: 0.18, vol: Math.min(0.7, e.dv * 0.06) * near }); break;
            case 'knock': if (this.rare('knock', 0.06)) this.tone({ freq: e.kind === 'barrel' ? 210 : 130, to: 70, type: 'triangle', dur: 0.12, vol: 0.3 * near }); break;
            case 'smash': this.burst({ freq: 1800, to: 300, type: 'bandpass', dur: 0.22, vol: 0.5 * near }); break;
            case 'splash': this.burst({ freq: 1600, to: 260, dur: 0.6, vol: 0.55 * near }); break;
            case 'land': this.tone({ freq: 90, to: 40, type: 'sine', dur: 0.18, vol: 0.5 * near }); break;
            case 'drop': this.tone({ freq: 320, to: 160, type: 'triangle', dur: 0.12, vol: 0.25 * near }); break;
            case 'pickup': if (me) { this.tone({ freq: 620, dur: 0.07, vol: 0.12 }); this.tone({ freq: 930, dur: 0.12, vol: 0.12, delay: 0.07 }); } break;
            case 'lap': if (me) { this.tone({ freq: 523, dur: 0.1, vol: 0.14 }); this.tone({ freq: 784, dur: 0.2, vol: 0.14, delay: 0.1 }); } break;
        }
    }
}
