// Upgrades you can see. A car and everything bolted on to it is painted once
// into a picture, for each mix of levels, and used in the garage and the race.
// Car frame: metres, front = +x, halves l and w.
const PX = 56, MX = 2, MY = 0.8;
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
const both = (f) => { f(1); f(-1); };
const steel = (g, y0, y1, dark = 0) => { const s = g.createLinearGradient(0, y0, 0, y1), t = (v) => `rgb(${v - dark},${v - 6 - dark},${v - 16 - dark})`; s.addColorStop(0, t(170)); s.addColorStop(0.5, t(122)); s.addColorStop(1, t(78)); return s; };
function poly(g, pts, fill, line = '#17120e', width = 0.06) { g.beginPath(); pts.forEach((p) => g.lineTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(); } }
const rivets = (g, pts) => { for (const [x, y] of pts) { g.fillStyle = '#1b1612'; g.beginPath(); g.arc(x + 0.015, y + 0.02, 0.055, 0, 7); g.fill(); g.fillStyle = '#d6cab2'; g.beginPath(); g.arc(x, y, 0.036, 0, 7); g.fill(); } };
// A bolted sheet with rust along its lower edge
function sheet(g, x0, x1, y0, y1) {
    const a = Math.min(y0, y1), b = Math.max(y0, y1), c = Math.min(0.12, (b - a) / 3);
    poly(g, [[x0 + c, a], [x1 - c, a], [x1, a + c], [x1, b - c], [x1 - c, b], [x0 + c, b], [x0, b - c], [x0, a + c]], steel(g, a, b));
    g.fillStyle = 'rgba(134,66,26,0.42)'; for (let i = 0; i < 4; i++) { const x = x0 + (x1 - x0) * (0.14 + i * 0.24); g.beginPath(); g.ellipse(x, i % 2 ? a + c : b - c, 0.13, 0.06, 0, 0, 7); g.fill(); }
    rivets(g, [[x0 + 0.13, a + 0.11], [x1 - 0.13, a + 0.11], [x0 + 0.13, b - 0.11], [x1 - 0.13, b - 0.11]]);
}
const spike = (g, x, y, len, half, tip = '#e9e2d2') => { const s = g.createLinearGradient(x, 0, x + len, 0); s.addColorStop(0, '#6e675c'); s.addColorStop(0.65, '#c3bbab'); s.addColorStop(1, tip); poly(g, [[x, y - half], [x + len, y], [x, y + half]], s, '#17120e', 0.05); };

