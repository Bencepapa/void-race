// What a place looks like and what stands beside its roads. Colours for the
// renderer, and `scatter` for the track builder: it picks one big thing for a
// spot. No drawing in here.
//
//   lamps    colours and radius of the lights along the road (every third gets the second colour)
//   plants   [chance near the road, kinds]; 'tree', 'green', 'bush' and 'bare' come from
//            the plant atlas, the others from plants.js
//   film     a wash over the tarmac (sand, mud, soot)
const pickOf = (r, a) => a[Math.floor(r() * a.length)];

// Wrecked cars thrown on a heap (or stacked neatly): where each one lies.
function heap(r, hl, hw) {
    const cars = [], put = (n, k, h) => { for (let i = 0; i < n; i++) cars.push({ u: (r() * 2 - 1) * (hl - 1.6) * k, v: (r() * 2 - 1) * (hw - 1.2) * k, h, rot: r() * 6.28, i: Math.floor(r() * 1000) }); };
    put(Math.round((hl * hw) / 4.2), 1, 0.3); put(Math.round((hl * hw) / 8), 0.62, 1.7); put(2, 0.25, 3);
    return cars;
}
const stack = (r, n) => Array.from({ length: n }, (_, k) => ({ u: (r() - 0.5) * 0.4, v: (r() - 0.5) * 0.3, h: 0.2 + k * 1.25, rot: (r() - 0.5) * 0.16 + (r() < 0.5 ? Math.PI : 0), i: Math.floor(r() * 1000) }));
function rock(r, colors, big = 1) {
    const hl = (3 + r() * 7) * big, hw = (3 + r() * 5) * big, outline = [];
    for (let k = 0; k < 9; k++) { const t = (k / 9) * 6.283, f = 0.86 + r() * 0.2; outline.push([Math.cos(t) * hl * f * 1.05, Math.sin(t) * hw * f * 1.05]); }
    return { kind: 'rock', hl: hl * 0.93, hw: hw * 0.93, turn: r() * 0.6 - 0.3, extra: { tall: 4 + r() * 10, color: pickOf(r, colors), outline } };
}
const CONTAINERS = ['#8c3b2e', '#2f5d7c', '#4d6b3c', '#a9772b', '#6b6f75', '#7a3f5c', '#c4bfb2'];
const container = (r, high = 3) => ({ kind: 'container', hl: 6.1, hw: 2.45, extra: { tall: 2.6 * (1 + Math.floor(r() * high)), color: pickOf(r, CONTAINERS) } });

