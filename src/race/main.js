// Halálfutam: the garage menu, the race loop, controls, HUD and results.
import { loadFlora } from '../sprites.js';
import { CARS, UPGRADES, UPGRADE_COST, GEAR, fullKit } from './cars.js';
import { TRACKS, TWISTS, trackById } from './tracks.js';
import { THEMES } from './themes.js';
import { buildTrack } from './track.js';
import { Race } from './sim.js';
import { RaceView, SKIES, setQuality, loadCarSprites, loadAsphalt, drawIcon } from './render.js';
import { TouchDriver } from './assist.js';
import { makePlants, greenOnly } from './plants.js';
import { FOES, HUNTS, CAPTURE_TIME } from './foes.js';
import { STAGES, newCampaign, hasCar, hasTrack, upgradeSave } from './campaign.js';
import { Board } from './board.js';
import { MenuScene, Turntable, plateTexture } from './scene.js';
import { Music } from './music.js';
import { RaceAudio } from './audio.js';
import { ACTIONS, binds, actionOf, isDefault, loadKeys, allowed, bind, learn, readLayout, keyName, firstKey } from './keys.js';
import { L, LANGS, lang, num, guess, readPage, setLang, missing } from './i18n.js';

const $ = (id) => document.getElementById(id);
const DT = 1 / 120;
const SAVE_KEY = 'void-race';
const PRIZES = [1000, 600, 400, 250, 150, 100], KILL_PRIZE = 200, LAP_PRIZE = 200, LAST_PRIZE = 500;
const HUNT_PRIZE = { destroyed: ['A tanker felrobbant', 1500], captured: ['A tanker a tiéd', 2500], boss: ['A Vaskirálynő bukása', 5000] };
const SKILLS = { easy: { name: 'Kezdő', skill: 0.72 }, normal: { name: 'Kemény', skill: 0.88 }, hard: { name: 'Halálos', skill: 1.02 } };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const clock = (t) => (t == null ? '–:––.––' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);
const money = (n) => `${num(n)} kr`;

// ---------- saved garage ----------
const save = { track: 'desert', light: null, laps: 3, skill: 'normal', best: {}, muted: false, music: true, stick: 'point', mode: 'camp', camp: newCampaign(), lang: null, gfx: 'high', keys: null, still: matchMedia('(prefers-reduced-motion: reduce)').matches };
let old = null;
try { old = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { /* first visit, or storage is off */ }
if (old) { Object.assign(save, old); upgradeSave(save, CARS.map((c) => c.id)); } else save.v = 3;
save.lang ??= guess();
readPage(); setLang(save.lang); setQuality(save.gfx); loadKeys(save.keys);
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* not fatal */ } };
save.camp = { ...newCampaign(), ...save.camp };
if (!hasCar(save.camp, save.camp.car)) save.camp.car = 'wolf';
// One purse and one garage for both kinds of game.
const own = () => save.camp;
const upsOf = (id) => (own().up[id] ??= {});
const carOf = (id) => CARS.find((c) => c.id === id);
const kitOf = (id) => (own().kits[id] ??= fullKit(carOf(id)));
const finished = () => save.camp.stage >= STAGES.length;
// Free races: what the campaign has reached; once it's done, every circuit every way.
const openTrack = (id) => hasTrack(save.camp, id) || (finished() && !!trackById(id) && !trackById(id).hunt);
if (!openTrack(save.track)) save.track = 'desert';
const trackOf = (s) => trackById(s.track);
// 'Dokkváros (tükrözött)'
const trackName = (def) => L(def.name) + (def.twist ? ` (${L(TWISTS[def.twist]).toLowerCase()})` : '');
// What the Start button would start.
function plan() {
    if (save.mode === 'camp') {
        const i = Math.min(save.camp.stage, STAGES.length - 1), s = STAGES[i], def = trackOf(s);
        return { ...s, stage: i, def, light: def.light };
    }
    const def = trackById(save.track);
    return { def, light: save.light ?? def.light, laps: save.laps, skill: SKILLS[save.skill].skill, level: Object.keys(SKILLS).indexOf(save.skill) };
}

const art = {}, audio = new RaceAudio();
audio.muted = save.muted;
let race = null, view = null, state = 'menu', acc = 0, last = 0, overFor = 0, lastBeep = 9;