const PARTS = {
    // ---------- under the body ----------
    tyres(g, l, w, n) {
        const out = [0, 0.13, 0.25, 0.36][n], len = [0, 0.86, 0.98, 1.1][n];
        for (const x of [l * 0.6, -l * 0.58]) both((s) => {
            const y = s * (w + out), y0 = Math.min(y, y - s * 0.7);
            g.fillStyle = '#141212'; g.beginPath(); g.roundRect(x - len / 2, y0, len, 0.7, 0.13); g.fill();
            g.strokeStyle = '#3b3733'; g.lineWidth = 0.06; g.beginPath();
            for (let k = -len / 2 + 0.1; k < len / 2; k += 0.14) { g.moveTo(x + k, y); g.lineTo(x + k + 0.07, y - s * 0.3); } g.stroke();
            if (n >= 2) { g.fillStyle = '#050505'; for (let k = -len / 2 + 0.08; k < len / 2 - 0.05; k += 0.24) g.fillRect(x + k, s > 0 ? y - 0.02 : y - 0.07, 0.13, 0.09); }
            if (n === 3) { g.save(); g.translate(x, y - s * 0.06); g.rotate((s * Math.PI) / 2); spike(g, 0, 0, 0.42, 0.13); g.restore(); }
        });
    },
    ram(g, l, w, n) {
        if (n === 1) { // a tube bar
            g.lineCap = 'round';
            for (const [color, width] of [['#17120e', 0.28], ['#a59d8f', 0.17]]) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(l - 0.3, -w * 0.84); g.lineTo(l + 0.3, -w * 0.68); g.lineTo(l + 0.3, w * 0.68); g.lineTo(l - 0.3, w * 0.84); for (const y of [-0.34, 0.34]) { g.moveTo(l - 0.2, y * w); g.lineTo(l + 0.3, y * w); } g.stroke(); }
        } else if (n === 2) { // a plate with teeth
            for (let i = -2; i <= 2; i++) spike(g, l + 0.24, i * w * 0.4, 0.62 - Math.abs(i) * 0.05, 0.17);
            poly(g, [[l - 0.35, -w * 0.96], [l + 0.18, -w * 1.06], [l + 0.34, -w * 0.9], [l + 0.34, w * 0.9], [l + 0.18, w * 1.06], [l - 0.35, w * 0.96]], steel(g, -w, w));
            rivets(g, [-0.8, -0.4, 0, 0.4, 0.8].map((k) => [l + 0.12, k * w]));
        } else { // a plough
            both((s) => { g.save(); g.translate(l + 0.1, s * w * 1.12); g.rotate(s * 0.55); spike(g, 0, 0, 0.8, 0.17, '#b3261a'); g.restore(); });
            for (const [y, k] of [[-0.72, 0.62], [-0.38, 0.95], [0, 1.25], [0.38, 0.95], [0.72, 0.62]]) spike(g, l + 0.9 - Math.abs(y) * 0.85, y * w, k * 0.75, 0.16, '#b3261a');
            poly(g, [[l - 0.4, -w * 1.02], [l + 0.1, -w * 1.2], [l + 1.02, 0], [l + 0.1, w * 1.2], [l - 0.4, w * 1.02]], steel(g, -w * 1.2, w * 1.2));
            g.save(); g.beginPath(); g.moveTo(l - 0.02, -w * 1.14); g.lineTo(l + 0.14, -w * 1.14); g.lineTo(l + 1, 0); g.lineTo(l + 0.14, w * 1.14); g.lineTo(l - 0.02, w * 1.14); g.lineTo(l + 0.62, 0); g.closePath(); g.clip();
            g.fillStyle = '#e8a92a'; g.fillRect(l - 0.5, -w * 1.3, 2, w * 2.6); g.fillStyle = '#17120e'; for (let y = -w * 1.4; y < w * 1.4; y += 0.42) poly(g, [[l - 0.3, y], [l + 1.3, y + 0.45], [l + 1.3, y + 0.66], [l - 0.3, y + 0.21]], '#17120e', null); g.restore();
            rivets(g, [[l - 0.14, -w * 0.78], [l - 0.14, w * 0.78], [l + 0.12, 0], [l - 0.1, -w * 0.38], [l - 0.1, w * 0.38]]);
        }
    },
    // ---------- on the body ----------
    armour(g, l, w, n) {
        both((s) => { const y = s * w * 1.09, d = s * (n === 3 ? 0.42 : 0.3); sheet(g, -l * 0.36, l * 0.02, y, y - d); sheet(g, l * 0.04, l * 0.36, y, y - d); });
        if (n >= 2) {
            sheet(g, l * 0.52, l * 0.92, -w * 0.62, -w * 0.08); sheet(g, l * 0.52, l * 0.92, w * 0.08, w * 0.62); // bonnet
            sheet(g, -l * 0.94, -l * 0.7, -w * 0.66, w * 0.66);
            for (const [color, width] of [['#17120e', 0.15], ['#8f877a', 0.08]]) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(l * 0.2, i * w * 0.25); g.lineTo(l * 0.46, i * w * 0.29); } g.stroke(); } // bars over the windscreen
        }
        if (n === 3) {
            both((s) => { for (let i = 0; i < 5; i++) { g.save(); g.translate(-l * 0.31 + i * l * 0.15, s * w * 1.08); g.rotate((s * Math.PI) / 2); spike(g, 0, 0, 0.36, 0.13); g.restore(); } });
            sheet(g, -l * 0.34, l * 0.14, -w * 0.58, w * 0.58);
            for (const [color, width] of [['#17120e', 0.22], ['#b0a797', 0.12]]) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); both((s) => { g.moveTo(-l * 0.52, s * w * 0.72); g.lineTo(l * 0.22, s * w * 0.72); }); for (const x of [-l * 0.52, l * 0.22]) { g.moveTo(x, -w * 0.72); g.lineTo(x, w * 0.72); } g.stroke(); } // roof cage
        }
    },
    engine(g, l, w, n) {
        const x = l * 0.7;
        if (n === 3) both((s) => { for (let i = 0; i < 4; i++) { const u = l * 0.46 + i * l * 0.115; for (const [color, width] of [['#17120e', 0.22], ['#b9835a', 0.13]]) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.moveTo(u, s * w * 0.5); g.quadraticCurveTo(u - 0.05, s * w * 0.95, u - 0.36, s * w * 1.16); g.stroke(); } g.fillStyle = '#090706'; g.beginPath(); g.arc(u - 0.38, s * w * 1.17, 0.07, 0, 7); g.fill(); } });
        if (n === 1) { poly(g, [[x - 0.45, -0.34], [x + 0.3, -0.42], [x + 0.42, 0], [x + 0.3, 0.42], [x - 0.45, 0.34]], '#2b2622'); g.fillStyle = '#080605'; g.fillRect(x + 0.14, -0.3, 0.16, 0.6); return; }
        // a blower standing out of the bonnet
        g.fillStyle = '#14100d'; g.beginPath(); g.roundRect(x - 0.62, -0.56, 1.3, 1.12, 0.12); g.fill();
        both((s) => { g.fillStyle = '#c0392b'; g.fillRect(x - 0.5, s > 0 ? 0.32 : -0.52, 0.98, 0.2); });
        g.fillStyle = steel(g, -0.36, 0.36); g.beginPath(); g.roundRect(x - 0.44, -0.33, 0.86, 0.66, 0.08); g.fill(); g.strokeStyle = '#17120e'; g.lineWidth = 0.05; g.stroke();
        g.beginPath(); for (let u = x - 0.32; u < x + 0.36; u += 0.13) { g.moveTo(u, -0.3); g.lineTo(u, 0.3); } g.stroke();
        g.fillStyle = '#0a0807'; g.beginPath(); g.roundRect(x + 0.44, -0.38, 0.2, 0.76, 0.06); g.fill();
        for (const y of [-0.16, 0.16]) { g.fillStyle = '#0a0807'; g.beginPath(); g.arc(x - 0.08, y, 0.14, 0, 7); g.fill(); g.strokeStyle = '#d9b24a'; g.lineWidth = 0.05; g.stroke(); }
    },
    guns(g, l, w, n) {
        both((s) => {
            const y = s * w * 0.6, x = l * 0.28;
            if (n >= 2) { g.fillStyle = '#4b5136'; g.strokeStyle = '#17120e'; g.lineWidth = 0.05; g.beginPath(); g.roundRect(x - 0.62, y - 0.25, 0.55, 0.5, 0.06); g.fill(); g.stroke(); g.fillStyle = '#d9b24a'; for (let k = 0; k < 4; k++) g.fillRect(x - 0.08 + k * 0.08, y - s * 0.24 - 0.05, 0.05, 0.12); }
            g.fillStyle = '#211d1a'; g.beginPath(); g.roundRect(x - 0.05, y - (n >= 2 ? 0.26 : 0.2), 0.85, n >= 2 ? 0.52 : 0.4, 0.07); g.fill();
            const tip = l + [0.02, 0.2, 0.3, 0.5][n], tube = (dy, t) => { g.fillStyle = '#17120e'; g.fillRect(x + 0.7, y + dy - t / 2 - 0.03, tip - x - 0.7, t + 0.06); g.fillStyle = '#6a645b'; g.fillRect(x + 0.7, y + dy - t / 2, tip - x - 0.75, t); };
            if (n < 2) { tube(0, 0.13); if (n) { g.fillStyle = '#2c2723'; g.fillRect(tip - 0.32, y - 0.13, 0.32, 0.26); } }
            else if (n === 2) { tube(-0.13, 0.12); tube(0.13, 0.12); }
            else { // a rotary gun
                for (const d of [-0.18, -0.06, 0.06, 0.18]) tube(d, 0.075);
                for (const u of [0.35, 0.72, 0.97]) { g.fillStyle = '#2c2723'; g.fillRect(x + 0.7 + (tip - x - 0.7) * u - 0.1, y - 0.28, 0.12, 0.56); }
                g.fillStyle = '#c0392b'; g.fillRect(x + 0.08, y - 0.26, 0.1, 0.52);
            }
        });
    },
};

