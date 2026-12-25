// The keyboard: which physical key (KeyboardEvent.code) does what. Every action has
// two places for a key, and the player can change them in the settings.
import { L, known } from './i18n.js';

// action: [name, first key, second key]
export const ACTIONS = {
    up: ['Gáz', 'ArrowUp', 'KeyW'], down: ['Fék, tolatás', 'ArrowDown', 'KeyS'], left: ['Balra', 'ArrowLeft', 'KeyA'], right: ['Jobbra', 'ArrowRight', 'KeyD'],
    gun: ['Géppuska', 'Space', null], rocket: ['Követő rakéta', 'KeyE', null], mine: ['Akna', 'KeyF', null], oil: ['Olajfolt', 'KeyQ', null],
    nitro: ['Nitró', 'ShiftLeft', 'ShiftRight'], hand: ['Kézifék', 'KeyC', null], rescue: ['Vissza az útra', 'KeyR', null],
    pause: ['Szünet', 'KeyP', null], mute: ['Hang', 'KeyM', null],
};
const fresh = () => Object.fromEntries(Object.entries(ACTIONS).map(([a, [, x, y]]) => [a, [x, y]]));
export let binds = fresh();
let byCode = {};
const index = () => { byCode = {}; for (const a in binds) for (const c of binds[a]) if (c) byCode[c] = a; };
index();
export const actionOf = (code) => byCode[code];
export const isDefault = () => JSON.stringify(binds) === JSON.stringify(fresh());
// `saved` may be missing, or from a version that knew other actions.
export function loadKeys(saved) {
    binds = fresh();
    if (saved) for (const a in binds) if (Array.isArray(saved[a])) binds[a] = [0, 1].map((i) => (typeof saved[a][i] === 'string' ? saved[a][i] : null));
    index();
}
// Escape always pauses; the others belong to the browser or the system.
export const allowed = (code) => !!code && !/^(Escape|Tab|Meta|OS|Control|Alt|ContextMenu|F\d+$|CapsLock|NumLock|ScrollLock|PrintScreen|Unidentified|Audio|Browser|Launch|Media)/.test(code);
// Give an action a key (null: none). Returns the action that lost it, if any: no key does two things.
export function bind(action, slot, code) {
    const had = code && byCode[code];
    if (had) binds[had] = binds[had].map((c) => (c === code ? null : c));
    binds[action][slot] = code;
    index();
    return had && had !== action ? had : null;
}

// What is printed on the key: letters differ between layouts (Z and Y on a Hungarian one).
let layout = null;
const seen = {}; // learned from key presses where the browser can't tell the layout
export const learn = (e) => { if (e.key?.length === 1 && e.key !== ' ' && !e.shiftKey && !e.altKey && !e.code.startsWith('Numpad')) seen[e.code] = e.key.toUpperCase(); };
export const readLayout = () => navigator.keyboard?.getLayoutMap?.().then((m) => { layout = m; }).catch(() => {});
const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Space', Enter: 'Enter', Backspace: 'Backspace', ShiftLeft: 'Bal Shift', ShiftRight: 'Jobb Shift' };
export function keyName(code) {
    if (!code) return '–';
    if (NAMES[code]) return known(NAMES[code]) ? L(NAMES[code]) : NAMES[code];
    if (code.startsWith('Numpad')) return 'Num ' + ({ Add: '+', Subtract: '−', Multiply: '×', Divide: '/', Decimal: ',' }[code.slice(6)] ?? code.slice(6));
    return seen[code] ?? layout?.get(code)?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '');
}
export const firstKey = (action) => keyName(binds[action].find((c) => c));