// ---------- menu ----------
function radioCards(box, name, options, value, onPick) {
    box.replaceChildren(...options.map((o) => {
        const label = el('label', 'card'), input = el('input');
        input.type = 'radio'; input.name = name; input.value = o.id; input.checked = o.id === value; input.disabled = !!o.locked;
        if (o.locked || o.sealed) label.classList.add('locked');
        input.addEventListener('change', () => { audio.start(); audio.ui('tick'); onPick(o.id); });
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
    showCredits();
    pills($('mode'), 'mode', [['camp', L('Kampány')], ['free', L('Szabad futam')]], save.mode, (v) => { save.mode = v; store(); closeGarage(); drawMenu(); });
    $('menu').dataset.mode = save.mode;
    const won = stamped;
    stamped = -1;
    if (save.mode === 'free') drawTracks();
    // just won? then stamp that one first, and move on
    if (won >= 0 && save.mode === 'camp' && !save.still) {
        drawPlan({ ...STAGES[won], stage: won, def: trackOf(STAGES[won]) }, true);
        setTimeout(() => { if (state === 'menu' && save.mode === 'camp') drawPlan(plan()); }, 1900);
    } else drawPlan(plan());
    drawRide();
    if ($('menu').dataset.page === 'garage') drawWorkshop();
}
// ---------- the track on the table ----------
const built = new Map(); // the circuits as the table shows them
function drawPlan(p, done = false) {
    const { def } = p, camp = p.stage !== undefined, tanker = def.hunt === 'convoy', over = camp && finished();
    if (!built.has(def.id)) built.set(def.id, buildTrack(def));
    const T = built.get(def.id);
    board?.set(T, L(def.name)); still();
    $('stamp').hidden = !done && !over;
    $('kicker').textContent = camp ? L('{0}. állomás / {1}', p.stage + 1, STAGES.length) : '';
    $('track-name').textContent = L(def.name);
    $('twist').textContent = camp && def.twist ? L(TWISTS[def.twist]) : ''; $('twist').hidden = !(camp && def.twist);
    $('story').textContent = over ? L('Végigjátszottad a kampányt. A Vaskirálynő visszavágót kér, a szabad futamban pedig minden pálya nyitva áll.') : L(camp ? p.story : def.blurb);
    const prize = camp && !done && !over && CARS.find((c) => c.id === p.car);
    $('prize').hidden = !prize; $('prize').textContent = prize ? L('Jutalom: {0}', L(prize.name)) : '';
    $('pips').hidden = !camp; $('new-campaign').hidden = !camp || !save.camp.stage;
    $('new-campaign').textContent = L('Új kampány'); delete $('new-campaign').dataset.sure;
    if (camp) $('pips').replaceChildren(...STAGES.map((s, i) => el('i', i < save.camp.stage && !(done && i === p.stage) ? 'done' : i === p.stage ? 'now' : trackOf(s).hunt ? 'hunt' : '')));
    const facts = [[L('Hossz'), `${num(Math.round(T.length / 10) / 100)} km`]];
    if (p.laps && !def.hunt) facts.push([L('Körök'), p.laps]);
    facts.push([L('Fődíj'), money(tanker ? 2500 : def.hunt ? 5000 : PRIZES[0])]);
    $('facts').replaceChildren(...facts.map(([a, b]) => { const d = el('span', '', `${a}: `); d.append(el('b', '', b)); return d; }));
    $('goal').textContent = tanker ? L('Cél: lődd szét a tankert, vagy bénítsd meg, és maradj mellette, amíg a tiéd lesz.') : def.hunt ? L('Cél: győzd le a Vaskirálynőt.') : p.need ? L('Cél: legalább {0}. hely.', p.need) : L('Nyersz, ha elsőként érsz célba, vagy ha egyedül maradsz talpon.');
    $('best').textContent = def.hunt ? L('Extrákat csak te vehetsz fel.') : L('Legjobb köröd itt: {0}', clock(save.best[def.id]));
    $('options').hidden = camp;
    if (!camp) drawOptions(def);
}
// The strip of circuits in free races.
function drawTracks() {
    const at = trackById(save.track).base, list = TRACKS.filter((t) => t.id !== 'boss' || finished());
    radioCards($('tracks'), 'track', list.map((t) => {
        const open = openTrack(t.id), content = [trackMap(t), el('strong', '', L(t.name))];
        if (!open) content.push(el('span', 'sub', L('Zárva')));
        return { id: t.id, locked: !open, content };
    }), at, (id) => { save.track = id; save.light = null; store(); drawPlan(plan()); });
    const card = $('tracks').children[list.findIndex((t) => t.id === at)];
    if (card) $('tracks').scrollLeft = card.offsetLeft - $('tracks').offsetLeft - ($('tracks').clientWidth - card.offsetWidth) / 2;
}
for (const [id, d] of [['tracks-prev', -1], ['tracks-next', 1]]) $(id).addEventListener('click', () => { $('tracks').scrollBy({ left: d * $('tracks').clientWidth * 0.7, behavior: save.still ? 'instant' : 'smooth' }); });
// A line with a value to step through: ‹ Éjszaka ›
function spinner(label, options, value, onPick) {
    const row = el('div', 'spin'), box = el('div'), less = el('button', 'step', '‹'), more = el('button', 'step', '›'), out = el('output', '', options.find(([id]) => id === value)?.[1] ?? '');
    row.setAttribute('role', 'group'); row.setAttribute('aria-label', label);
    let i = Math.max(0, options.findIndex(([id]) => id === value));
    for (const [b, d, name] of [[less, -1, 'Előző'], [more, 1, 'Következő érték']]) {
        b.type = 'button'; b.disabled = options.length < 2; b.setAttribute('aria-label', `${label}: ${L(name)}`);
        b.addEventListener('click', () => { i = (i + d + options.length) % options.length; out.textContent = options[i][1]; audio.start(); audio.ui('tick'); onPick(options[i][0]); });
    }
    box.append(less, out, more); row.append(el('span', '', label), box);
    return row;
}
function drawOptions(def) {
    const ways = Object.keys(TWISTS).map((k) => [def.base + (k && '-') + k, L(TWISTS[k])]).filter(([id]) => openTrack(id)), rows = [];
    const again = () => { store(); const p = plan(); $('best').textContent = p.def.hunt ? L('Extrákat csak te vehetsz fel.') : L('Legjobb köröd itt: {0}', clock(save.best[p.def.id])); };
    if (!def.hunt) rows.push(spinner(L('Változat'), ways, def.id, (v) => { save.track = v; store(); const f = document.activeElement?.getAttribute('aria-label'); drawPlan(plan()); [...$('options').querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === f)?.focus(); }));
    if (!def.hunt) rows.push(spinner(L('Körök'), [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], save.laps, (v) => { save.laps = v; store(); $('facts').children[1].querySelector('b').textContent = v; }));
    rows.push(spinner(L('Napszak'), Object.entries(SKIES).map(([id, k]) => [id, L(k.name)]), save.light ?? def.light, (v) => { save.light = v; again(); }));
    rows.push(spinner(L('Ellenfelek'), Object.entries(SKILLS).map(([id, k]) => [id, L(k.name)]), save.skill, (v) => { save.skill = v; again(); }));
    $('options').replaceChildren(...rows);
}
// ---------- your car on the main screen; a tap opens the garage ----------
function drawRide() {
    const c = CARS.find((x) => x.id === own().car), up = upsOf(c.id), n = Object.values(up).reduce((a, b) => a + b, 0);
    ride?.setCar(c, { ...up }); scene?.setCar(c, up); still();
    $('ride-name').textContent = L(c.name);
    $('ride-note').textContent = own().news ? L('Új kocsi vár a garázsban!') : L('Fejlesztés: {0} / {1}', n, Object.keys(UPGRADES).length * 3);
    $('ride-note').classList.toggle('news', !!own().news);
}
function page(name) {
    $('menu').dataset.page = name;
    $('home').hidden = name !== 'home'; $('workshop').hidden = name !== 'garage';
    $('start').hidden = $('aim').hidden = name !== 'home'; $('done').hidden = $('garage-note').hidden = name !== 'garage';
    if (name === 'garage') drawWorkshop(); else drawRide();
    still();
}
function openGarage() {
    if ($('menu').dataset.page === 'garage') return;
    audio.start(); audio.ui('tick');
    try { history.pushState({ garage: true }, ''); } catch { /* the back button just won't know */ }
    page('garage'); $('done').focus({ preventScroll: true });
}
function closeGarage() {
    if ($('menu').dataset.page !== 'garage') return;
    page('home');
    try { if (history.state?.garage) history.back(); } catch { /* as above */ }
}
addEventListener('popstate', () => { if (state !== 'menu') return; const want = history.state?.garage ? 'garage' : 'home'; if ($('menu').dataset.page !== want) { page(want); $('mycar').focus({ preventScroll: true }); } });
function drawWorkshop() {
    shownCar = own().news ?? own().car;
    if (own().news) { own().car = own().news; own().news = null; store(); }
    radioCards($('cars'), 'car', CARS.map((c) => { const open = hasCar(own(), c.id), content = [carPicture(c), el('span', 'vh', L(c.name))]; if (!open) content.push(el('span', 'sub', L('Zárva'))); return { id: c.id, sealed: !open, content }; }), shownCar, pickCar);
    centreCar(false); drawGarage(); drawKit(); drawTabs();
}
let tab = 'up';
function drawTabs() { $('workshop').dataset.tab = tab; pills($('tabs'), 'tab', [['up', L('Fejlesztés')], ['kit', `${L('Felszerelés')} (${carOf(shownCar).slots})`]], tab, (v) => { tab = v; $('workshop').dataset.tab = v; }); }
function pills(box, name, options, value, onPick) {
    radioCards(box, name, options.map(([id, text]) => ({ id: String(id), content: [el('span', '', text)] })), String(value), onPick);
}
const STICKS = {
    point: ['Amerre tolod', 'A kocsi arra fordul, amerre a kart tolod a képernyőn. Magától gyorsít, és az éles kanyar előtt lassít.'],
    wheel: ['Balra / jobbra', 'A kar kormányként működik. A kocsi magától gyorsít, és az éles kanyar előtt lassít.'],
};
const GFX = {
    low: ['Alacsony', 'Kisebb felbontás, a fények nem vetnek árnyékot. Lassabb telefonra.'],
    mid: ['Közepes', 'Kicsit kisebb felbontás, csak a te reflektorod vet árnyékot.'],
    high: ['Magas', 'Teljes felbontás, minden fény árnyékot vet.'],
};
// ---------- settings: opened from the garage or while paused ----------
function drawSettings() {
    if (!STICKS[save.stick]) save.stick = 'point';
    if (!GFX[save.gfx]) save.gfx = 'high';
    const names = (o) => Object.entries(o).map(([id, [name]]) => [id, L(name)]);
    const about = () => { $('gfx-about').textContent = L(GFX[save.gfx][1]); $('stick-about').textContent = L(STICKS[save.stick][1]); };
    const sw = (id, on, flip) => pills($(id), id, [['on', L('Be')], ['off', L('Ki')]], on ? 'on' : 'off', flip);
    pills($('set-lang'), 'lang', Object.entries(LANGS), save.lang, speak);
    $('set-lang').querySelectorAll('span').forEach((x, i) => (x.lang = Object.keys(LANGS)[i]));
    pills($('set-gfx'), 'gfx', names(GFX), save.gfx, (v) => { save.gfx = v; setQuality(v); about(); store(); });
    pills($('stick-mode'), 'stick', names(STICKS), save.stick, (v) => { save.stick = v; about(); store(); });
    sw('set-music', save.music, (v) => { save.music = v === 'on'; store(); playMusic(); });
    sw('set-sound', !save.muted, mute);
    sw('set-motion', !save.still, (v) => { save.still = v === 'off'; store(); document.body.classList.toggle('still', save.still); still(); });
    about(); drawKeys();
}
// ---------- the keyboard ----------
let waiting = null; // the place that is to get the next key: [action, slot]
function drawKeys(note) {
    const bare = Object.keys(ACTIONS).filter((a) => !binds[a].some((c) => c)).map((a) => L(ACTIONS[a][0]));
    $('keys').replaceChildren(...Object.entries(ACTIONS).flatMap(([a, [name]]) => [el('span', '', L(name)), ...[0, 1].map((slot) => {
        const on = waiting?.[0] === a && waiting[1] === slot, b = el('button', `plain key${on ? ' wait' : ''}`, on ? '…' : keyName(binds[a][slot]));
        b.type = 'button'; b.dataset.key = a + slot;
        b.setAttribute('aria-label', L('{0}, {1}. billentyű: {2}', L(name), slot + 1, b.textContent));
        b.addEventListener('click', () => { waiting = [a, slot]; drawKeys(); $('keys').querySelector('.wait').focus(); });
        return b;
    })]));
    $('keys-note').textContent = waiting ? note ?? L('Nyomd meg az új billentyűt. Esc: mégse, Delete: törlés.') : [note, bare.length ? L('Ehhez most nincs billentyű: {0}.', bare.join(', ')) : ''].filter(Boolean).join(' ') || L('Kattints egy gombra, és nyomd meg az új billentyűt.');
    $('keys-reset').disabled = isDefault();
    for (const k in hudGear) hudGear[k].key.textContent = firstKey(k);
}
function keysDone(note) {
    const at = waiting && waiting.join('');
    waiting = null; save.keys = isDefault() ? null : binds; store(); drawKeys(note);
    if (at) $('keys').querySelector(`[data-key="${at}"]`).focus();
}
// first in line, so that the key does nothing else
let taken = null;
addEventListener('keydown', (e) => {
    if (!waiting || e.isComposing) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    learn(e); taken = e.code;
    if (e.code === 'Escape') keysDone();
    else if (e.code === 'Delete') { bind(...waiting, null); keysDone(); }
    else if (!allowed(e.code)) drawKeys(L('Ez a billentyű nem használható. Nyomj egy másikat.'));
    else { const from = bind(...waiting, e.code); audio.ui('tick'); keysDone(from ? L('Innen átkerült: {0}.', L(ACTIONS[from][0])) : null); }
}, true);
addEventListener('keyup', (e) => { if (e.code === taken) { taken = null; e.preventDefault(); } }, true); // Space must not press the button
function openSettings() { audio.start(); audio.ui('tick'); waiting = null; drawSettings(); readLayout()?.then(() => { if (!waiting) drawKeys(); }); $('settings').showModal(); }
function speak(id) {
    save.lang = id; store(); setLang(id);
    title(); drawSettings(); drawMute();
    $('set-lang').querySelector('input:checked')?.focus(); // the buttons were made anew
    if (state === 'menu') drawMenu();
    else { lapName(); $('message').textContent = ''; $('feed').replaceChildren(); drawHud(0); }
}
$('settings').addEventListener('close', () => { waiting = null; });
$('settings').addEventListener('pointerdown', (e) => { if (waiting && !e.target.closest('.key')) { waiting = null; drawKeys(); } });
$('keys-reset').addEventListener('click', () => { loadKeys(null); keysDone(); });
function title() {
    const h = document.querySelector('h1');
    h.replaceChildren(...[...L('Halálfutam').toUpperCase()].map((c, i) => { const s = el('span', '', c === ' ' ? '\u00a0' : c); s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); return s; }));
}
// The purse rolls to its new sum.
let shown = null, roll = 0, stamped = -1; // stamped: the stage just won
function showCredits() {
    const to = own().credits, from = shown === null || save.still ? to : shown, box = $('credits'), t0 = performance.now(), me = ++roll;
    box.classList.toggle('gain', to > from);
    shown = to;
    const turn = () => {
        if (me !== roll) return;
        const k = from === to ? 1 : Math.min(1, (performance.now() - t0) / 700);
        box.textContent = money(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
        if (k < 1) setTimeout(turn, 30);
    };
    turn();
}
// ---------- the strip of cars ----------
let shownCar = 'wolf', settle = 0;
const carOpen = (id) => hasCar(save.camp, id);
// Looking at a car chooses it, unless it is still to be won.
function pickCar(id) {
    if (id === shownCar) return;
    shownCar = id;
    const at = CARS.findIndex((c) => c.id === id), card = $('cars').children[at];
    card.querySelector('input').checked = true;
    if (carOpen(id)) own().car = id;
    store(); drawGarage(); drawKit(); drawTabs(); centreCar(true);
}
function centreCar(smooth) {
    const box = $('cars'), card = box.children[CARS.findIndex((c) => c.id === shownCar)];
    if (card && box.clientWidth) box.scrollTo({ left: card.offsetLeft - box.offsetLeft - (box.clientWidth - card.offsetWidth) / 2, behavior: smooth && !save.still ? 'smooth' : 'instant' });
}
const stepCar = (d) => { const i = CARS.findIndex((c) => c.id === shownCar) + d; if (CARS[i]) { audio.start(); audio.ui('tick'); pickCar(CARS[i].id); } };
$('prev').addEventListener('click', () => stepCar(-1));
$('next').addEventListener('click', () => stepCar(1));
// swiped: whichever came to rest in the middle
$('cars').addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
        const box = $('cars');
        if (state !== 'menu' || !box.clientWidth || box.scrollWidth <= box.clientWidth + 2) return;
        const mid = box.getBoundingClientRect().left + box.clientWidth / 2, off = (x) => { const r = x.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); };
        const cards = [...box.children], best = cards.reduce((a, b) => (off(b) < off(a) ? b : a));
        const id = CARS[cards.indexOf(best)].id;
        if (id !== shownCar) { if (audio.ctx) audio.ui('tick'); pickCar(id); }
    }, 130);
}, { passive: true });
function drawGarage() {
    const purse = own(), c = CARS.find((x) => x.id === shownCar) ?? CARS[2], open = carOpen(c.id), up = open ? upsOf(c.id) : {}, lv = (k) => up[k] ?? 0;
    const was = [...$('stats').querySelectorAll('i')].map((i) => i.style.width);
    table?.setCar(c, { ...up }); still();
    $('car-name').textContent = L(c.name); $('car-about').textContent = `${L(c.about)} ${L('Fegyverhely: {0}', c.slots)}`;
    $('prev').disabled = c === CARS[0]; $('next').disabled = c === CARS.at(-1);
    const bars = [
        [L('Végsebesség'), (c.top * (1 + lv('engine') * UPGRADES.engine.per) - 34) / 24, `${Math.round(c.top * (1 + lv('engine') * UPGRADES.engine.per) * 3.6)} km/h`],
        [L('Tapadás'), (c.grip * (1 + lv('tyres') * UPGRADES.tyres.per) - 7) / 10, null],
        [L('Életerő'), (c.hp * (1 + lv('armour') * UPGRADES.armour.per)) / 300, Math.round(c.hp * (1 + lv('armour') * UPGRADES.armour.per))],
        [L('Tömeg'), c.mass / 3200, `${num(c.mass / 1000)} t`],
    ];
    $('stats').replaceChildren(...bars.map(([name, v, text], n) => {
        const row = el('div', 'stat'), bar = el('div', 'bar'), fill = el('i');
        const wide = `${Math.max(4, Math.min(100, v * 100))}%`;
        fill.style.width = was[n] ?? '4%'; setTimeout(() => (fill.style.width = wide), 30);
        bar.append(fill);
        row.append(el('span', '', name), bar, el('b', '', text ?? ''));
        return row;
    }));
    if (!open) {
        const box = el('div', 'sealed'), n = STAGES.findIndex((s) => s.car === c.id);
        box.append(el('strong', '', L('Még nem a tiéd')), el('span', '', L('A(z) {0}. állomás teljesítéséért jár: {1}.', n + 1, trackName(trackOf(STAGES[n])))));
        $('upgrades').replaceChildren(box);
        return;
    }
    $('upgrades').replaceChildren(...Object.entries(UPGRADES).map(([k, u]) => {
        const row = el('div', 'up'), text = el('div'), level = lv(k), cost = UPGRADE_COST[level], b = el('button', 'buy', cost ? money(cost) : 'Max');
        text.append(el('strong', '', `${L(u.name)} ${'●'.repeat(level)}${'○'.repeat(3 - level)}`), el('span', 'sub', L(u.about)));
        b.type = 'button'; b.disabled = !cost || purse.credits < cost;
        b.setAttribute('aria-label', cost ? L('{0} fejlesztése, {1}', L(u.name), money(cost)) : L('{0}: a legmagasabb szinten', L(u.name)));
        b.addEventListener('click', () => {
            purse.credits -= cost; up[k] = level + 1; store();
            showCredits(); audio.start(); audio.ui('weld'); table?.weld();
            drawGarage();
            $('upgrades').children[Object.keys(UPGRADES).indexOf(k)].querySelector('button').focus();
        });
        row.append(text, b);
        return row;
    }));
}
function drawKit() {
    const car = carOf(own().car), kit = kitOf(car.id), kinds = Object.keys(GEAR).filter((k) => GEAR[k].kit), used = () => kinds.reduce((n, k) => n + (kit[k] ?? 0), 0);
    const refresh = () => {
        $('slots').textContent = L('{0} / {1} hely', used(), car.slots);
        for (const k of kinds) { const r = rows[k]; r.n.textContent = kit[k] ?? 0; r.less.disabled = !kit[k]; r.more.disabled = used() >= car.slots; }
        store();
    };
    const rows = {};
    $('kit').replaceChildren(...kinds.map((k) => {
        const row = el('div', 'kit-row'), less = el('button', 'step', '−'), more = el('button', 'step', '+'), n = el('output');
        less.type = more.type = 'button';
        less.setAttribute('aria-label', L('{0}: kevesebb', L(GEAR[k].name))); more.setAttribute('aria-label', L('{0}: több', L(GEAR[k].name)));
        less.addEventListener('click', () => { kit[k]--; refresh(); });
        more.addEventListener('click', () => { kit[k] = (kit[k] ?? 0) + 1; refresh(); });
        row.append(icon(k), el('span', '', L(GEAR[k].name) + (GEAR[k].kit > 1 ? ` +${GEAR[k].kit}` : '')), less, n, more);
        rows[k] = { less, more, n };
        return row;
    }));
    refresh();
}

