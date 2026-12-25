// The campaign: every circuit once, a convoy raid half-way, and the boss at the
// end. It has its own purse and garage.
//   need   the place that is good enough to go on (races only)
//   car    the car you win there
//   level  how far the opponents' cars are upgraded
export const STAGES = [
    { track: 'desert', car: 'hornet', laps: 2, skill: 0.7, level: 0, need: 3, story: 'Mindenki itt kezdi. Aki túléli, kap munkát.' },
    { track: 'docks', laps: 2, skill: 0.75, level: 0, need: 3, story: 'A dokkok urai új sofőrt keresnek.' },
    { track: 'junk', car: 'fist', laps: 3, skill: 0.79, level: 1, need: 3, story: 'Alkatrész kell? A Roncstelepen harcolni kell érte.' },
    { track: 'convoy', car: 'demon', skill: 0.76, story: 'A Vaskirálynő üzemanyagot szállít. Vedd el tőle, vagy gyújtsd fel.' },
    { track: 'canyon', laps: 3, skill: 0.84, level: 1, need: 2, story: 'Most már tudja a nevedet. A kanyonban várnak rád.' },
    { track: 'jungle', car: 'vulture', laps: 3, skill: 0.88, level: 1, need: 2, story: 'A Zöld pokolból nem mindenki talál ki.' },
    { track: 'harbour', car: 'behemoth', laps: 3, skill: 0.92, level: 2, need: 2, story: 'Az utolsó hajója. A fedélzetén át vezet a legrövidebb út.' },
    { track: 'oil', laps: 3, skill: 0.96, level: 2, need: 2, story: 'Az ő kútjai, az ő emberei. Innen már csak egy kapu van hátra.' },
    { track: 'boss', skill: 0.9, story: 'A Vastrón. Ő vagy te.' },
];
export const FIRST_CAR = 'wolf';
export const newCampaign = () => ({ stage: 0, pick: 0, credits: 400, car: FIRST_CAR, kit: { rocket: 1, mine: 1, oil: 1, nitro: 1 }, up: {}, cars: [], news: null });
// `cars` holds what was won or driven before cars had to be won.
export const hasCar = (camp, id) => id === FIRST_CAR || camp.cars.includes(id) || STAGES.some((s, i) => s.car === id && i < camp.stage);
