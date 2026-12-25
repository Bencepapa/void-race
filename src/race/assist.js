// Touch driving: turns a thumb stick and a few buttons into car controls.
// The car accelerates by itself, lifts off for bends and is nudged along the
// road, so the left thumb only aims and the right one is free to fight.
// No DOM in here, so it also runs in Node.
import { dot, fromAngle } from '../vec.js';
import { locate } from './track.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class TouchDriver {
    constructor(race, rc) {
        Object.assign(this, { race, rc });
        this.steer = 0;
        this.look = 0;
        this.road = null;
    }

    // Which way the road goes from here, keeping our place across it, and the
    // fastest speed that still makes the bends ahead.
    readRoad(v) {
        const { race, rc } = this, p = rc.car.body.pos, h = locate(race.track, p.x, p.y, rc.dist);
        if (!h) { this.road = null; return; }
        const { path, q } = h, edge = Math.max(0.5, path.width / 2 - 2.8);
        const lat = (p.y - q.y) * q.tx - (p.x - q.x) * q.ty, to = path.at(q.s + 8 + v * 0.45, clamp(lat, -edge, edge));
        let safe = 99;
        const grip = rc.base.lateralDamping / rc.car.cfg.mass / 2.9; // 1 = an average car on tarmac
        for (let x = 2; x < 80; x += 4) {
            const at = path.at(q.s + x), k = Math.abs(at.k);
            if (k > 0.004) safe = Math.min(safe, Math.sqrt((21 * Math.min(1.2, grip) * Math.max(0.5, at.g)) / k + 2 * (at.g < 1 ? 7 : 12) * Math.max(0, x - 6)));
        }
        this.road = { angle: Math.atan2(to.y - p.y, to.x - p.x), safe, near: h.d < path.width / 2 + 8, dir: Math.atan2(q.ty, q.tx) };
    }

    // stick: { x, y } in -1..1, y up; mode 'point' = the car goes where the
    // stick points on the screen, 'wheel' = left and right only.
    // press: { nitro, brake }
    control(stick, press, dt, mode = 'point') {
        const { rc } = this, b = rc.car.body, v = dot(b.vel, fromAngle(b.angle));
        this.look -= dt;
        if (this.look <= 0 || !this.road) { this.look = 0.05; this.readRoad(Math.max(0, v)); }
        const road = this.road?.near ? this.road : null;
        const toRoad = road ? wrapPi(road.angle - b.angle) : 0;
        const lock = 1 - clamp(v / 110, 0, 0.45);          // less lock at speed
        const turnTo = (a) => (a * (1.5 - clamp(v / 70, 0, 0.6)) - b.angVel * 0.1) / rc.car.cfg.maxSteer;
        const size = Math.hypot(stick.x, stick.y);
        if (this.race.hunt) return this.chase(stick, press, dt, mode, road, v, turnTo, lock);
        let want = 0, off = 0;
        if (mode === 'wheel') {
            const x = Math.abs(stick.x) < 0.1 ? 0 : stick.x;
            want = -x * lock;
            if (Math.abs(toRoad) < 1) want += clamp(turnTo(toRoad), -1, 1) * 0.3 * (1 - Math.abs(x) * 0.7);
        } else if (size > 0.25) {
            off = wrapPi(Math.atan2(stick.y, stick.x) - b.angle);
            // roughly along the road? then follow it; clearly elsewhere: do as told
            const pull = wrapPi(toRoad - off);
            if (road && Math.abs(pull) < 0.9) off += pull * 0.55 * (1 - Math.abs(pull) / 0.9);
            want = clamp(turnTo(off), -lock, lock);
        } else if (Math.abs(toRoad) < 1.2) want = clamp(turnTo(toRoad), -0.35, 0.35); // thumb off: a gentle hand on the wheel
        want = clamp(want, -1, 1);

        let throttle = 1;
        if (press.brake) throttle = -1;
        else if (!press.nitro) {
            if (road && Math.abs(toRoad) < 1.2) throttle = v > road.safe + 6 ? -0.6 : v > road.safe + 1.5 ? 0 : 1;
            if (Math.abs(off) > 1 && v > 14) throttle = Math.min(throttle, -0.3); // tight turn: slow down for it
        }
        if (press.brake && v < -0.5) want = -want;          // backing up: still turn the nose where the stick points
        this.steer += clamp(want - this.steer, -9 * dt, 9 * dt);
        return { throttle, steer: this.steer, slide: !!press.brake };
    }

    // Hunting on the highway: the stick moves us about the road. Forward = flat
    // out, back = slow down, sideways = change lane; and with the target close
    // by, letting go keeps pace with it.
    chase(stick, press, dt, mode, road, v, turnTo, lock) {
        const { race, rc } = this, b = rc.car.body, T = race.target, dir = road ? road.dir : b.angle;
        let on = stick.y, side = -stick.x;                      // wheel: up/down is speed
        if (mode !== 'wheel') { on = stick.x * Math.cos(dir) + stick.y * Math.sin(dir); side = -stick.x * Math.sin(dir) + stick.y * Math.cos(dir); }
        if (Math.abs(side) < 0.12) side = 0;
        const line = road ? (side ? dir : road.angle) : b.angle;
        const want = clamp(turnTo(wrapPi(line + side * (0.6 - clamp(v / 200, 0, 0.25)) - b.angle)), -lock, lock);
        let pace = 99;
        const d = T.car.body.pos, gap = (d.x - b.pos.x) * Math.cos(dir) + (d.y - b.pos.y) * Math.sin(dir), far = Math.hypot(d.x - b.pos.x, d.y - b.pos.y);
        if (on < -0.4) pace = 13;
        else if (on < 0.55 && !T.dead && far < 45) pace = dot(T.car.body.vel, fromAngle(dir)) + clamp(gap * 0.25, -4, 4);
        if (road) pace = Math.min(pace, road.safe);
        let throttle = clamp((pace - v) * 0.4, -0.7, 1);
        if (press.brake) throttle = -1; else if (press.nitro) throttle = 1;
        this.steer += clamp((press.brake && v < -0.5 ? -want : want) - this.steer, -9 * dt, 9 * dt);
        return { throttle, steer: clamp(this.steer, -1, 1), slide: !!press.brake };
    }
}