// ---------- controls ----------
const held = new Set(), touch = new Set();
addEventListener('keydown', (e) => {
    if (state === 'menu' || state === 'results' || $('settings').open) return;
    learn(e);
    const act = actionOf(e.code);
    if (e.code === 'Escape' && state === 'paused') return; // the dialog closes itself
    if (e.code === 'Escape' || act === 'pause') { if (!e.repeat) pause(state === 'race'); e.preventDefault(); return; }
    if (state !== 'race' || !act) return;
    if (act === 'rescue') { if (!e.repeat) rescue(); } else if (act === 'mute') { if (!e.repeat) mute(); } else held.add(act);
    e.preventDefault();
});
// an action with two keys goes on while either is down
const down = new Set();
addEventListener('keydown', (e) => down.add(e.code), true);
addEventListener('keyup', (e) => { down.delete(e.code); const act = actionOf(e.code); if (act && !binds[act].some((c) => down.has(c))) held.delete(act); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && state === 'menu' && !document.querySelector('dialog[open]')) closeGarage(); });
addEventListener('blur', () => { held.clear(); down.clear(); letGo(); if (state === 'race') pause(true); });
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
    return { throttle: (on('up') || (on('nitro') && !on('down')) ? 1 : 0) - (on('down') ? 1 : 0), steer, slide: on('down'), handbrake: on('hand'), gun: on('gun'), rocket: on('rocket'), mine: on('mine'), oil: on('oil'), nitro: on('nitro') };
}
function mute() {
    save.muted = !save.muted; audio.setMuted(save.muted); store();
    drawMute();
}
function drawMute() { for (const b of document.querySelectorAll('.mute')) b.textContent = L(save.muted ? 'Hang be' : 'Hang ki'); }

