// Engine sounds without samples. Each cylinder's bang rings through an
// "exhaust" of a few resonances; one turn of that is rendered into a short loop
// at several speeds, and playing cross-fades between them. That way the pitch
// follows the revs while the pipe keeps its own voice.
const TAU = Math.PI * 2;
const RUNGS = [900, 1700, 3000, 4900, 7400]; // rpm the loops are made at

// How an engine sounds, from the car it sits in.
export function engineOf(def) {
    const m = def.mass;
    if (m > 9000) return { cyl: 6, idle: 520, red: 2500, pipe: 0.75, rough: 0.5, uneven: 0.05 };  // big diesel
    if (m > 2600) return { cyl: 8, idle: 640, red: 4300, pipe: 0.85, rough: 0.42, uneven: 0.2 };
    if (m > 1350) return { cyl: 8, idle: 780, red: 5900, pipe: 0.9, rough: 0.3, uneven: 0.24 };   // lazy V8 burble
    return { cyl: 6, idle: 950, red: 7300, pipe: 1.2, rough: 0.24, uneven: 0.08 };
}

// One seamless loop (about 0.8 s) at a steady `rpm`.
export function renderLoop(rate, e, rpm, rand = Math.random) {
    const cycle = (120 / rpm) * rate, cycles = Math.max(2, Math.round((0.8 * rate) / cycle)), n = Math.round(cycle * cycles);
    const push = new Float32Array(n);
    // cylinders never fire quite alike: fixed differences give the burble, small random ones the life
    const lag = [], amp = [];
    for (let i = 0; i < e.cyl; i++) { lag.push(Math.sin(i * 2.4 + 1) * e.uneven * 0.5); amp.push(1 - 0.32 * e.uneven * 2 * (0.5 + 0.5 * Math.sin(i * 4.1))); }
    const width = Math.max(4, Math.min((0.0008 / e.pipe) * rate, (cycle / e.cyl) * 0.3));
    for (let c = 0; c < cycles; c++) for (let i = 0; i < e.cyl; i++) {
        const at = (c + (i + lag[i]) / e.cyl) * cycle + (rand() - 0.5) * 0.012 * cycle / e.cyl, a = amp[i] * (0.9 + rand() * 0.2);
        for (let k = 0; k < width * 3; k++) { const x = k / width; push[(((Math.round(at) + k) % n) + n) % n] += a * (x * Math.exp(1 - x) * (1 + (rand() * 2 - 1) * e.rough) - 0.12); }
    }
    let mean = 0; for (const v of push) mean += v / n;
    const out = new Float32Array(n);
    for (const [f, q, g] of [[92, 1.6, 0.32], [185, 2.4, 0.62], [350, 3.2, 1], [640, 3.2, 0.85], [1180, 2.8, 0.45], [2300, 2, 0.16]]) {
        // two-pole resonance, run round the loop twice so that the ends meet
        const w = (TAU * f * e.pipe) / rate, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, k = (1 - r) * g * 2.2;
        let y1 = 0, y2 = 0;
        for (let i = 0; i < 2 * n; i++) { const y = k * (push[i % n] - mean) + a1 * y1 + a2 * y2; y2 = y1; y1 = y; if (i >= n) out[i - n] += y; }
    }
    let sq = 0; for (const v of out) sq += v * v;
    const k = 0.22 / Math.sqrt(sq / n || 1);
    for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * k * 1.3) / 1.3;
    return out;
}

// A gearbox: turns road speed into revs, with real shifts.
export class Gearbox {
    constructor(e, top) { Object.assign(this, { e, top, gear: 0, rpm: e.idle, cut: 0, shifted: false }); this.steps = [0.2, 0.36, 0.55, 0.78, 1.08].map((k) => k * top); }
    update(dt, speed, throttle, air = false, boost = false) {
        const { e, steps } = this, share = () => speed / steps[this.gear];
        this.shifted = false; this.cut = Math.max(0, this.cut - dt);
        if (!this.cut && this.gear < steps.length - 1 && share() > 0.96) { this.gear++; this.cut = 0.13; this.shifted = throttle > 0.3; }
        else if (this.gear > 0 && speed < steps[this.gear - 1] * 0.8) this.gear--;
        let want = Math.max(e.idle, e.red * share());
        if (this.gear === 0 && throttle > 0) want = Math.max(want, e.idle + (e.red - e.idle) * 0.42 * throttle); // clutch slipping
        if (air) want = e.red * (throttle > 0 ? 0.98 : 0.6);
        if (boost) want *= 1.06;
        this.rpm += (Math.min(want, e.red * 1.06) - this.rpm) * (1 - Math.exp(-dt * (want > this.rpm ? 11 : 8)));
        return this.rpm;
    }
}

// Loops for one engine, playing: call `set` as often as you like.
export class EngineVoice {
    constructor(ctx, out, e, { rungs = RUNGS } = {}) {
        const c = ctx;
        Object.assign(this, { ctx, e });
        this.body = c.createBiquadFilter(); this.body.type = 'lowpass'; this.body.Q.value = 0.5; this.body.frequency.value = 900;
        this.drive = c.createGain(); this.drive.gain.value = 1;
        const shape = c.createWaveShaper(), curve = new Float32Array(513);
        for (let i = 0; i < 513; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 2.6 + 0.25) - Math.tanh(0.25); }
        shape.curve = curve;
        const dc = c.createBiquadFilter(); dc.type = 'highpass'; dc.frequency.value = 75;
        this.gain = c.createGain(); this.gain.gain.value = 0;
        this.pan = c.createStereoPanner();
        this.drive.connect(shape).connect(this.body).connect(dc).connect(this.gain).connect(this.pan).connect(out);
        const used = rungs.filter((r) => r < e.red * 1.3);
        this.loops = used.map((rpm) => {
            const data = renderLoop(c.sampleRate, e, rpm), b = c.createBuffer(1, data.length, c.sampleRate), s = c.createBufferSource(), g = c.createGain();
            b.copyToChannel(data, 0);
            s.buffer = b; s.loop = true; g.gain.value = 0;
            s.connect(g).connect(this.drive); s.start(0, Math.random() * b.duration);
            return { rpm, s, g };
        });
    }
    // load 0..1: how hard it is working; vol: overall
    set(rpm, load, vol, pan = 0, pitch = 1) {
        const t = this.ctx.currentTime, L = this.loops, x = Math.log(rpm);
        let i = 0;
        while (i < L.length - 2 && rpm > L[i + 1].rpm) i++;
        const a = Math.log(L[i].rpm), b = Math.log(L[Math.min(i + 1, L.length - 1)].rpm), f = b > a ? Math.max(0, Math.min(1, (x - a) / (b - a))) : 0;
        L.forEach((l, k) => {
            l.g.gain.setTargetAtTime(k === i ? Math.cos((f * Math.PI) / 2) : k === i + 1 ? Math.sin((f * Math.PI) / 2) : 0, t, 0.03);
            l.s.playbackRate.setTargetAtTime((rpm / l.rpm) * pitch, t, 0.025);
        });
        const rev = rpm / this.e.red;
        this.drive.gain.setTargetAtTime(0.6 + load * 0.8, t, 0.06);
        this.body.frequency.setTargetAtTime(800 + rev * 900 + load * (900 + rev * 2400), t, 0.06);
        this.gain.gain.setTargetAtTime(vol * (0.72 + load * 0.25 + rev * 0.15), t, 0.05);
        this.pan.pan.setTargetAtTime(pan, t, 0.08);
    }
    stop() { for (const l of this.loops) l.s.stop(); this.pan.disconnect(); }
}
