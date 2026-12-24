// Halálfutam: the garage menu, the race loop, controls, HUD and results.
import { loadFlora } from '../sprites.js';
import { CARS, UPGRADES, UPGRADE_COST, GEAR, KIT_SLOTS } from './cars.js';
import { TRACKS } from './tracks.js';
import { THEMES } from './themes.js';
import { buildTrack } from './track.js';
import { Race } from './sim.js';
import { RaceView, SKIES, loadCarSprites, loadAsphalt, drawIcon } from './render.js';
import { TouchDriver } from './assist.js';
import { makePlants, greenOnly } from './plants.js';
import { RaceAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const DT = 1 / 120;
const SAVE_KEY = 'void-race';
const PRIZES = [1000, 600, 400, 250, 150, 100], KILL_PRIZE = 200, LAP_PRIZE = 200, LAST_PRIZE = 500;
const SKILLS = { easy: { name: 'Kezdő', skill: 0.72 }, normal: { name: 'Kemény', skill: 0.88 }, hard: { name: 'Halálos', skill: 1.02 } };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const clock = (t) => (t == null ? '–:––.––' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);
const money = (n) => `${n.toLocaleString('hu-HU')} kr`;

// ---------- saved garage ----------
const save = { credits: 600, car: 'wolf', track: 'docks', light: null, laps: 3, skill: 'normal', kit: { rocket: 1, mine: 1, oil: 1, nitro: 1 }, up: {}, best: {}, muted: false, stick: 'point' };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) ?? {}); } catch { /* first visit, or storage is off */ }
if (!CARS.some((c) => c.id === save.car)) save.car = 'wolf';
if (!TRACKS.some((t) => t.id === save.track)) save.track = 'docks';
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* not fatal */ } };
const upsOf = (id) => (save.up[id] ??= {});

const art = {}, audio = new RaceAudio();
audio.muted = save.muted;
let race = null, view = null, state = 'menu', acc = 0, last = 0, overFor = 0, lastBeep = 9;

// ---------- menu ----------
function radioCards(box, name, options, value, onPick) {
    box.replaceChildren(...options.map((o) => {
        const label = el('label', 'card'), input = el('input');
        input.type = 'radio'; input.name = name; input.value = o.id; input.checked = o.id === value;
        input.addEventListener('change', () => onPick(o.id));
        label.append(input, ...o.content);
        return label;
    }));
}
function trackMap(def, size = 150) {
    const T = (def.preview ??= buildTrack(def, { mapOnly: true })), c = el('canvas'), k = 2;
    c.width = size * k; c.height = size * 0.62 * k;
    paintMap(c.getContext('2d'), T, c.width, c.height, 5 * k * 0.6);
    return c;
}
function mapFit(T, w, h, pad) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of T.paths) for (const q of p.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const s = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0));
    return (p) => [w / 2 + (p.x - (x0 + x1) / 2) * s, h / 2 - (p.y - (y0 + y1) / 2) * s];
}
function paintMap(g, T, w, h, line) {
    const at = mapFit(T, w, h, line * 2.5);
    g.lineJoin = g.lineCap = 'round';
    for (const p of [...T.branches, T.main]) {
        g.beginPath();
        p.pts.forEach((q) => g.lineTo(...at(q)));
        if (p.closed) g.closePath();
        g.lineWidth = p === T.main ? line : line * 0.6;
        g.strokeStyle = p === T.main ? '#efe6d3' : '#ff9d2e';
        g.stroke();
    }
    const [x, y] = at(T.main.at(0));
    g.fillStyle = '#d8342b'; g.beginPath(); g.arc(x, y, line * 1.1, 0, 7); g.fill();
    return at;
}
function icon(type, size = 22) {
    const c = el('canvas', 'icon');
    c.width = c.height = size * 2; c.style.width = c.style.height = size + 'px';
    c.setAttribute('aria-hidden', 'true');
    const g = c.getContext('2d');
    g.translate(size, size); g.scale(size * 0.86, -size * 0.86); g.fillStyle = GEAR[type].color;
    drawIcon(g, type);
    return c;
}
function carPicture(car, scale = 26) {
    const src = art.cars[car.id].live.image, c = el('canvas', 'pic');
    c.width = car.width * scale; c.height = car.length * scale;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    c.style.width = c.width / 2 + 'px';
    return c;
}