// ---------- race ----------
let now = null; // the plan being raced
function startRace() {
    now = plan();
    const { def, level: lvl } = now, seed = (Math.random() * 1e9) | 0, me = CARS.find((c) => c.id === own().car) ?? CARS[2], hunt = def.hunt ? HUNTS[def.hunt] : null;
    const others = CARS.filter((c) => c !== me).sort(() => Math.random() - 0.5).map((car) => ({ car, upgrades: { engine: lvl, guns: lvl, tyres: lvl }, kit: fullKit(car) }));
    const mine = { car: me, upgrades: upsOf(me.id), kit: kitOf(me.id), player: true };
    others.splice(3, 0, mine);
    const track = buildTrack(def);
    for (const t of track.trees) {
        const own = art.plants[t.sort];
        t.plant = own ? own[Math.floor(Math.random() * own.length)] : art.flora?.pick(t.sort ?? (t.bare ? 'bare' : 'tree')) ?? art.flora?.pick('tree');
    }
    race = new Race(track, hunt ? [mine] : others, { laps: now.laps ?? 99, seed, skill: now.skill, hunt });
    view = new RaceView($('view'), race, now.light, art);
    $('target').hidden = !hunt; $('left').hidden = !!hunt; document.body.toggleAttribute('data-hunt', !!hunt);
    lapName(); told = false;
    steer = 0; acc = 0; overFor = 0; lastBeep = 9;
    held.clear(); letGo(); pilot = new TouchDriver(race, race.player);
    $('feed').replaceChildren(); $('message').textContent = '';
    const map = $('map'), g = map.getContext('2d');
    map.width = 340; map.height = 230;
    mapAt = paintMap(g, track, map.width, map.height, 7);
    mapBase = g.getImageData(0, 0, map.width, map.height);
    show('race');
    audio.start(); audio.engineOn(me);
}
function lapName() { $('lap-name').textContent = L(race?.hunt?.laps ? 'Tanker köre' : 'Kör'); }
let mapAt = null, mapBase = null;
function show(s) {
    state = s;
    document.body.dataset.state = s;
    $('menu').hidden = s !== 'menu';
    for (const id of ['paused', 'results']) { if (id === s) $(id).showModal(); else if ($(id).open) $(id).close(); }
    $('hud').hidden = s === 'menu';
    if (s === 'race') document.activeElement?.blur(); // so Space doesn't press a button
    if (s === 'menu') { $('start').focus({ preventScroll: true }); $('menu').scrollTop = 0; $('menu').classList.remove('enter'); void $('menu').offsetWidth; $('menu').classList.add('enter'); }
    playMusic();
    if (s !== 'race') audio.set({ speed: 0, throttle: 0, off: true });
}
function pause(on) { if (on) audio.ctx?.suspend(); else audio.ctx?.resume(); held.clear(); letGo(); show(on ? 'paused' : 'race'); }
// ---------- menu dressing ----------
let scene = null, table = null, ride = null, board = null, sceneAt = 0;
// One picture for those who don't want them moving.
function still() { if (save.still && state === 'menu') { scene && (scene.change = 1); for (const t of [table, ride]) if (t) t.drop = 1; setTimeout(() => { if (state === 'menu') { for (const x of [scene, table, ride]) x?.draw(0); board?.draw(0, false); } }); } }
function dress(now) {
    const dt = Math.min(0.05, (now - sceneAt) / 1000 || 0);
    sceneAt = now;
    if (state !== 'menu' || save.still) return;
    const seen = (c) => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    if (seen(scene.canvas)) scene.draw(dt);
    for (const t of [table, ride, board]) if (seen(t.canvas)) t.draw(dt);
}
// ---------- menu music ----------
const music = new Music();
function playMusic() {
    if (state === 'menu' && save.music && audio.ctx) music.play(audio.ctx, audio.out); else music.stop();
}
// browsers keep quiet until the first tap or key
for (const t of ['pointerup', 'keydown']) addEventListener(t, () => { if (state === 'menu' && !busy && save.music && !music.wanted) { audio.start(); playMusic(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'race') pause(true); if (state === 'menu') document.hidden ? audio.ctx?.suspend() : audio.ctx?.resume(); });
// Steel shutters slam, `then` happens behind them, and they part again.
let busy = false;
const BRIEFS = {
    tanker: { title: 'Konvojtámadás', goal: [['Semmisítsd meg a tankert', 1500], ['vagy ha már megbénult, maradj szorosan mellette 4 mp-ig, és a tiéd', 2500]], tip: 'A Szerelő javítja a tankert: őt lődd ki először!' },
    boss: { title: 'Vastrón', goal: [['Győzd le a Vaskirálynőt', 5000]], tip: 'Fél életerő alatt bedühödik. Extrákat csak te vehetsz fel.' },
};
function showBrief(b, over) {
    const box = $('brief'), touch = document.body.classList.contains('touch'), line = (...parts) => { const p = el('p'); p.append(...parts); return p; };
    const hint = line(el('b', '', L('Irányítás: ')), touch ? L('a kart előre tolva teljes gáz, hátra húzva lassítasz, elengedve tartod a tempót.') : L('{0}: vezetés, {1}: géppuska, {2}: rakéta.', ['up', 'down', 'left', 'right'].map(firstKey).join(' '), firstKey('gun'), firstKey('rocket')));
    hint.className = 'hint';
    box.replaceChildren(el('h2', '', L(b.title)), ...b.goal.map(([t, v]) => line(`${L(t)} – `, el('b', '', money(v)))), line(L(b.tip)), hint, el('p', 'sub', L(touch ? 'Koppints az induláshoz' : 'Kattints vagy nyomj egy gombot az induláshoz')));
    box.hidden = false;
    return new Promise((go) => {
        const done = (e) => { e?.preventDefault?.(); clearTimeout(timer); over.removeEventListener('click', done); removeEventListener('keydown', done, true); box.hidden = true; go(); }, timer = setTimeout(done, 9000);
        over.addEventListener('click', done); addEventListener('keydown', done, true);
    });
}
// `brief`: what the job is, on a plate across the closed shutters. A tap goes on.
function shutter(then, brief = null) {
    if (busy) return;
    audio.start();
    if (save.still && !brief) { then(); return; }
    const s = $('shutter'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    busy = true; music.stop();
    s.showPopover?.(); s.classList.add('busy'); void s.offsetWidth; s.classList.add('shut');
    wait(310).then(() => { audio.ctx?.resume(); audio.ui('slam'); return wait(110); }).then(() => brief && showBrief(brief, s)).then(then).catch((e) => console.error(e)).then(() => wait(90)).then(() => { s.classList.remove('shut'); return wait(320); })
        .then(() => { s.classList.remove('busy'); s.hidePopover?.(); busy = false; });
}
function quit() { audio.ctx?.resume(); audio.engineOff(); race = view = null; state = 'menu'; drawMenu(); show('menu'); }

let told = false;
const HOW = { géppuska: '{0} szétlőtte: {1}', robbanás: '{0} felrobbantotta: {1}', ütközés: '{0} összetörte: {1}', tűz: '{0} felgyújtotta: {1}', víz: '{0} a vízbe lökte: {1}', esés: '{0} összetörte: {1}' };
function handleEvents() {
    const me = race.player, p = me.car.body.pos;
    for (const e of race.events) {
        view.onEvent(e);
        const q = e.x !== undefined ? e : e.rc?.car.body.pos, near = q ? Math.max(0, 1 - Math.hypot(q.x - p.x, q.y - p.y) / 85) ** 1.5 : 1;
        audio.event(e, near, e.rc === me);
        if (e.type === 'kill') {
            feed(e.killer ? L(HOW[e.how], L(e.killer.name), L(e.rc.name)) : L('{0} kiesett ({1})', L(e.rc.name), L(e.how)), e.killer === me || e.rc === me);
            if (e.killer === me) say(L('Kilőtted: {0}', L(e.rc.name)));
        } else if (e.type === 'lap' && e.rc === me && e.lap < race.laps) say(L('{0}. kör: {1}', e.lap, clock(e.time)) + (e.best ? L(', eddig a leggyorsabb') : '') + (e.lap === race.laps - 1 ? L('. Utolsó kör!') : ''));
        else if (e.type === 'crippled') say(L('Megbénult! Maradj szorosan mellette, és a tiéd.'), 4);
        else if (e.type === 'finish' && e.rc !== me) feed(L('{0} célba ért', L(e.rc.name)));
        else if (e.type === 'pickup' && e.rc === me) say(L(GEAR[e.what].name), 0.9);
        else if (e.type === 'splash' && e.rc === me && !me.dead) say(L(`${THEMES[race.track.def.theme].liquid ?? 'Vízbe'} estél: −{0} életerő`, 22), 1.6);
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
    const lines = [], hunt = race.hunt, T = race.target, boss = T?.def.role === 'boss', purse = own();
    const got = hunt && (race.why === 'destroyed' || race.why === 'captured'), passed = hunt ? got : !me.dead && (last || me.place <= (now.need ?? 1));
    if (got) { const [t, v] = HUNT_PRIZE[boss ? 'boss' : race.why]; lines.push([L(t), v]); };
    if (!me.dead && !hunt) lines.push([L('{0}. hely', me.place), PRIZES[me.place - 1]]);
    if (last && won && !hunt) lines.push([L('Utolsóként talpon'), LAST_PRIZE]);
    if (me.kills) lines.push([L('Kilövések: {0}', me.kills), me.kills * KILL_PRIZE]);
    if (fastest) lines.push([L('Leggyorsabb kör'), LAP_PRIZE]);
    const sum = lines.reduce((n, [, v]) => n + v, 0);
    purse.credits += sum;
    const fresh = passed && now.stage !== undefined && now.stage === save.camp.stage;
    const prize = fresh && !hasCar(save.camp, STAGES[now.stage].car) ? CARS.find((c) => c.id === STAGES[now.stage].car) : null;
    if (prize) save.camp.news = prize.id;
    $('res-car').hidden = !prize;
    if (prize) { const t = el('div'); t.append(el('span', 'sub', L('Új kocsi a garázsodban')), el('strong', '', L(prize.name)), el('span', '', L(prize.about))); $('res-car').replaceChildren(carPicture(prize), t); }
    if (fresh) { stamped = save.camp.stage; save.camp.stage++; }
    const id = race.track.def.id, record = myBest !== null && (!save.best[id] || myBest < save.best[id]);
    if (record) save.best[id] = myBest;
    store();
    $('res-title').textContent = hunt ? (got ? (boss ? L('Legyőzted!') : race.why === 'captured' ? L('A tiéd!') : L('Felrobbant!')) : me.dead ? L('Kiestél') : L('Meglógott')) : me.dead ? L('Kiestél') : won ? L('Győzelem') : L('{0}. hely', me.place);
    $('res-sub').textContent = hunt ? (got ? (boss ? L('A Vaskirálynő trónja üres. Az országút mostantól a tiéd.') : race.why === 'captured' ? L('Teli tankkal gurulsz haza.') : L('Az üzemanyag odalett, de a királynőé is.')) : me.dead ? (boss ? L('A Vaskirálynő tovább uralkodik.') : L('A konvoj továbbhajtott a roncsod mellett.')) : L('A tanker elérte a bázist.')) : me.dead ? L('A roncsod a pályán maradt.') : won ? (last ? L('Senki más nem maradt talpon.') : L('Te értél be elsőként.')) : L('Volt, aki gyorsabb volt nálad.');
    $('res-title').className = me.dead || (hunt && !got) ? 'bad' : won || got ? 'good' : '';
    $('res-table').parentElement.hidden = !!hunt;
    $('res-table').replaceChildren(...order.map((r, i) => {
        const tr = el('tr', r === me ? 'me' : ''), best = r.lapTimes.length ? Math.min(...r.lapTimes) : null;
        tr.append(...[i + 1 + '.', L(r.name), r.dead ? L('Kiesett') : r.finished ? clock(r.finished) : L('Pályán'), clock(best), r.kills].map((t) => el('td', '', t)));
        return tr;
    }));
    $('res-money').replaceChildren(...lines.map(([t, v], i) => { const d = el('div'); d.style.setProperty('--i', i); d.append(el('span', '', t), el('b', '', '+' + money(v))); return d; }));
    const next = now.stage === undefined ? '' : fresh ? (finished() ? L(' Végigjátszottad a kampányt! Szabad futamban mostantól minden pálya elérhető, tükrözve és visszafelé is.') : L(' Megnyílt: {0}.', trackName(trackOf(STAGES[save.camp.stage])))) : passed ? '' : now.need ? L(' A továbbjutáshoz legalább {0}. hely kell.', now.need) : L(' Fejleszd a kocsit, és próbáld újra.');
    $('res-sum').textContent = (record ? L('Új pályarekordod: {0}. ', clock(myBest)) : '') + L('Összesen: {0}. Egyenleg: {1}.', money(sum), money(purse.credits)) + next;
    $('again').textContent = hunt || now.stage !== undefined ? L('Újra') : L('Új futam'); $('garage').textContent = L(fresh ? 'Tovább' : 'Menü');
    $('again').className = fresh ? 'plain' : 'main'; $('garage').className = fresh ? 'main' : 'plain';
    show('results');
}

// ---------- HUD ----------
const hudGear = {};
for (const k of ['rocket', 'mine', 'oil']) {
    const d = el('div', 'gear'), n = el('b', '', '0');
    const key = el('kbd', '', firstKey(k));
    d.append(icon(k, 26), n, key);
    $('gear').append(d);
    hudGear[k] = { d, n, key };
}
const padGear = {}, padNitro = document.querySelector('[data-act="nitro"]'); // the same counts on the touch buttons
for (const k of ['rocket', 'mine', 'oil']) {
    const b = document.querySelector(`[data-act="${k}"]`), n = el('b', '', '0');
    b.append(icon(k, 20), n);
    padGear[k] = { b, n };
}
const set = (id, text) => {
    const e = $(id);
    if (e.textContent === String(text)) return;
    e.textContent = text;
    if (id === 'big') { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); } // stamped in anew
};
function drawHud(dt) {
    const me = race.player, v = Math.hypot(me.car.body.vel.x, me.car.body.vel.y);
    if (race.hunt) drawHunt(me);
    else {
        set('place', L('{0}.', me.place || '–')); set('place-of', `/ ${race.racers.length}`);
        set('lap', `${Math.min(race.laps, Math.max(1, me.lap + 1))}/${race.laps}`);
    }
    set('time', clock(Math.max(0, me.finished ?? race.t)));
    set('lap-time', clock(Math.max(0, race.t - me.lapStart)));
    set('best-lap', clock(me.lapTimes.length ? Math.min(...me.lapTimes) : null));
    set('left', L('{0} él', race.alive.length));
    set('speed', Math.round(v * 3.6)); set('ammo', me.ammo); set('hp-num', Math.ceil(me.hp));
    $('hp').style.width = `${(me.hp / me.maxHp) * 100}%`; $('hp').className = me.hp / me.maxHp < 0.35 ? 'low' : '';
    $('nitro').style.width = `${me.nitro}%`;
    const hot = race.t > race.hotAt;
    set('gun-note', hot ? me.ammo : L('{0} mp', Math.ceil(race.hotAt - Math.max(0, race.t))));
    $('gun-note').className = hot && me.ammo < 25 ? 'low' : '';
    const gun = buttons.get('gun'), idle = !hot || !me.ammo;
    if (gun.classList.contains('none') !== idle) { gun.classList.toggle('none', idle); gun.setAttribute('aria-disabled', idle); }
    for (const k in padGear) { const n = me[k]; if (padGear[k].n.textContent !== String(n)) padGear[k].n.textContent = n; padGear[k].b.classList.toggle('none', !n || !hot); }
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
        const big = race.t < 0.9 ? 'RAJT!' : me.dead ? 'KIESTÉL' : race.why === 'captured' ? 'ELFOGLALTAD!' : race.why === 'destroyed' ? 'MEGVAN!' : race.why === 'escaped' ? 'MEGLÓGOTT' : me.finished ? 'CÉL!' : race.over && race.why === 'last' ? 'EGYEDÜL MARADTÁL' : '';
        set('big', big && L(big));
    }
    if (sayFor > 0) { sayFor -= dt; if (sayFor <= 0) $('message').textContent = ''; }
    const hunted = race.rockets.some((k) => k.target === me);
    set('warn', hunted ? L('RAKÉTA KÖVET!') : me.wrong ? L('ROSSZ IRÁNY!') : me.lost > 0.7 || me.stuck > 0.6 ? L('Vissza az útra…') : '');
    // map
    const g = $('map').getContext('2d');
    g.putImageData(mapBase, 0, 0);
    for (const rc of [...race.racers].sort((a) => (a === me ? 1 : -1))) {
        const [x, y] = mapAt(rc.car.body.pos);
        g.fillStyle = rc.dead ? '#5b534b' : rc.color; g.strokeStyle = rc === me ? '#fff' : '#120d0a'; g.lineWidth = rc === me ? 4 : 2;
        g.beginPath(); g.arc(x, y, rc === me ? 9 : 7, 0, 7); g.fill(); g.stroke();
    }
}

// Hunts: how many guards are left, and how the target is doing.
function drawHunt(me) {
    const T = race.target, left = race.escort.length, bar = race.capture > 0 ? race.capture / CAPTURE_TIME : T.hp / T.maxHp;
    set('place', left); set('place-of', L('kísérő'));
    set('lap', race.hunt.laps ? `${Math.min(race.hunt.laps, Math.max(1, T.lap + 1))}/${race.hunt.laps}` : Math.max(1, me.lap + 1));
    set('target-name', L(T.name));
    set('target-note', race.capture > 0 ? L('elfoglalás: {0}%', Math.round(bar * 100)) : race.crippled ? L('megbénult') : '');
    $('target-hp').style.width = `${bar * 100}%`;
    $('target').classList.toggle('take', race.capture > 0);
    if (!told && race.t > 1) { told = true; say(L(T.def.role === 'boss' ? 'Győzd le a Vaskirálynőt!' : 'Semmisítsd meg, vagy gyengítsd le és foglald el!'), 3); }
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
    if (scene) dress(now);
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
    set('fps', L('{0} fps · fiz {1} · rajz {2} ms', Math.round((n * 1000) / (now - meter.at)), ms(meter.sim), ms(meter.draw)));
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
    if (state === 'race') audio.set({ speed: me.dead ? 0 : v, throttle: me.dead ? 0 : me.input.throttle, skid: !me.air && me.car.wheels.some((w) => w.skidding) && v > 4, nitro: me.boosting, air: me.air, off: !!me.dead, dt, others: earshot(me) });
    if (race.over && state === 'race' && (overFor += dt) > 2.8) finishRace();
}

// The three loudest engines round us, for the audio.
function earshot(me) {
    const a = me.car.body, out = [];
    race.racers.forEach((rc, id) => {
        if (rc === me || rc.dead) return;
        const b = rc.car.body, dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, d = Math.hypot(dx, dy) || 1;
        if (d > 60) return;
        out.push({ id, d, speed: Math.hypot(b.vel.x, b.vel.y), top: rc.def.top, heavy: rc.def.mass > 2600, near: (1 - d / 60) ** 1.6, pan: Math.max(-0.8, Math.min(0.8, dx / 28)), closing: -((b.vel.x - a.vel.x) * dx + (b.vel.y - a.vel.y) * dy) / d });
    });
    return out.sort((x, y) => x.d - y.d).slice(0, 3);
}
$('start').addEventListener('click', () => { const h = plan().def.hunt; shutter(startRace, h ? BRIEFS[h === 'boss' ? 'boss' : 'tanker'] : null); });
$('new-campaign').addEventListener('click', (e) => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = L('Biztos? A pénz és a fejlesztések elvesznek'); return; }
    delete e.target.dataset.sure; save.camp = newCampaign(); save.track = 'desert'; save.light = null; store(); drawMenu();
});
$('again').addEventListener('click', () => shutter(() => { audio.engineOff(); startRace(); }));
$('garage').addEventListener('click', () => shutter(quit));
$('resume').addEventListener('click', () => pause(false));
$('restart').addEventListener('click', () => shutter(() => { audio.ctx?.resume(); audio.engineOff(); startRace(); }));
// closed with Esc or the back gesture
$('paused').addEventListener('close', () => { if (state === 'paused') pause(false); });
$('results').addEventListener('close', () => { if (state === 'results') quit(); });
$('quit').addEventListener('click', () => shutter(quit));
$('pause').addEventListener('click', () => pause(true));
drawMute();
for (const b of document.querySelectorAll('.mute')) b.addEventListener('click', mute);
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); });

