// Levels are plain JSON (levels/<name>.json). This module describes the
// format and generates the original grid city as a level.
//
// {
//   version: 1, name, seed,
//   settings: { traffic, parkingDensity },
//   bounds: { x0, y0, x1, y1 },                      // walls go just outside
//   nodes: [{ id, x, y, control: { type, ... } }],  // see below
//   roads: [{ id, from, to, points?: [[x, y]...],    // control points -> smooth curve
//             lanes: { forward, backward }, laneWidth, median,
//             parking: { forward, backward }, parkWidth, sidewalk, speedKmh,
//             heavy }],                                // buses / lorries may use it
//   areas: [{ type: 'park' | 'lot' | 'houses' | 'grass', polygon: [[x, y]...] }],
//   buildings: [{ x, y, hl, hw, angle, color }],
//   trees: [{ x, y, canopy }], bushes: [{ x, y, rot }],
//   crates: [{ x, y, half, angle }],
//   parked: [{ x, y, angle, preset, color }],
//   player: { x, y, angle }
// }
//
// Junction control types:
//   { type: 'lights', phases: [[roadId, ...], ...], green, amber, allRed, offset }
//       each phase is the set of roads whose arriving traffic gets green together
//   { type: 'priority', priority: [roadId, ...] }   priority road(s); the rest give way
//   { type: 'equal' }                               no signs: give way to the right
//   { type: 'none' }                                (two-road joins, or no rules)

import { PARKING_MIX, pickWeighted } from './vehicles.js';

export function rng(seed) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const ROOFS = ['#7a5c58', '#5f6b7a', '#7d7466', '#5d7363', '#8a6f4e', '#6b5f78', '#787878'];
const CAR_COLORS = ['#e05d5d', '#5d9be0', '#e0c45d', '#d0d4da', '#6fcf8a', '#c27be0', '#e0905d', '#3c4450'];