function drawMenu() {
    $('credits').textContent = money(save.credits);
    radioCards($('tracks'), 'track', TRACKS.map((t) => ({ id: t.id, content: [trackMap(t), el('strong', '', t.name), el('span', 'sub', t.blurb)] })), save.track, (id) => { save.track = id; save.light = null; store(); drawOptions(); });
    radioCards($('cars'), 'car', CARS.map((c) => ({ id: c.id, content: [carPicture(c), el('strong', '', c.name)] })), save.car, (id) => { save.car = id; store(); drawGarage(); });
    drawOptions(); drawGarage(); drawKit();
}
function pills(box, name, options, value, onPick) {
    radioCards(box, name, options.map(([id, text]) => ({ id: String(id), content: [el('span', '', text)] })), String(value), onPick);
}
function drawOptions() {
    const def = TRACKS.find((t) => t.id === save.track);
    pills($('light'), 'light', Object.entries(SKIES).map(([id, s]) => [id, s.name]), save.light ?? def.light, (v) => { save.light = v; store(); });
    pills($('laps'), 'laps', [[1, '1'], [3, '3'], [5, '5']], save.laps, (v) => { save.laps = +v; store(); });
    pills($('skill'), 'skill', Object.entries(SKILLS).map(([id, s]) => [id, s.name]), save.skill, (v) => { save.skill = v; store(); });
    drawStickMode();
    $('best').textContent = `Legjobb köröd itt: ${clock(save.best[save.track])}`;
}
const STICKS = {
    point: ['Amerre tolod', 'A kocsi arra fordul, amerre a kart tolod a képernyőn. Magától gyorsít, és az éles kanyar előtt lassít.'],
    wheel: ['Balra / jobbra', 'A kar kormányként működik. A kocsi magától gyorsít, és az éles kanyar előtt lassít.'],
};
function drawStickMode() {
    if (!STICKS[save.stick]) save.stick = 'point';
    $('stick-about').textContent = STICKS[save.stick][1];
    pills($('stick-mode'), 'stick', Object.entries(STICKS).map(([id, [name]]) => [id, name]), save.stick, (v) => { save.stick = v; $('stick-about').textContent = STICKS[v][1]; store(); });
}
function drawGarage() {
    const c = CARS.find((x) => x.id === save.car), up = upsOf(c.id), lv = (k) => up[k] ?? 0;
    $('car-name').textContent = c.name; $('car-about').textContent = c.about;
    const bars = [
        ['Végsebesség', (c.top * (1 + lv('engine') * UPGRADES.engine.per) - 34) / 24, `${Math.round(c.top * (1 + lv('engine') * UPGRADES.engine.per) * 3.6)} km/h`],
        ['Tapadás', (c.grip * (1 + lv('tyres') * UPGRADES.tyres.per) - 7) / 10, null],
        ['Életerő', (c.hp * (1 + lv('armour') * UPGRADES.armour.per)) / 300, Math.round(c.hp * (1 + lv('armour') * UPGRADES.armour.per))],
        ['Tömeg', c.mass / 3200, `${(c.mass / 1000).toLocaleString('hu-HU')} t`],
    ];
    $('stats').replaceChildren(...bars.map(([name, v, text]) => {
        const row = el('div', 'stat'), bar = el('div', 'bar'), fill = el('i');
        fill.style.width = `${Math.max(4, Math.min(100, v * 100))}%`;
        bar.append(fill);
        row.append(el('span', '', name), bar, el('b', '', text ?? ''));
        return row;
    }));
    $('upgrades').replaceChildren(...Object.entries(UPGRADES).map(([k, u]) => {
        const row = el('div', 'up'), text = el('div'), level = lv(k), cost = UPGRADE_COST[level], b = el('button', 'buy', cost ? money(cost) : 'Max');
        text.append(el('strong', '', `${u.name} ${'●'.repeat(level)}${'○'.repeat(3 - level)}`), el('span', 'sub', u.about));
        b.type = 'button'; b.disabled = !cost || save.credits < cost;
        b.setAttribute('aria-label', cost ? `${u.name} fejlesztése, ${money(cost)}` : `${u.name}: a legmagasabb szinten`);
        b.addEventListener('click', () => {
            save.credits -= cost; up[k] = level + 1; store();
            $('credits').textContent = money(save.credits);
            drawGarage();
            $('upgrades').children[Object.keys(UPGRADES).indexOf(k)].querySelector('button').focus();
        });
        row.append(text, b);
        return row;
    }));
}
function drawKit() {
    const kinds = Object.keys(GEAR).filter((k) => GEAR[k].kit), used = () => kinds.reduce((n, k) => n + (save.kit[k] ?? 0), 0);
    const refresh = () => {
        $('slots').textContent = `${used()} / ${KIT_SLOTS} hely`;
        for (const k of kinds) { const r = rows[k]; r.n.textContent = save.kit[k] ?? 0; r.less.disabled = !save.kit[k]; r.more.disabled = used() >= KIT_SLOTS; }
        store();
    };
    const rows = {};
    $('kit').replaceChildren(...kinds.map((k) => {
        const row = el('div', 'kit-row'), less = el('button', 'step', '−'), more = el('button', 'step', '+'), n = el('output');
        less.type = more.type = 'button';
        less.setAttribute('aria-label', `${GEAR[k].name}: kevesebb`); more.setAttribute('aria-label', `${GEAR[k].name}: több`);
        less.addEventListener('click', () => { save.kit[k]--; refresh(); });
        more.addEventListener('click', () => { save.kit[k] = (save.kit[k] ?? 0) + 1; refresh(); });
        row.append(icon(k), el('span', '', GEAR[k].name + (GEAR[k].kit > 1 ? ` +${GEAR[k].kit}` : '')), less, n, more);
        rows[k] = { less, more, n };
        return row;
    }));
    refresh();
}