try {
    [art.cars, art.asphalt, art.flora] = await Promise.all([loadCarSprites([...CARS, ...Object.values(FOES)]), loadAsphalt(), loadFlora().catch(() => null)]);
    art.plants = makePlants();
    if (art.flora) art.plants.green = greenOnly(art.flora.byKind.tree ?? []);
    document.documentElement.style.setProperty('--plate', plateTexture());
    title();
    document.querySelectorAll('#menu section').forEach((x, i) => x.style.setProperty('--n', i + 1));
    scene = new MenuScene($('scene'), art, CARS); table = new Turntable($('table'), art); ride = new Turntable($('ride'), art); board = new Board($('board')); board.onturn = still;
    addEventListener('resize', () => { still(); if (state === 'menu' && !$('workshop').hidden) centreCar(false); });
    $('mycar').addEventListener('click', openGarage); $('done').addEventListener('click', closeGarage);
    try { history.replaceState(null, ''); } catch { /* not needed */ }
    document.fonts?.load('40px "Halal Stencil"').then(() => { if (board) { board.dirty = true; still(); } }).catch(() => {});
    for (const b of document.querySelectorAll('.settings')) b.addEventListener('click', openSettings);
    // closedby="any" shuts these on a tap outside; where the browser doesn't know it, so do we
    if (!('closedBy' in HTMLDialogElement.prototype)) for (const d of document.querySelectorAll('dialog[closedby="any"]')) {
        const out = (e) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
        let from = false;
        d.addEventListener('pointerdown', (e) => { from = out(e); });
        d.addEventListener('pointerup', (e) => { if (from && out(e)) d.close(); });
    }
    document.body.classList.toggle('still', save.still);
    drawMenu();
    show('menu');
    still();
    $('loading').remove();
    if (save.music) setTimeout(() => music.prepare(), 1200);
    requestAnimationFrame(frame);
} catch (err) {
    console.error(err);
    $('loading').textContent = L('Nem sikerült betölteni a játékot. Frissítsd az oldalt.');
}
// The Android app's back button: true if there was something to go back from.
function back() {
    if (busy) return true;
    if ($('settings').open) $('settings').close(); else if (state === 'menu' && $('menu').dataset.page === 'garage') closeGarage(); else if (state === 'race') pause(true); else if (state === 'paused') pause(false); else if (state === 'results') quit(); else return false;
    return true;
}
readLayout()?.then(() => { if (!waiting) drawKeys(); });
// for the app, and for testing from the console
window.deathrace = { back, missing,  get race() { return race; }, get view() { return view; }, step: (dt) => step(dt), auto: (on) => (autopilot = on) };