// The original 5x5-block grid city, now with lane profiles:
//   main horizontal road (row 2): 2+2 lanes split by a 2 m barrier
//   main vertical road (column 3): 2+2 lanes
//   ring road round the edge: 1+1 wide lanes (buses and lorries use these and the main roads)
//   everything else: 1+1 lanes with a parking lane on each side
// Buildings, parks, parking lots and crates are generated exactly as before.
export function gridLevel(seed = 1996) {
    const PITCH = 56, ROAD = 14, N = 5, SIDEWALK = 3;
    const MAIN_ROWS = [2], MAIN_COLS = [3], EXTRA_LIGHTS = [[1, 4], [4, 1]];
    const r = rng(seed);
    const id = (i, j) => `n${i}_${j}`;
    const level = {
        version: 1, name: 'Grid city', seed,
        settings: { traffic: 30, parkingDensity: 0.35 },
        bounds: { x0: -ROAD / 2, y0: -ROAD / 2, x1: N * PITCH + ROAD / 2, y1: N * PITCH + ROAD / 2 },
        nodes: [], roads: [], areas: [], buildings: [], trees: [], bushes: [], crates: [], parked: [],
    };

    // ---- roads ----
    const profile = (horizontal, k) => {
        if (horizontal && MAIN_ROWS.includes(k)) return { lanes: { forward: 2, backward: 2 }, laneWidth: 3, median: 2, speedKmh: 50, heavy: true };
        if (!horizontal && MAIN_COLS.includes(k)) return { lanes: { forward: 2, backward: 2 }, laneWidth: 3.5, median: 0, speedKmh: 50, heavy: true };
        // the ring road round the edge: wide lanes, room for buses and lorries to turn
        if (k === 0 || k === N) return { lanes: { forward: 1, backward: 1 }, laneWidth: 7, median: 0, speedKmh: 40, heavy: true };
        return { lanes: { forward: 1, backward: 1 }, laneWidth: 4, median: 0, parking: { forward: true, backward: true }, parkWidth: 3, speedKmh: 40 };
    };
    for (let j = 0; j <= N; j++)
        for (let i = 0; i < N; i++) level.roads.push({ id: `h${j}_${i}`, from: id(i, j), to: id(i + 1, j), sidewalk: SIDEWALK, ...profile(true, j) });
    for (let i = 0; i <= N; i++)
        for (let j = 0; j < N; j++) level.roads.push({ id: `v${i}_${j}`, from: id(i, j), to: id(i, j + 1), sidewalk: SIDEWALK, ...profile(false, i) });

    // ---- junctions ----
    for (let i = 0; i <= N; i++)
        for (let j = 0; j <= N; j++) {
            const h = [i > 0 && `h${j}_${i - 1}`, i < N && `h${j}_${i}`].filter(Boolean);
            const v = [j > 0 && `v${i}_${j - 1}`, j < N && `v${i}_${j}`].filter(Boolean);
            const arms = h.length + v.length;
            const onRow = MAIN_ROWS.includes(j), onCol = MAIN_COLS.includes(i);
            let control;
            if (arms < 3) control = { type: 'none' };
            else if ((onRow && onCol) || EXTRA_LIGHTS.some(([a, b]) => a === i && b === j))
                control = { type: 'lights', phases: [h, v], green: 9, amber: 2, allRed: 1.5, offset: ((i * 7 + j * 13) % 10) * 2.3 };
            else if (!onRow && !onCol && i > 0 && j > 0 && i < N && j < N && (i + j) % 2 === 0) control = { type: 'equal' };
            else {
                // the main road, else the one that carries on (perimeter), else alternate
                const mainH = onRow && !onCol ? true : onCol && !onRow ? false : i === 0 || i === N ? false : j === 0 || j === N ? true : (i + j) % 2 === 1;
                control = { type: 'priority', priority: mainH ? h : v };
            }
            level.nodes.push({ id: id(i, j), x: i * PITCH, y: j * PITCH, control });
        }

    // ---- blocks: houses, parking lots, parks (same random sequence as the old city) ----
    const crate = (x, y, half, angle) => level.crates.push({ x, y, half, angle });
    const blocks = [];
    for (let i = 0; i < N; i++)
        for (let j = 0; j < N; j++) {
            const x0 = i * PITCH + ROAD / 2, x1 = (i + 1) * PITCH - ROAD / 2;
            const y0 = j * PITCH + ROAD / 2, y1 = (j + 1) * PITCH - ROAD / 2;
            const roll = r();
            const type = roll < 0.12 ? 'park' : roll < 0.26 ? 'lot' : 'houses';
            blocks.push({ x0, y0, x1, y1, type });
            const ix0 = x0 + SIDEWALK, iy0 = y0 + SIDEWALK, size = x1 - x0 - 2 * SIDEWALK;
            level.areas.push({ type, polygon: [[ix0, iy0], [ix0 + size, iy0], [ix0 + size, iy0 + size], [ix0, iy0 + size]] });

            if (type === 'houses') {
                const lot = size / 2;
                for (let a = 0; a < 2; a++)
                    for (let b = 0; b < 2; b++) {
                        const lx = ix0 + a * lot, ly = iy0 + b * lot;
                        if (r() < 0.85) {
                            const hl = 4 + r() * (lot / 2 - 4.5), hw = 4 + r() * (lot / 2 - 4.5);
                            const cx = lx + lot / 2 + (r() - 0.5) * (lot - 2 * hl - 1);
                            const cy = ly + lot / 2 + (r() - 0.5) * (lot - 2 * hw - 1);
                            level.buildings.push({ x: cx, y: cy, hl, hw, angle: 0, color: ROOFS[Math.floor(r() * ROOFS.length)] });
                        } else {
                            for (let k = 0, n = 2 + Math.floor(r() * 4); k < n; k++)
                                crate(lx + 3 + r() * (lot - 6), ly + 3 + r() * (lot - 6), 0.5 + r() * 0.4, r() * 3);
                        }
                    }
            } else if (type === 'lot') {
                for (const [y, ang] of [[iy0 + 3, Math.PI / 2], [iy0 + size - 3, -Math.PI / 2]])
                    for (let x = ix0 + 2; x < ix0 + size - 1; x += 3.2)
                        if (r() < 0.6) {
                            const preset = pickWeighted(PARKING_MIX, r);
                            const recolor = preset === 'sedan' || preset === 'wagon' || preset === 'classic';
                            const color = recolor ? CAR_COLORS[Math.floor(r() * CAR_COLORS.length)] : undefined;
                            level.parked.push({ x, y, angle: ang + (r() - 0.5) * 0.08, preset, color });
                        }
                for (let k = 0; k < 4; k++)
                    crate(ix0 + 4 + r() * (size - 8), iy0 + size / 2 + (r() - 0.5) * 6, 0.6, r() * 3);
            } else {
                for (let k = 0, n = 6 + Math.floor(r() * 6); k < n; k++)
                    level.trees.push({ x: ix0 + 2 + r() * (size - 4), y: iy0 + 2 + r() * (size - 4), canopy: 1.8 + r() * 1.2 });
            }
        }
    // a few loose crates on the pavements
    for (let k = 0; k < 25; k++) {
        const b = blocks[Math.floor(r() * blocks.length)];
        const side = Math.floor(r() * 4), t = r();
        const x = side < 2 ? b.x0 + t * (b.x1 - b.x0) : side === 2 ? b.x0 + 1.5 : b.x1 - 1.5;
        const y = side >= 2 ? b.y0 + t * (b.y1 - b.y0) : side === 0 ? b.y0 + 1.5 : b.y1 - 1.5;
        crate(x, y, 0.5, r() * 3);
    }

    // ---- bushes (their own random numbers, as before) ----
    const rb = rng(77);
    const clear = (x, y, m) => !level.buildings.some((h) => Math.abs(x - h.x) < h.hl + m && Math.abs(y - h.y) < h.hw + m);
    for (const b of blocks) {
        if (b.type === 'lot') continue;
        const ix0 = b.x0 + SIDEWALK + 1, iy0 = b.y0 + SIDEWALK + 1, size = b.x1 - b.x0 - 2 * SIDEWALK - 2;
        const n = b.type === 'park' ? 10 + Math.floor(rb() * 8) : 4 + Math.floor(rb() * 5);
        for (let k = 0, tries = 0; k < n && tries < n * 8; tries++) {
            const x = ix0 + rb() * size, y = iy0 + rb() * size;
            if (!clear(x, y, 1.5)) continue;
            level.bushes.push({ x, y, rot: rb() * Math.PI * 2 });
            k++;
        }
    }

    // the player starts on the main road, outer lane, heading east
    level.player = { x: 2 * PITCH + 0.3 * PITCH, y: 2 * PITCH - (1 + 1.5 * 3), angle: 0 };
    return level;
}

// Round coordinates so the JSON stays readable.
export function tidy(level) {
    return JSON.parse(JSON.stringify(level, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v)));
}
