// The campaign: one stage after the other, no choosing. Circuits come back
// mirrored or the other way round (see TWISTS in tracks.js). What it opens can be
// raced freely; purse, cars and upgrades are the same in both.
//   need   the place that is good enough to go on (races only)
//   car    the car you win there
//   level  how far the opponents' cars are upgraded
export const STAGES = [
    { track: 'desert', car: 'hornet', laps: 2, skill: 0.7, level: 0, need: 3, story: 'Mindenki itt kezdi. Aki túléli, kap munkát.' },
    { track: 'docks', laps: 2, skill: 0.74, level: 0, need: 3, story: 'A dokkok urai új sofőrt keresnek.' },
    { track: 'junk', car: 'fist', laps: 2, skill: 0.77, level: 1, need: 3, story: 'Alkatrész kell? A Roncstelepen harcolni kell érte.' },
    { track: 'desert-r', laps: 2, skill: 0.79, level: 1, need: 3, story: 'Ismerős út, csak most szembe a széllel. Bizonyítsd, hogy nem szerencse volt.' },
    { track: 'convoy', car: 'demon', skill: 0.76, story: 'A Vaskirálynő üzemanyagot szállít. Vedd el tőle, vagy gyújtsd fel.' },
    { track: 'canyon', laps: 2, skill: 0.8, level: 1, need: 3, story: 'Most már tudja a nevedet. A kanyonban várnak rád.' },
    { track: 'docks-m', laps: 3, skill: 0.84, level: 1, need: 3, story: 'A túlparti dokkok az ő embereié. Tükörképe a réginek, csak itt lőnek is.' },
    { track: 'city', laps: 2, skill: 0.85, level: 1, need: 3, story: 'A város üres, az utcák nem. Itt a fék fegyver: aki farral fordul, az él.' },
    { track: 'jungle', car: 'vulture', laps: 3, skill: 0.86, level: 1, need: 3, story: 'A Zöld pokolból nem mindenki talál ki.' },
    { track: 'junk-r', laps: 3, skill: 0.88, level: 2, need: 2, story: 'Valaki eladott. A Roncstelepen hátulról érkezel, és nem kopogsz.' },
    { track: 'winter', laps: 3, skill: 0.88, level: 2, need: 2, story: 'Északon sosem lett vége a télnek. A bombák egy része még vár.' },
    { track: 'harbour', car: 'behemoth', laps: 3, skill: 0.91, level: 2, need: 2, story: 'Az utolsó hajója. A fedélzetén át vezet a legrövidebb út.' },
    { track: 'canyon-r', laps: 3, skill: 0.93, level: 2, need: 2, story: 'Lezárta a kanyont. Marad a visszaút, árral szemben.' },
    { track: 'oil', laps: 3, skill: 0.95, level: 2, need: 2, story: 'Az ő kútjai, az ő emberei. Vedd el tőle, ami hajtja.' },
    { track: 'city-m', laps: 3, skill: 0.95, level: 3, need: 2, story: 'A királynő átrendezte a várost. Minden, ami jobbra volt, most balra van.' },
    { track: 'jungle-mr', laps: 3, skill: 0.96, level: 3, need: 2, story: 'A dzsungel másik oldala. Itt még a térkép is hazudik.' },
    { track: 'winter-r', laps: 3, skill: 0.97, level: 3, need: 2, story: 'A jégen át a várához. Innen már csak egy kapu van hátra.' },
    { track: 'boss', skill: 0.9, story: 'A Vastrón. Ő vagy te.' },
];
// Stages done in the first, nine stage campaign -> stages done here.
const THEN = [0, 1, 2, 4, 5, 7, 10, 12, 15, 16], CARS_THEN = { hornet: 0, fist: 2, demon: 3, vulture: 5, behemoth: 6 };
export const FIRST_CAR = 'wolf';
export const newCampaign = () => ({ stage: 0, credits: 500, car: FIRST_CAR, kits: {}, up: {}, cars: [], news: null });
// `cars` holds what was won or driven before cars had to be won.
export const hasCar = (camp, id) => id === FIRST_CAR || camp.cars.includes(id) || STAGES.some((s, i) => s.car === id && i < camp.stage);
// Free races: whatever the campaign has reached (the boss: once she is beaten).
export const hasTrack = (camp, id) => STAGES.some((s, i) => s.track === id && (id === 'boss' ? i < camp.stage : i <= camp.stage));

// A save from when free races had a garage of their own and the campaign nine stages.
export function upgradeSave(save, cars) {
    if (!(save.v >= 2)) fromNine(save, cars);
    if (save.v < 3) { // two city stages came in, and a kit for each car
        const c = save.camp, n = c.stage;
        c.stage = n + (n > 7) + (n > 13);
        c.kits = c.kit && c.car ? { [c.car]: c.kit } : {};
        delete c.kit; save.v = 3;
    }
}
function fromNine(save, cars) {
    const c = save.camp ?? {};
    c.cars = [...new Set([...(c.cars ?? cars.filter((id) => id === c.car || Object.values(c.up?.[id] ?? {}).some((n) => n > 0))), ...Object.keys(CARS_THEN).filter((id) => CARS_THEN[id] < (c.stage ?? 0))])];
    c.stage = THEN[Math.min(c.stage ?? 0, 9)];
    c.up ??= {};
    for (const id in save.up ?? {}) for (const k in save.up[id]) (c.up[id] ??= {})[k] = Math.max(c.up[id][k] ?? 0, save.up[id][k]); // keep the better of the two
    c.credits = (c.credits ?? 500) + Math.max(0, (save.credits ?? 600) - 600);
    delete c.pick;
    save.camp = c; save.v = 2;
    for (const k of ['credits', 'car', 'kit', 'up']) delete save[k];
}