// ---------- controls ----------
const held = new Set(), touch = new Set();
const KEYS = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Space: 'gun', KeyE: 'rocket', KeyF: 'mine', KeyQ: 'oil', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyC: 'hand',
};
addEventListener('keydown', (e) => {
    if (state === 'menu' || state === 'results') return;
    if (e.code === 'Escape' && state === 'paused') return; // the dialog closes itself
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) pause(state === 'race'); e.preventDefault(); return; }
    if (state !== 'race') return;
    if (e.code === 'KeyR' && !e.repeat) rescue();
    if (e.code === 'KeyM' && !e.repeat) mute();
    if (KEYS[e.code]) { held.add(KEYS[e.code]); e.preventDefault(); }
});
addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
addEventListener('blur', () => { held.clear(); letGo(); if (state === 'race') pause(true); });
function rescue() { const me = race?.player; if (state === 'race' && race.t > 0 && me && !me.dead && !me.finished) race.rescue(me); }
$('rescue').addEventListener('click', rescue);

// Buttons: the thumb may slide between those you hold down (fire, nitro, brake).
const buttons = new Map([...document.querySelectorAll('[data-act]')].map((b) => [b.dataset.act, b])), fingers = new Map();
const HOLD = ['gun', 'nitro', 'down'];
function press(id, act) {
    if (act) fingers.set(id, act); else fingers.delete(id);
    touch.clear();
    for (const a of fingers.values()) touch.add(a);
    for (const [a, b] of buttons) b.classList.toggle('on', touch.has(a));
}
for (const [act, b] of buttons) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(e.pointerId, act); });
    b.addEventListener('pointermove', (e) => {
        const now = fingers.get(e.pointerId);
        if (!HOLD.includes(now)) return;
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-act]')?.dataset.act;
        if (over !== now && HOLD.includes(over)) press(e.pointerId, over);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, (e) => press(e.pointerId, null));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
}
// Stick: appears where the thumb lands and follows if it wanders too far.
const stick = { x: 0, y: 0, id: null, cx: 0, cy: 0 }, REACH = 48;
let pilot = null;
function moveStick(e) {
    let dx = e.clientX - stick.cx, dy = e.clientY - stick.cy;
    const d = Math.hypot(dx, dy);
    if (d > REACH) { const k = REACH / d; stick.cx += dx * (1 - k); stick.cy += dy * (1 - k); dx *= k; dy *= k; }
    stick.x = dx / REACH; stick.y = -dy / REACH;
    const r = $('stick').getBoundingClientRect();
    Object.assign($('base').style, { left: `${stick.cx - r.left}px`, bottom: `${r.bottom - stick.cy}px` });
    $('knob').style.transform = `translate(${dx}px, ${dy}px)`;
}
function dropStick() {
    stick.x = stick.y = 0; stick.id = null;
    $('base').classList.remove('on'); $('base').removeAttribute('style'); $('knob').removeAttribute('style');
}
function letGo() { fingers.clear(); press(null, null); dropStick(); }
$('stick').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (stick.id !== null) return;
    $('stick').setPointerCapture(e.pointerId);
    stick.id = e.pointerId; stick.cx = e.clientX; stick.cy = e.clientY;
    $('base').classList.add('on');
    moveStick(e);
});
$('stick').addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) moveStick(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('stick').addEventListener(t, (e) => { if (e.pointerId === stick.id) dropStick(); });
$('stick').addEventListener('contextmenu', (e) => e.preventDefault());
let steer = 0;
function readInput(dt) {
    const on = (k) => held.has(k) || touch.has(k);
    if (document.body.classList.contains('touch') && !['up', 'down', 'left', 'right'].some((k) => held.has(k))) {
        const c = pilot.control(stick, { nitro: on('nitro'), brake: on('down') }, dt, save.stick);
        return { ...c, handbrake: on('hand'), gun: on('gun'), rocket: on('rocket'), mine: on('mine'), oil: on('oil'), nitro: on('nitro') && !on('down') };
    }
    // keys are all or nothing: ease the wheel over, less lock at speed
    const v = Math.hypot(race.player.car.body.vel.x, race.player.car.body.vel.y);
    const want = ((on('left') ? 1 : 0) - (on('right') ? 1 : 0)) * (1 - Math.min(0.5, v / 95));
    const rate = (Math.sign(want) !== Math.sign(steer) || want === 0 ? 7 : 4) * dt;
    steer += Math.max(-rate, Math.min(rate, want - steer));
    return { throttle: (on('up') || (on('nitro') && !on('down')) ? 1 : 0) - (on('down') ? 1 : 0), steer, handbrake: on('hand'), gun: on('gun'), rocket: on('rocket'), mine: on('mine'), oil: on('oil'), nitro: on('nitro') };
}
function mute() {
    save.muted = !save.muted; audio.setMuted(save.muted); store();
    for (const b of document.querySelectorAll('.mute')) { b.textContent = save.muted ? 'Hang be' : 'Hang ki'; }
}

// ---------- race ----------
function startRace() {
    const def = TRACKS.find((t) => t.id === save.track), seed = (Math.random() * 1e9) | 0, me = CARS.find((c) => c.id === save.car);
    const lvl = save.skill === 'hard' ? 2 : save.skill === 'normal' ? 1 : 0;
    const others = CARS.filter((c) => c !== me).sort(() => Math.random() - 0.5).map((car) => ({ car, upgrades: { engine: lvl, guns: lvl, tyres: lvl }, kit: { rocket: 1, mine: 1, oil: 1, nitro: 1 } }));
    others.splice(3, 0, { car: me, upgrades: upsOf(me.id), kit: save.kit, player: true });
    const track = buildTrack(def);
    for (const t of track.trees) {
        const own = art.plants[t.sort];
        t.plant = own ? own[Math.floor(Math.random() * own.length)] : art.flora?.pick(t.sort ?? (t.bare ? 'bare' : 'tree')) ?? art.flora?.pick('tree');
    }
    race = new Race(track, others, { laps: save.laps, seed, skill: SKILLS[save.skill].skill });
    view = new RaceView($('view'), race, save.light ?? def.light, art);
    steer = 0; acc = 0; overFor = 0; lastBeep = 9;
    held.clear(); letGo(); pilot = new TouchDriver(race, race.player);
    $('feed').replaceChildren(); $('message').textContent = '';
    const map = $('map'), g = map.getContext('2d');
    map.width = 340; map.height = 230;
    mapAt = paintMap(g, track, map.width, map.height, 7);
    mapBase = g.getImageData(0, 0, map.width, map.height);
    show('race');
    audio.start(); audio.engineOn();
}
let mapAt = null, mapBase = null;
function show(s) {
    state = s;
    document.body.dataset.state = s;
    $('menu').hidden = s !== 'menu';
    for (const id of ['paused', 'results']) { if (id === s) $(id).showModal(); else if ($(id).open) $(id).close(); }
    $('hud').hidden = s === 'menu';
    if (s === 'race') document.activeElement?.blur(); // so Space doesn't press a button
    if (s === 'menu') $('start').focus({ preventScroll: true });
    if (s !== 'race') audio.set({ speed: 0, throttle: 0 });
}
function pause(on) { if (on) audio.ctx?.suspend(); else audio.ctx?.resume(); held.clear(); letGo(); show(on ? 'paused' : 'race'); }
function quit() { audio.ctx?.resume(); audio.engineOff(); race = view = null; show('menu'); drawMenu(); }

const HOW = { géppuska: 'szétlőtte', robbanás: 'felrobbantotta', ütközés: 'összetörte', tűz: 'felgyújtotta', víz: 'a vízbe lökte', esés: 'összetörte' };
function handleEvents() {
    const me = race.player, p = me.car.body.pos;
    for (const e of race.events) {
        view.onEvent(e);
        const q = e.x !== undefined ? e : e.rc?.car.body.pos, near = q ? Math.max(0, 1 - Math.hypot(q.x - p.x, q.y - p.y) / 85) ** 1.5 : 1;
        audio.event(e, near, e.rc === me);
        if (e.type === 'kill') {
            feed(e.killer ? `${e.killer.name} ${HOW[e.how]}: ${e.rc.name}` : `${e.rc.name} kiesett (${e.how})`, e.killer === me || e.rc === me);
            if (e.killer === me) say(`Kilőtted: ${e.rc.name}`);
        } else if (e.type === 'lap' && e.rc === me && e.lap < race.laps) say(`${e.lap}. kör: ${clock(e.time)}${e.best ? ', eddig a leggyorsabb' : ''}${e.lap === race.laps - 1 ? '. Utolsó kör!' : ''}`);
        else if (e.type === 'finish' && e.rc !== me) feed(`${e.rc.name} célba ért`);
        else if (e.type === 'pickup' && e.rc === me) say(GEAR[e.what].name, 0.9);
        else if (e.type === 'splash' && e.rc === me && !me.dead) say(`${THEMES[race.track.def.theme].liquid ?? 'Vízbe'} estél: −22 életerő`, 1.6);
    }
    race.events.length = 0;
}
function feed(text, mine) {
    const li = el('li', mine ? 'mine' : '', text);
    $('feed').append(li);
    while ($('feed').children.length > 4) $('feed').firstChild.remove();
    setTimeout(() => li.remove(), 6000);
}
let sayFor = 0;
function say(text, secs = 2.2) { $('message').textContent = text; sayFor = secs; }

function finishRace() {
    const me = race.player, order = race.ranking(), won = !me.dead && order[0] === me, last = race.why === 'last';
    const myBest = me.lapTimes.length ? Math.min(...me.lapTimes) : null, fastest = race.bestLap?.rc === me;
    const lines = [];
    if (!me.dead) lines.push([`${me.place}. hely`, PRIZES[me.place - 1]]);
    if (last && won) lines.push(['Utolsóként talpon', LAST_PRIZE]);
    if (me.kills) lines.push([`Kilövések: ${me.kills}`, me.kills * KILL_PRIZE]);
    if (fastest) lines.push(['Leggyorsabb kör', LAP_PRIZE]);
    const sum = lines.reduce((n, [, v]) => n + v, 0);
    save.credits += sum;
    const id = race.track.def.id, record = myBest !== null && (!save.best[id] || myBest < save.best[id]);
    if (record) save.best[id] = myBest;
    store();
    $('res-title').textContent = me.dead ? 'Kiestél' : won ? 'Győzelem' : `${me.place}. hely`;
    $('res-sub').textContent = me.dead ? 'A roncsod a pályán maradt.' : won ? (last ? 'Senki más nem maradt talpon.' : 'Te értél be elsőként.') : 'Volt, aki gyorsabb volt nálad.';
    $('res-title').className = me.dead ? 'bad' : won ? 'good' : '';
    $('res-table').replaceChildren(...order.map((r, i) => {
        const tr = el('tr', r === me ? 'me' : ''), best = r.lapTimes.length ? Math.min(...r.lapTimes) : null;
        tr.append(...[i + 1 + '.', r.name, r.dead ? 'Kiesett' : r.finished ? clock(r.finished) : 'Pályán', clock(best), r.kills].map((t) => el('td', '', t)));
        return tr;
    }));
    $('res-money').replaceChildren(...lines.map(([t, v]) => { const d = el('div'); d.append(el('span', '', t), el('b', '', '+' + money(v))); return d; }));
    $('res-sum').textContent = `${record ? 'Új pályarekordod: ' + clock(myBest) + '. ' : ''}Összesen: ${money(sum)}. Egyenleg: ${money(save.credits)}.`;
    show('results');
}

// ---------- HUD ----------
const hudGear = {};
for (const k of ['rocket', 'mine', 'oil']) {
    const d = el('div', 'gear'), n = el('b', '', '0');
    d.append(icon(k, 26), n, el('kbd', '', GEAR[k].key));
    $('gear').append(d);
    hudGear[k] = { d, n };
}
const padGear = {}, padNitro = document.querySelector('[data-act="nitro"]'); // the same counts on the touch buttons
for (const k of ['rocket', 'mine', 'oil']) {
    const b = document.querySelector(`[data-act="${k}"]`), n = el('b', '', '0');
    b.append(icon(k, 20), n);
    padGear[k] = { b, n };
}
const set = (id, text) => { const e = $(id); if (e.textContent !== String(text)) e.textContent = text; };
function drawHud(dt) {
    const me = race.player, v = Math.hypot(me.car.body.vel.x, me.car.body.vel.y);
    set('place', `${me.place || '–'}.`); set('place-of', `/ ${race.racers.length}`);
    set('lap', `${Math.min(race.laps, Math.max(1, me.lap + 1))}/${race.laps}`);
    set('time', clock(Math.max(0, me.finished ?? race.t)));
    set('lap-time', clock(Math.max(0, race.t - me.lapStart)));
    set('best-lap', clock(me.lapTimes.length ? Math.min(...me.lapTimes) : null));
    set('left', `${race.alive.length} él`);
    set('speed', Math.round(v * 3.6)); set('ammo', me.ammo); set('hp-num', Math.ceil(me.hp));
    $('hp').style.width = `${(me.hp / me.maxHp) * 100}%`; $('hp').className = me.hp / me.maxHp < 0.35 ? 'low' : '';
    $('nitro').style.width = `${me.nitro}%`;
    for (const k in padGear) { const n = me[k]; if (padGear[k].n.textContent !== String(n)) padGear[k].n.textContent = n; padGear[k].b.classList.toggle('none', !n); }
    padNitro.classList.toggle('none', me.nitro <= 0);
    for (const k in hudGear) { const n = me[k]; if (hudGear[k].n.textContent !== String(n)) hudGear[k].n.textContent = n; hudGear[k].d.classList.toggle('none', !n); }
    // countdown and messages
    if (race.t < 0) {
        const n = Math.ceil(-race.t);
        set('big', n > 3 ? '' : n);
        if (n !== lastBeep && n <= 3) audio.beep(false);
        lastBeep = n;
    } else {
        if (lastBeep !== 0) { lastBeep = 0; audio.beep(true); }
        set('big', race.t < 0.9 ? 'RAJT!' : me.dead ? 'KIESTÉL' : me.finished ? 'CÉL!' : race.over && race.why === 'last' ? 'EGYEDÜL MARADTÁL' : '');
    }
    if (sayFor > 0) { sayFor -= dt; if (sayFor <= 0) $('message').textContent = ''; }
    const hunted = race.rockets.some((k) => k.target === me);
    set('warn', hunted ? 'RAKÉTA KÖVET!' : me.wrong ? 'ROSSZ IRÁNY!' : me.lost > 0.7 || me.stuck > 0.6 ? 'Vissza az útra…' : '');
    // map
    const g = $('map').getContext('2d');
    g.putImageData(mapBase, 0, 0);
    for (const rc of [...race.racers].sort((a) => (a === me ? 1 : -1))) {
        const [x, y] = mapAt(rc.car.body.pos);
        g.fillStyle = rc.dead ? '#5b534b' : rc.color; g.strokeStyle = rc === me ? '#fff' : '#120d0a'; g.lineWidth = rc === me ? 4 : 2;
        g.beginPath(); g.arc(x, y, rc === me ? 9 : 7, 0, 7); g.fill(); g.stroke();
    }
}

function advance(dt) {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= DT) { race.tick(DT, race.player.ai && state === 'race' && !autopilot ? readInput(DT) : null); acc -= DT; }
    handleEvents();
}
let autopilot = false;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (!race || state === 'paused') { meter.at = 0; return; }
    step(dt);
    measure(now);
}
// Frames per second, then the milliseconds a frame spends on physics and on
// drawing commands. Low fps with small numbers = the GPU is the slow one.
const meter = { at: 0, n: 0, sim: 0, draw: 0 };
function measure(now) {
    if (!meter.at) { Object.assign(meter, { at: now, n: 0, sim: 0, draw: 0 }); return; }
    meter.n++;
    if (now - meter.at < 500) return;
    const { n } = meter, ms = (t) => (t / n).toFixed(1);
    set('fps', `${Math.round((n * 1000) / (now - meter.at))} fps · fiz ${ms(meter.sim)} · rajz ${ms(meter.draw)} ms`);
    Object.assign(meter, { at: now, n: 0, sim: 0, draw: 0 });
}
function step(dt) {
    const t0 = performance.now();
    advance(dt);
    const t1 = performance.now();
    const me = race.player, b = me.car.body, v = Math.hypot(b.vel.x, b.vel.y);
    view.draw(dt, me);
    drawHud(dt);
    meter.sim += t1 - t0; meter.draw += performance.now() - t1;
    if (state === 'race') audio.set({ speed: me.dead ? 0 : v, throttle: me.dead ? 0 : me.input.throttle, skid: !me.air && me.car.wheels.some((w) => w.skidding) && v > 4, nitro: me.boosting, air: me.air });
    if (race.over && state === 'race' && (overFor += dt) > 2.8) finishRace();
}

