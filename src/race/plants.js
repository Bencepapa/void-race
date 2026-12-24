// Plants the atlas doesn't have, drawn once from above: palms, cacti and a
// carcass. Same shape as the atlas ones: { canvas, radius }.
const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
function make(radius, paint) {
    const c = canvas(160), g = c.getContext('2d');
    g.translate(80, 80); g.scale(80, 80); g.lineCap = g.lineJoin = 'round';
    paint(g);
    return { canvas: c, radius };
}
function palm(k) {
    return make(3.4 + k * 0.5, (g) => {
        for (const [shade, len, off] of [['#1f4520', 0.98, 0.2], ['#35702b', 0.9, 0], ['#5c9a3c', 0.68, 0.33]]) for (let i = 0; i < 9; i++) {
            g.save(); g.rotate(off + (i / 9) * 6.283 + Math.sin(i * 5 + k) * 0.12);
            const l = len * (0.86 + 0.14 * Math.sin(i * 3.7 + k * 2));
            g.fillStyle = shade; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -0.17, l, 0.05); g.quadraticCurveTo(l * 0.5, 0.13, 0, 0); g.fill();
            g.strokeStyle = 'rgba(15,35,12,0.5)'; g.lineWidth = 0.016; g.beginPath();
            for (let x = 0.2; x < l * 0.9; x += 0.08) { g.moveTo(x, -0.01); g.lineTo(x + 0.05, -0.08); g.moveTo(x, 0.01); g.lineTo(x + 0.05, 0.08); }
            g.stroke(); g.restore();
        }
        g.fillStyle = '#6b4a24'; for (const a of [0, 2.1, 4.2]) { g.beginPath(); g.arc(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.06, 0, 7); g.fill(); }
    });
}
function cactus(k) {
    return make(1.7, (g) => {
        const lobe = (x, y, r) => {
            g.fillStyle = '#3f6b35'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
            g.strokeStyle = '#86a95a'; g.lineWidth = 0.035; g.beginPath();
            for (let i = 0; i < 10; i++) { const a = i * 0.628; g.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25); g.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); }
            g.stroke();
        };
        g.strokeStyle = '#4d7a3d'; g.lineWidth = 0.24; g.beginPath(); g.moveTo(-0.6, 0.1 * k); g.lineTo(0, 0); g.lineTo(0.6, -0.2); g.stroke();
        lobe(-0.66, 0.1 * k, 0.24); lobe(0.66, -0.2, 0.22); lobe(0, 0, 0.42);
        g.fillStyle = '#e06a7a'; g.beginPath(); g.arc(0.05, 0.05, 0.09, 0, 7); g.fill();
    });
}
function bones() {
    const p = make(3, (g) => {
        for (const [c, w, o] of [['rgba(70,45,20,0.45)', 0.085, 0.04], ['#efe6cf', 0.065, 0]]) {
            g.strokeStyle = g.fillStyle = c; g.lineWidth = w;
            g.beginPath(); g.moveTo(-0.85, o); g.quadraticCurveTo(0, 0.1 + o, 0.55, o);
            for (let i = 0; i < 6; i++) { const x = -0.5 + i * 0.17, l = 0.5 - Math.abs(i - 2.5) * 0.07; for (const s of [-1, 1]) { g.moveTo(x, 0.04 + o); g.quadraticCurveTo(x + 0.02, s * l * 0.8 + o, x + 0.17, s * l + o); } }
            g.stroke();
            g.beginPath(); g.ellipse(0.74, o, 0.2, 0.13, 0, 0, 7); g.fill();
        }
        g.fillStyle = '#4a3520'; for (const s of [-1, 1]) { g.beginPath(); g.arc(0.74, s * 0.06, 0.035, 0, 7); g.fill(); }
    });
    p.flat = true;
    return p;
}
// The really green ones of the atlas trees (some are in autumn colours).
export function greenOnly(list) {
    const green = list.filter((p) => {
        const d = p.canvas.getContext('2d').getImageData(0, 0, p.canvas.width, p.canvas.height).data;
        let r = 0, g = 0;
        for (let i = 0; i < d.length; i += 52) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; }
        return g > r * 1.08;
    });
    return green.length ? green : list;
}
export function makePlants() { return { palm: [0, 1, 2].map(palm), cactus: [1, -2, 3].map(cactus), bones: [bones()] }; }
