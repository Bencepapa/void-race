// The menu's theme: metal in E, written as patterns and played by plucked-string
// guitars through a distorting amp, a bass and drums. It is rendered once into a loop, off the main
// thread, so playing it costs nothing. To use a recording instead, put the file
// next to the game and name it in FILE.
const FILE = null; // e.g. 'concept/music/menu.mp3'

const BPM = 132, BARS = 24, STEP = 60 / BPM / 4, LENGTH = BARS * 16 * STEP, TAIL = 2, RATE = 32000;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// 16 steps a bar, semitones above low E: '0' palm-muted, '^0' left ringing, '.' rests.
const CHUG = [
    '0 0 0 ^1 0 0 0 ^3 . 0 0 ^6 . ^5 ^3 .',
    '0 0 0 ^1 0 0 0 ^3 . 0 ^7 . ^6 . ^5 .',
], DRIVE = [
    '^0 . 0 0 0 0 ^3 . 0 0 0 0 ^5 . ^3 .',
    '^0 . 0 0 0 0 ^6 . 0 0 ^5 . ^3 . ^1 .',
], CRUSH = [ // half time
    '^0 . . 0 . 0 0 . ^1 . . 0 . 0 0 .',
    '^0 . . 0 . 0 0 . ^6 . . . ^5 . ^3 .',
];
const SONG = [...Array(8).fill(CHUG), ...Array(8).fill(DRIVE), ...Array(8).fill(CRUSH)];
// the solo over the middle part, and a wail over the end: [bar, step, note, length in steps]
const LEAD = [
    [8, 0, 76, 6], [8, 6, 79, 2], [8, 8, 83, 6], [8, 14, 82, 2], [9, 0, 81, 4], [9, 4, 79, 4], [9, 8, 77, 8],
    [10, 0, 76, 3], [10, 3, 77, 3], [10, 6, 79, 2], [10, 8, 83, 8], [11, 0, 84, 4], [11, 4, 83, 4], [11, 8, 79, 8],
    [12, 0, 88, 6], [12, 6, 86, 2], [12, 8, 83, 8], [13, 0, 82, 4], [13, 4, 83, 4], [13, 8, 79, 8],
    [14, 0, 77, 2], [14, 2, 79, 2], [14, 4, 81, 2], [14, 6, 82, 2], [14, 8, 83, 2], [14, 10, 84, 2], [14, 12, 86, 4], [15, 0, 88, 14],
    [18, 8, 83, 8], [19, 0, 82, 14], [22, 8, 88, 8], [23, 0, 89, 7], [23, 8, 87, 8],
];

// A plucked string (Karplus-Strong), added into `d`.
function string(d, note, vol, hold, bright) {
    const p = RATE / hz(note), size = Math.floor(p), ring = new Float32Array(size), part = p - size;
    let low = 0, prev = 0;
    for (let i = 0; i < size; i++) { low += ((Math.random() * 2 - 1) - low) * bright; ring[i] = low; }
    for (let i = 0, k = 0; i < d.length; i++) { const v = ring[k], out = v * (1 - part) + prev * part; prev = v; d[i] += out * vol; ring[k] = (out * 0.5 + ring[(k + 1) % size] * 0.5) * hold; k = (k + 1) % size; }
}
const chord = (ctx, note, secs, hold, bright) => { const b = ctx.createBuffer(1, Math.floor(secs * RATE), RATE), d = b.getChannelData(0); for (const [n, v] of [[0, 1], [7, 0.8], [12, 0.7]]) string(d, note + n, v, hold, bright); return b; };