export const THEMES = {
    docks: { ground: '#5a5c58', specks: ['#66685f', '#4f524f', '#6f6b5e', '#474b4a'], bank: '#8b8b86', water: '#1d4a5c', wave: '#5f97a6', dirt: '#6d5a43', dust: '#9a927f', lamps: [['#ffb45e', '#9fd0ff'], 27] },
    canyon: { ground: '#b67a4c', specks: ['#c48a5a', '#a86b40', '#cf9a68', '#96603a'], bank: '#7f4c2e', water: '#2f7f86', wave: '#9fd6cf', dirt: '#9a5f38', dust: '#d29a6c', lamps: [['#ff9a4a', '#ff9a4a'], 20] },
    junk: {
        ground: '#6b5c4b', specks: ['#7d6a52', '#54493d', '#8a5a3a', '#494540'], bank: '#4a4238', water: '#4d6b2a', wave: '#a5c84a', dirt: '#77603f', dust: '#a58c6b', film: 'rgba(96,66,38,0.22)',
        lamps: [['#ffb45e', '#ff7f4a'], 25], plants: [0.1, ['bare', 'bush']], every: 8.5,
        scatter(r) {
            const k = r();
            if (k < 0.5) { const hl = 5 + r() * 4, hw = 3.6 + r() * 2.4; return { kind: 'heap', hl: hl * 0.92, hw: hw * 0.92, turn: r() * 0.5 - 0.25, extra: { tall: 4.2, color: '#5b4636', cars: heap(r, hl, hw) } }; }
            if (k < 0.86) { const n = 1 + Math.floor(r() * 4); return { kind: 'heap', hl: 2.4, hw: 1.15, turn: Math.PI / 2 * Math.floor(r() * 2), extra: { tall: 1.25 * n, color: '#5b4636', cars: stack(r, n) } }; }
            return { kind: 'house', hl: 6 + r() * 4, hw: 4 + r() * 2, extra: { tall: 5 + r() * 3, color: pickOf(r, ['#6e4a35', '#59544c', '#7a5a3a']), lit: r() < 0.5 } };
        },
    },
    harbour: {
        ground: '#62676a', specks: ['#6f7475', '#565b5e', '#7a776c', '#4c5256'], bank: '#9a9a92', water: '#123f5a', wave: '#5d9cb8', dirt: '#74685a', dust: '#a29d90',
        lamps: [['#ffd9a0', '#9fd0ff'], 27], plants: [0.03, ['bush']], every: 9, square: true,
        scatter(r) {
            if (r() < 0.82) return container(r, 4);
            if (r() < 0.5) return { kind: 'tank', hl: 6.2, hw: 6.2, round: true, extra: { tall: 7, color: '#c9c5b8' } };
            return { kind: 'house', hl: 8 + r() * 6, hw: 6 + r() * 3, extra: { tall: 7 + r() * 4, color: pickOf(r, ['#4c5b66', '#6a5a4c', '#58616a']), lit: true } };
        },
    },
    desert: {
        ground: '#d9b577', specks: ['#e4c48a', '#c9a262', '#efd6a3', '#bd935a'], bank: '#a87d47', water: '#3f8f93', wave: '#b9e2da', dirt: '#c0935a', dust: '#ecd09a', film: 'rgba(214,170,100,0.3)',
        lamps: [['#ff9a4a', '#ffb870'], 20], plants: [0.3, ['cactus', 'cactus', 'bones', 'bare']], every: 11,
        scatter: (r) => rock(r, ['#c98a50', '#b8763f', '#d79c62', '#a9683a'], r() < 0.3 ? 1.5 : 1),
    },
    jungle: {
        ground: '#3f5a2c', specks: ['#4c6b33', '#344c25', '#5a7a3a', '#2c4020'], bank: '#5b4a2c', water: '#3a6b52', wave: '#8fc7a0', dirt: '#6b4d2e', dust: '#8d7a55', film: 'rgba(80,62,30,0.3)',
        lamps: [['#ffb45e', '#a4ff9a'], 20], plants: [1, ['green', 'green', 'green', 'palm', 'palm']], every: 16, dense: 5200,
        scatter(r) {
            if (r() < 0.4) { const s = 3.5 + r() * 4; return { kind: 'ruin', hl: s, hw: s, extra: { tall: 3 + r() * 4, color: pickOf(r, ['#7d8068', '#6f745f', '#8a8468']) } }; }
            return rock(r, ['#5c6350', '#4e5747', '#6a6a55'], 0.7);
        },
    },
    oil: {
        ground: '#85694a', specks: ['#957757', '#71583d', '#3a2f26', '#a08360'], bank: '#4a3827', water: '#14110f', wave: '#5a4a5e', dirt: '#6f5235', dust: '#b3946b', film: 'rgba(40,28,18,0.25)', liquid: 'Olajtóba',
        lamps: [['#ffd08a', '#ff8a3a'], 25], plants: [0.12, ['bare', 'cactus']], every: 11,
        scatter(r) {
            const k = r();
            if (k < 0.36) return { kind: 'pump', hl: 4.2, hw: 1.5, extra: { tall: 3.4, color: pickOf(r, ['#b5452f', '#c9952b', '#3f5f6e']), phase: r() * 6.28 } };
            if (k < 0.66) { const s = 4.5 + r() * 4.5; return { kind: 'tank', hl: s * 0.92, hw: s * 0.92, round: true, extra: { tall: 5 + r() * 4, color: pickOf(r, ['#c9c0ac', '#a8a294', '#8a5a3f']) } }; }
            if (k < 0.8) return { kind: 'derrick', hl: 2.3, hw: 2.3, extra: { tall: 13, color: '#4b443b' } };
            if (k < 0.88) return { kind: 'flare', hl: 0.7, hw: 0.7, extra: { tall: 7, color: '#5a5148' } };
            return container(r, 2);
        },
    },
    // ash-grey snow over everything that was hit
    winter: {
        ground: '#c6cdd1', specks: ['#d6dcdf', '#b3bcc2', '#e4e8ea', '#a4aeb5'], bank: '#5d574f', water: '#5f8a2e', wave: '#d4f56a', dirt: '#87898a', dust: '#dfe7ec', film: 'rgba(196,208,218,0.42)',
        lamps: [['#ffd9a0', '#a8ff6a'], 24], plants: [0.34, ['bare']], every: 10, snow: true, pits: 70, day: '#dfe5ec', liquid: 'Sugárzó vízbe',
        scatter(r) {
            const k = r();
            if (k < 0.2) return { kind: 'panzer', hl: 3.6, hw: 2.05, turn: r() * 6.28, extra: { tall: 1.9, color: pickOf(r, ['#4d5446', '#5a5548', '#454a4e']), gun: r() * 2.4 - 1.2 } };
            if (k < 0.62) return { kind: 'shell', hl: 5 + r() * 5, hw: 4 + r() * 3, turn: r() * 0.3 - 0.15, extra: { tall: 2.5 + r() * 5, color: pickOf(r, ['#6f6a66', '#7b6a60', '#5f6469', '#80746a']), broken: r() * 100 } };
            if (k < 0.7) return { kind: 'warhead', hl: 2.5, hw: 0.95, turn: r() * 6.28, extra: { tall: 1.7, color: '#56603f' } };
            return rock(r, ['#8d979e', '#9aa4aa', '#7f888f'], 0.8);
        },
    },
    city: {
        ground: '#4b4d50', specks: ['#54565a', '#424448', '#5d5c58', '#3c3e42'], bank: '#8d8c86', water: '#1b4452', wave: '#5a93a0', dirt: '#5e5140', dust: '#8f8a80', walk: '#7b7a76',
        lamps: [['#ffcf8a', '#ff5fae'], 25], plants: [0.1, ['green', 'bare']], every: 9, row: 5.5, square: true,
        scatter(r) {
            const hl = 7 + r() * 7;
            return { kind: 'house', hl, hw: 6 + r() * 4, extra: { tall: 8 + r() * r() * 22, color: pickOf(r, ['#5b5552', '#6a5a50', '#4c5560', '#6f6b62', '#7a5548', '#505a55']), lit: r() < 0.75 } };
        },
    },
};