const made = new Map();
// -> a model for drawSprite, with the size to draw it at: { image, box, front, length, width }
export function dressed(art, def, up = {}, burnt = false) {
    const lv = (k) => Math.min(3, up[k] ?? 0), key = `${def.id}:${['tyres', 'ram', 'armour', 'engine', 'guns'].map(lv).join('')}${burnt ? 'x' : ''}`;
    if (made.has(key)) return made.get(key);
    const l = def.length / 2, w = def.width / 2, length = def.length + MX * 2, width = def.width + MY * 2, c = canvasOf(width * PX, length * PX), g = c.getContext('2d'), src = art.cars[def.id].live;
    g.translate(c.width / 2, c.height / 2); g.scale(PX, PX); g.rotate(-Math.PI / 2);
    g.imageSmoothingQuality = 'high';
    if (lv('tyres')) PARTS.tyres(g, l, w, lv('tyres'));
    if (lv('ram')) PARTS.ram(g, l, w, lv('ram'));
    g.save(); g.rotate(Math.PI / 2); const body = (w * 2) / 0.92; g.drawImage(src.image, -body / 2, -l, body, l * 2); g.restore();
    if (lv('armour')) PARTS.armour(g, l, w, lv('armour'));
    if (lv('engine')) PARTS.engine(g, l, w, lv('engine'));
    PARTS.guns(g, l, w, lv('guns'));
    if (burnt) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(14,11,10,0.8)'; g.fillRect(0, 0, c.width, c.height); }
    const model = { image: c, box: { x: 0, y: 0, w: c.width, h: c.height }, front: { x: 0, y: -1 }, length, width };
    made.set(key, model);
    return model;
}
