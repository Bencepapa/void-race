import { v2, mul } from './vec.js';
import { Body } from './body.js';
import { Car } from './car.js';
import { PRESETS, PARKING_MIX, pickWeighted } from './vehicles.js';
import { modelConfig } from './sprites.js';
import { rng } from './level.js';

export { rng };

// Builds the physical world of a level: buildings, walls, trees, median
// barriers (static), crates, parked cars (dynamic) and decoration.

export function solid(kind, x, y, halfL, halfW, extra = {}, angle = 0) {
    const body = new Body({ mass: Infinity, inertia: Infinity });
    body.pos = v2(x, y);
    body.angle = angle;
    return { kind, body, halfL, halfW, radius: Math.hypot(halfL, halfW), static: true, ...extra };
}

export function crate(x, y, half, angle) {
    const mass = 70 * (2 * half) ** 2;
    const body = new Body({ mass, inertia: (mass * 8 * half * half) / 12 });
    body.pos = v2(x, y);
    body.angle = angle;
    return { kind: 'crate', body, halfL: half, halfW: half, radius: Math.SQRT2 * half };
}

// Vehicle sprites (sprites.js); null = draw cars as plain shapes.
let spritePool = null;
const spriteRand = rng(4242);
export const setSpritePool = (pool) => { spritePool = pool; };

// Give a car a sprite that drives like its preset, sized from the sprite.
export function dress(car, presetKey, r = Math.random) {
    car.presetKey = presetKey;
    const model = spritePool?.pick(presetKey, r) ?? null;
    car.model = model;
    if (model) { car.configure(modelConfig(model, PRESETS[presetKey])); car.drawW = model.dims.width; }
    return car;
}

const CAR_COLORS = ['#e05d5d', '#5d9be0', '#e0c45d', '#d0d4da', '#6fcf8a', '#c27be0', '#e0905d', '#3c4450'];
export const randomCarColor = (r) => CAR_COLORS[Math.floor(r() * CAR_COLORS.length)];

// Everyday cars get a random paint job; special vehicles keep their livery.
export function randomVehicle(mix, r) {
    const type = pickWeighted(mix, r);
    const recolor = type === 'sedan' || type === 'wagon' || type === 'classic';
    // Sprite picks use their own random numbers so they don't change the layout.
    return dress(new Car({ ...PRESETS[type], color: recolor ? randomCarColor(r) : PRESETS[type].color }), type, spriteRand);
}

function parkedCar(preset, color, x, y, angle) {
    const car = dress(new Car({ ...PRESETS[preset], color: color ?? PRESETS[preset].color }), preset, spriteRand);
    car.body.pos = v2(x, y);
    car.body.angle = angle;
    return car;
}

export function buildWorld(level, net) {
    const r = rng((level.seed ?? 1) + 17);
    const statics = [], crates = [], parked = [];

    // walls just outside the level bounds
    const b = level.bounds;
    if (b) {
        const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, hx = (b.x1 - b.x0) / 2 + 2, hy = (b.y1 - b.y0) / 2 + 2;
        statics.push(
            solid('wall', cx, b.y0 - 1, hx, 1), solid('wall', cx, b.y1 + 1, hx, 1),
            solid('wall', b.x0 - 1, cy, 1, hy), solid('wall', b.x1 + 1, cy, 1, hy),
        );
    }
    for (const h of level.buildings ?? []) statics.push(solid('house', h.x, h.y, h.hl, h.hw, { color: h.color }, h.angle ?? 0));
    for (const t of level.trees ?? []) statics.push(solid('tree', t.x, t.y, 0.5, 0.5, { canopy: t.canopy ?? 2.4 }));
    for (const c of level.crates ?? []) crates.push(crate(c.x, c.y, c.half, c.angle));
    for (const p of level.parked ?? []) parked.push(parkedCar(p.preset, p.color, p.x, p.y, p.angle));

    for (const road of net.roads.values()) {
        // Physical median: a row of barrier blocks along the centre line.
        if (road.median > 0.4) {
            const s0 = road.sStart + 1, s1 = road.sEnd - 1, piece = 4;
            for (let s = s0; s < s1 - 0.5; s += piece) {
                const e = Math.min(s + piece, s1), m = (s + e) / 2, p = road.point(m), t = road.tangent(m);
                statics.push(solid('barrier', p.x, p.y, (e - s) / 2, Math.max(0.2, road.median / 2 - 0.3), {}, Math.atan2(t.y, t.x)));
            }
        }
        // Parking lanes: parked cars every 6 m or so, at the level's density.
        for (const dir of [1, -1]) {
            if (!road.hasPark(dir)) continue;
            for (let s = road.sStart + 5; s < road.sEnd - 5; s += 6.2) {
                if (r() > (level.settings?.parkingDensity ?? 0.35)) continue;
                const preset = pickWeighted(PARKING_MIX, r);
                const p = road.point(s, road.parkLat(dir)), t = mul(road.tangent(s), dir);
                const car = parkedCar(preset, randomCarColor(r), p.x, p.y, Math.atan2(t.y, t.x) + (r() - 0.5) * 0.04);
                if (car.halfW * 2 > road.parkWidth + 0.6) continue; // too wide for the bay
                car.parkedOn = { road, dir };
                parked.push(car);
            }
        }
    }
    const decor = (level.bushes ?? []).map((d) => ({ x: d.x, y: d.y, rot: d.rot ?? 0 }));
    return { statics, crates, parked, decor, areas: level.areas ?? [], rand: r };
}

// A spot to put a new car: random road and lane, away from the junctions.
// Heavy vehicles only go on roads marked for them (if there are any).
export function randomLaneSpot(net, r, heavy = false) {
    let roads = [...net.roads.values()].filter((rd) => rd.sEnd - rd.sStart > 16);
    if (heavy && roads.some((rd) => rd.heavy)) roads = roads.filter((rd) => rd.heavy);
    const road = roads[Math.floor(r() * roads.length)];
    const dirs = [1, -1].filter((d) => road.lanes(d) > 0);
    if (!dirs.length) return null;
    const dir = dirs[Math.floor(r() * dirs.length)];
    const lane = Math.floor(r() * road.lanes(dir));
    const s = road.sStart + 6 + r() * (road.sEnd - road.sStart - 12);
    const p = road.point(s, road.laneLat(dir, lane)), t = mul(road.tangent(s), dir);
    return { road, dir, lane, s, pos: p, angle: Math.atan2(t.y, t.x) };
}
export const placeAt = (car, spot) => { car.body.pos = spot.pos; car.body.angle = spot.angle; };