export async function renderTheme() {
    const c = new OfflineAudioContext(2, Math.ceil((LENGTH + TAIL) * RATE), RATE);
    const noise = c.createBuffer(1, RATE, RATE), nd = noise.getChannelData(0);
    for (let i = 0; i < RATE; i++) nd[i] = Math.random() * 2 - 1;
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const filter = (type, f, q, to, db = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; };
    const crush = (k, to) => { const s = c.createWaveShaper(), v = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * k; v[i] = Math.tanh(x + 0.18) - Math.tanh(0.18); } s.curve = v; s.connect(to); return s; };
    const side = (p, to) => { const s = c.createStereoPanner(); s.pan.value = p; s.connect(to); return s; };
    const out = c.createDynamicsCompressor(); out.threshold.value = -15; out.ratio.value = 5; out.attack.value = 0.004; out.release.value = 0.12; out.connect(crush(1.1, gain(0.7, c.destination)));
    const hall = c.createConvolver(), ir = c.createBuffer(2, RATE * 1.4, RATE);
    for (const ch of [0, 1]) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.5; }
    hall.buffer = ir; hall.connect(gain(0.22, out));

    // an amp turned right up, and its cabinet
    const amp = (pan, vol, drive) => {
        const cab = filter('highpass', 85, 0.7, filter('lowpass', 3700, 0.8, side(pan, gain(vol, out))));
        const scoop = filter('peaking', 420, 0.8, filter('peaking', 1900, 0.9, cab, 2), 5);
        return filter('highpass', 95, 0.7, gain(drive, crush(9, scoop))); // tight at the bottom before the dirt
    };
    const left = amp(-0.8, 0.27, 2.6), right = amp(0.8, 0.27, 2.6), solo = amp(0.1, 0.2, 2.2);
    const soloHall = gain(0.35, hall);
    const bassAmp = filter('lowpass', 1100, 0.8, gain(0.2, out)), bassGrit = crush(3.5, bassAmp);

    const tone = (t, { from, to, dur, vol, type = 'sine', dest = out }) => { const o = c.createOscillator(), g = gain(0, dest); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.5); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); o.start(t); o.stop(t + dur); };
    const hiss = (t, { type, f, q = 0.8, dur, vol, dest = out }) => { const s = c.createBufferSource(), g = gain(0, dest); s.buffer = noise; s.loop = true; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(filter(type, f, q, g)); s.start(t, Math.random() * 0.5); s.stop(t + dur); };
    const kick = (t, v = 1) => { tone(t, { from: 190, to: 50, dur: 0.17, vol: 0.8 * v }); hiss(t, { type: 'bandpass', f: 3400, dur: 0.018, vol: 0.9 * v }); };
    const snare = (t) => { tone(t, { from: 260, to: 170, dur: 0.13, vol: 0.55, type: 'triangle' }); hiss(t, { type: 'highpass', f: 1500, dur: 0.19, vol: 0.6 }); hiss(t, { type: 'bandpass', f: 2200, dur: 0.16, vol: 0.7, dest: hall }); };
    const crash = (t, v = 0.3) => { hiss(t, { type: 'highpass', f: 4200, dur: 1.5, vol: v }); hiss(t, { type: 'bandpass', f: 7000, q: 2, dur: 0.9, vol: v }); };

    const cache = new Map(), take = (n, ring, k) => { const key = `${n}${ring}${k}`; if (!cache.has(key)) cache.set(key, ring ? chord(c, 40 + n, 1.1, 0.9985, 0.75) : chord(c, 40 + n, 0.3, 0.965, 0.6)); return cache.get(key); };
    for (let bar = 0; bar < BARS; bar++) {
        const t0 = bar * 16 * STEP, riff = SONG[bar][bar % 2].split(' '), slow = bar >= 16, last = bar % 8 === 7, at = (s) => t0 + s * STEP;
        riff.forEach((x, s) => {
            if (x === '.') return;
            const ring = x[0] === '^', n = +x.replace('^', '');
            let len = 1; while (s + len < 16 && riff[s + len] === '.') len++;
            const t = at(s), dur = (ring ? len : 0.8) * STEP;
            [left, right].forEach((dest, k) => { // two takes, never quite together
                const b = c.createBufferSource(), g = gain(0, dest), on = t + k * 0.004 + Math.random() * 0.003;
                b.buffer = take(n, ring, k); b.playbackRate.value = k ? 1.002 : 0.998; g.gain.setValueAtTime(ring ? 1 : 1.25, on); g.gain.setValueAtTime(ring ? 1 : 1.25, on + dur * 0.9); g.gain.linearRampToValueAtTime(0.0001, on + dur);
                b.connect(g); b.start(on); b.stop(on + dur + 0.02);
            });
            const o = c.createOscillator(), g = gain(0, bassGrit); o.type = 'sawtooth'; o.frequency.value = hz(40 + n); g.gain.setValueAtTime(0.7, t); g.gain.setValueAtTime(0.7, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(g); o.start(t); o.stop(t + dur);
            if (slow) kick(t); // the feet go with the guitars
        });
        if (!slow) {
            for (const s of bar < 8 ? [0, 1, 2, 5, 6, 8, 9, 10, 13, 14] : Array.from({ length: 16 }, (_, i) => i).filter((i) => i % 8 !== 4)) if (!(last && s > 9)) kick(at(s), s % 4 ? 0.72 : 1);
            snare(at(4)); if (!last) snare(at(12));
            for (let s = 0; s < 16; s += 2) hiss(at(s), { type: 'highpass', f: 7200, dur: s % 4 ? 0.05 : 0.1, vol: s % 4 ? 0.1 : 0.19 });
        } else { snare(at(8)); for (const s of [0, 4, 8, 12]) hiss(at(s), { type: 'bandpass', f: 5600, q: 1.4, dur: 0.4, vol: 0.3 }); }
        if (bar % 4 === 0 || slow && bar % 2 === 0) crash(at(0));
        if (last) for (let s = 10; s < 16; s++) { if (s % 2) snare(at(s)); tone(at(s), { from: 230 - (s - 10) * 22, to: 80, dur: 0.22, vol: 0.55 }); hiss(at(s), { type: 'bandpass', f: 1200, dur: 0.05, vol: 0.35 }); }
    }
    for (const [bar, s, note, len] of LEAD) {
        const secs = len * STEP, t = (bar * 16 + s) * STEP, b = c.createBuffer(1, Math.floor((secs + 0.1) * RATE), RATE), src = c.createBufferSource(), g = gain(0, solo), sway = c.createOscillator(), depth = gain(0, src.detune);
        string(b.getChannelData(0), note, 1, 0.9995, 0.9); string(b.getChannelData(0), note - 12, 0.35, 0.9992, 0.7);
        src.buffer = b; g.gain.setValueAtTime(1.6, t); g.gain.setValueAtTime(1.6, t + secs * 0.92); g.gain.linearRampToValueAtTime(0.0001, t + secs + 0.02);
        if (len >= 6) { src.detune.setValueAtTime(-150, t); src.detune.linearRampToValueAtTime(0, t + 0.09); } // bent up into the long ones
        sway.frequency.value = 6; depth.gain.setValueAtTime(0, t + 0.12); depth.gain.linearRampToValueAtTime(len >= 6 ? 38 : 10, t + 0.4);
        sway.connect(depth); sway.start(t); sway.stop(t + secs + 0.05);
        src.connect(g); g.connect(soloHall); src.start(t); src.stop(t + secs + 0.05);
    }
    const r = await c.startRendering(), n = Math.round(LENGTH * RATE), loop = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
    for (const ch of [0, 1]) { const from = r.getChannelData(ch), to = loop.getChannelData(ch); to.set(from.subarray(0, n)); for (let i = n; i < from.length; i++) to[i - n] += from[i]; } // the tail rings on into the next round
    return loop;
}

export class Music {
    constructor() { this.wanted = false; this.buffer = null; this.src = null; }
    async load(ctx) {
        if (FILE) return ctx.decodeAudioData(await (await fetch(FILE)).arrayBuffer());
        return renderTheme();
    }
    // Get the loop ready before it's needed.
    prepare() { if (!FILE) this.buffer ??= renderTheme().catch((e) => { console.error(e); return null; }); }
    // Call as often as you like; needs a running AudioContext (after a tap).
    play(ctx, out) {
        this.wanted = true;
        if (this.src) return;
        this.buffer ??= this.load(ctx).catch((e) => { console.error(e); return null; });
        this.buffer.then((b) => {
            if (!b || !this.wanted || this.src) return;
            const s = ctx.createBufferSource(), g = ctx.createGain();
            s.buffer = b; s.loop = true; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.8);
            s.connect(g).connect(out); s.start();
            this.src = { s, g, ctx };
        });
    }
    stop() {
        this.wanted = false;
        if (!this.src) return;
        const { s, g, ctx } = this.src, t = ctx.currentTime;
        g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.12); s.stop(t + 0.7);
        this.src = null;
    }
}
