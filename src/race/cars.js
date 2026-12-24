// The racers: six cars with different strengths, their upgrades and kit.

// top m/s, acc m/s², grip 1/s (sideways damping per kg), hp, mass kg, size m.
export const CARS = [
    { id: 'hornet', name: 'Darázs', driver: 'Pilóta 13', sprite: 's19', color: '#f2b51d', about: 'Kicsi, fürge, papírvékony.', length: 4.5, width: 2.1, mass: 1050, top: 46, acc: 14.5, grip: 13, steer: 0.52, hp: 85 },
    { id: 'demon', name: 'Vörös Démon', driver: 'Karmen', sprite: 's20', color: '#d8342b', about: 'A leggyorsabb egyenesben.', length: 4.7, width: 2.15, mass: 1250, top: 50, acc: 13.5, grip: 11, steer: 0.48, hp: 95 },
    { id: 'wolf', name: 'Rozsdafarkas', driver: 'Vasas', sprite: 's5', color: '#8fa05a', about: 'Ketrecbe zárt mindenes.', length: 4.6, width: 2.2, mass: 1450, top: 45, acc: 12.5, grip: 12, steer: 0.5, hp: 120 },
    { id: 'fist', name: 'Acélököl', driver: 'Doki', sprite: 's18', color: '#4a78d0', about: 'Páncélozott versenygép.', length: 4.8, width: 2.2, mass: 1650, top: 44.5, acc: 12, grip: 11.5, steer: 0.5, hp: 140 },
    { id: 'vulture', name: 'Dögkeselyű', driver: 'Özvegy', sprite: 's46', color: '#d9cdb8', about: 'Nehéz, és meg is mutatja.', length: 5.3, width: 2.45, mass: 2100, top: 43, acc: 11.5, grip: 11, steer: 0.52, hp: 165 },
    { id: 'behemoth', name: 'Behemót', driver: 'Tróger', sprite: 's71', color: '#4f9a45', about: 'Lassú. De ki állítja meg?', length: 5.9, width: 2.7, mass: 3000, top: 41, acc: 10.5, grip: 10.5, steer: 0.55, hp: 210 },
];

// Three levels each; `per` is the gain per level.
export const UPGRADES = {
    engine: { name: 'Motor', about: 'Végsebesség és gyorsulás', per: 0.05 },
    tyres: { name: 'Gumik', about: 'Tapadás, úton és azon kívül', per: 0.09 },
    armour: { name: 'Páncél', about: 'Több életerő', per: 0.14 },
    guns: { name: 'Géppuska', about: 'Nagyobb sebzés', per: 0.16 },
    ram: { name: 'Döfőorr', about: 'Frontális ütközésnél te sebzel', per: 0.3 },
};
export const UPGRADE_COST = [400, 900, 1800];

// Kit fitted before the race: KIT_SLOTS pieces of any mix. The same things lie on the track.
export const KIT_SLOTS = 4;
export const GEAR = {
    rocket: { name: 'Követő rakéta', short: 'Rakéta', key: 'E', color: '#ff5a3c', kit: 1, pick: 2 },
    mine: { name: 'Akna', short: 'Akna', key: 'F', color: '#ffc22e', kit: 1, pick: 2 },
    oil: { name: 'Olajfolt', short: 'Olaj', key: 'Q', color: '#9a7bff', kit: 1, pick: 2 },
    nitro: { name: 'Nitró', short: 'Nitró', key: 'Shift', color: '#35c8ff', kit: 50, pick: 60 },
    ammo: { name: 'Lőszer', short: 'Lőszer', key: 'Space', color: '#e8e2d0', kit: 80, pick: 90 },
    repair: { name: 'Javítás', short: 'Javítás', color: '#53e07a', pick: 40 },
    shield: { name: 'Pajzs', short: 'Pajzs', color: '#7fe9ff', pick: 6 },
};
export const ITEM_MIX = { rocket: 4, mine: 3, oil: 3, nitro: 3, ammo: 3, repair: 3, shield: 1 };

// Physics config (car.js) for a car with its upgrades.
export function raceConfig(c, up = {}) {
    const e = 1 + (up.engine ?? 0) * UPGRADES.engine.per, g = 1 + (up.tyres ?? 0) * UPGRADES.tyres.per;
    const force = c.mass * c.acc * e;
    return {
        name: c.name, style: 'sport', color: c.color, length: c.length, width: c.width, mass: c.mass,
        wheelbase: c.length * 0.58, track: c.width - 0.4,
        engineForce: force, brakeForce: c.mass * 19, maxSpeedKmh: 0, reverseScale: 0.7,
        maxSteer: c.steer, rollingDamping: force / (4 * c.top * e), lateralDamping: (c.mass * c.grip * g) / 4,
        handbrakeRollingMul: 5, handbrakeLateralMul: 0.3, gripRecoveryTime: 0.25, skidOn: 3, skidOff: 1.8,
    };
}