$('start').addEventListener('click', startRace);
$('again').addEventListener('click', () => { audio.engineOff(); startRace(); });
$('garage').addEventListener('click', quit);
$('resume').addEventListener('click', () => pause(false));
$('restart').addEventListener('click', () => { audio.ctx?.resume(); audio.engineOff(); startRace(); });
// closed with Esc or the back gesture
$('paused').addEventListener('close', () => { if (state === 'paused') pause(false); });
$('results').addEventListener('close', () => { if (state === 'results') quit(); });
$('quit').addEventListener('click', quit);
$('pause').addEventListener('click', () => pause(true));
for (const b of document.querySelectorAll('.mute')) { b.textContent = save.muted ? 'Hang be' : 'Hang ki'; b.addEventListener('click', mute); }
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); });

try {
    [art.cars, art.asphalt, art.flora] = await Promise.all([loadCarSprites(CARS), loadAsphalt(), loadFlora().catch(() => null)]);
    art.plants = makePlants();
    if (art.flora) art.plants.green = greenOnly(art.flora.byKind.tree ?? []);
    drawMenu();
    show('menu');
    $('loading').remove();
    requestAnimationFrame(frame);
} catch (err) {
    console.error(err);
    $('loading').textContent = 'Nem sikerült betölteni a játékot. Frissítsd az oldalt.';
}
// for testing from the console
window.deathrace = { get race() { return race; }, get view() { return view; }, step: (dt) => step(dt), auto: (on) => (autopilot = on) };
