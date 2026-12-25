// The race itself: cars, jumps, weapons, damage, laps and who wins.
// Pure simulation (no drawing, no sound); it reports what happens in
// `events`, which the renderer and the audio pick up. Runs in Node too.
import { v2, add, sub, mul, dot, len, fromAngle } from '../vec.js';
import { Car } from '../car.js';
import { collideAll } from '../collide.js';
import { SpatialGrid } from '../spatial.js';
import { rng } from '../level.js';
import { pickWeighted } from '../vehicles.js';
import { raceConfig, UPGRADES, GEAR, ITEM_MIX } from './cars.js';
import { DIRT, OFF, WATER, SNOW, ICE, GRIP, locate, loose } from './track.js';
import { RaceDriver } from './driver.js';
import { FOES, FoeDriver, CRIPPLED, CAPTURE_TIME } from './foes.js';

const G = 11;               // m/s²: a bit more than real, jumps feel snappier
const COUNTDOWN = 3.5;
const GUNS_HOT = 5;         // s after the start before anyone may shoot
const GUN_RATE = 9, GUN_DAMAGE = 1.5, BULLET_SPEED = 130, BULLET_LIFE = 0.55;
const ROCKET_TURN = 2.9;
const ITEM_RESPAWN = 14;
const OIL_LIFE = 45;
const SAFE_GEAR = 1.2;      // s before your own mine / oil can hurt you
// Getting the player back into the race after a crash
const STUCK_TIME = 1.4;     // s pushing against something
const LOST_TIME = 2;        // s off the road or the wrong way round
const WALL_DAMAGE = 0.3;    // walls cost the player speed rather than the race
const RESCUE_AHEAD = 14, RESCUE_SPEED = 20, RESCUE_WAIT = 7; // m, m/s, s between two that also move you ahead
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Point p inside an oriented box e (grown by m)?
export function inBox(e, p, m = 0) {
    const c = Math.cos(e.body.angle), s = Math.sin(e.body.angle), dx = p.x - e.body.pos.x, dy = p.y - e.body.pos.y;
    return Math.abs(dx * c + dy * s) <= e.halfL + m && Math.abs(-dx * s + dy * c) <= e.halfW + m;
}

export class Race {
    // entries: [{ car: CARS entry, upgrades, kit, player }], in grid order
    constructor(track, entries, { laps = 3, seed = 1, skill = 0.9, hunt = null } = {}) {
        this.track = track;
        this.laps = laps;
        // a hunt: no race, but a target to stop (and an escort in the way)
        this.hunt = hunt;
        this.target = null;
        this.capture = 0; this.barrelT = 5;
        this.hotAt = hunt ? 3 : GUNS_HOT;
        this.rand = rng(seed);
        this.t = -COUNTDOWN;
        this.step = 0;
        this.events = [];
        this.bullets = []; this.rockets = []; this.mines = []; this.oils = []; this.fuses = [];
        this.clutter = track.clutter;
        this.over = false;
        this.bestLap = null;
        // the field stays close to the player, so its fire has to hurt less
        this.mercy = Math.max(0.35, Math.min(0.8, 0.35 + (skill - 0.72) * 1.3));
        this.tall = track.statics.filter((s) => s.tall > 2.5);
        this.statGrid = new SpatialGrid(24);
        // long things go in several cells' reach: remember the biggest radius
        this.statGrid.rebuild(track.statics.filter((s) => s.kind !== 'edge'));
        this.items = track.items.map((p) => ({ ...p, type: pickWeighted(ITEM_MIX, this.rand), wait: 0 }));
        this.racers = entries.map((e, i) => this.makeRacer(e, track.grid[i], skill));
        this.player = this.racers.find((r) => r.isPlayer) ?? null;
        if (hunt) {
            this.mercy = 0.3 + (skill - 0.7) * 0.5;
            const P = this.player;
            P.hp = P.maxHp = Math.round(P.maxHp * hunt.toughness);
            const enter = ([kind, s, lat]) => {
                const q = track.main.at(s, lat);
                const rc = this.makeRacer({ car: FOES[kind], role: true, slot: { ds: s - hunt.target[1], lat } }, { x: q.x, y: q.y, angle: Math.atan2(q.ty, q.tx), dist: s }, skill);
                this.racers.push(rc);
                return rc;
            };
            this.target = enter(hunt.target);
            hunt.foes.forEach(enter);
        }
    }

    makeRacer(e, spot, skill) {
        const cfg = raceConfig(e.car, e.upgrades), car = new Car(cfg), up = e.upgrades ?? {}, kit = e.kit ?? {};
        car.body.pos = v2(spot.x, spot.y);
        car.body.angle = spot.angle;
        const hp = Math.round(e.car.hp * (1 + (up.armour ?? 0) * UPGRADES.armour.per));
        const rc = {
            def: e.car, name: e.car.name, color: e.car.color, isPlayer: !!e.player, foe: !!e.role, slot: e.slot, up, car, base: { ...car.cfg },
            hp, maxHp: hp, gunMul: 1 + (up.guns ?? 0) * UPGRADES.guns.per, ram: (up.ram ?? 0) * UPGRADES.ram.per,
            ammo: 120 + (kit.ammo ?? 0) * GEAR.ammo.kit, rocket: kit.rocket ?? 0, mine: kit.mine ?? 0, oil: kit.oil ?? 0,
            nitro: Math.min(100, 20 + (kit.nitro ?? 0) * GEAR.nitro.kit), shield: 0,
            z: 0, vz: 0, air: false, slick: 0, burn: 0, gunWait: 0, gunSide: 1, gearWait: 0, boosting: false,
            dist: spot.dist, lap: -1, lapStart: 0, lapTimes: [], finished: null, dead: null, off: 0, place: 0,
            kills: 0, lastHit: null, lastHitT: -99, sunk: 0, input: {}, surf: 1, stuck: 0, lost: 0, rescued: -99, blastT: -99,
        };
        car.racer = rc;
        if (e.role) { rc.ram = e.car.ram ?? 0; rc.ammo = rc.rocket = rc.mine = rc.oil = 9999; rc.gunMul = 0.8; }
        rc.ai = new (e.role ? FoeDriver : RaceDriver)(rc, this, skill * (0.96 + this.rand() * 0.08));
        return rc;
    }

    // Escort cars still in the fight
    get escort() { return this.racers.filter((r) => r.foe && r !== this.target && !r.dead); }
    get alive() { return this.racers.filter((r) => !r.dead); }
    // Finished first, then those still racing by distance, then the wrecks (last to die first).
    ranking() {
        const key = (r) => (r.finished ? [0, r.finished] : r.dead ? [2, -r.dead] : [1, -r.dist]);
        return [...this.racers].sort((a, b) => { const p = key(a), q = key(b); return p[0] - q[0] || p[1] - q[1]; });
    }
    emit(type, data = {}) { this.events.push({ type, ...data }); }

    // ---------- main step ----------
    tick(dt, playerInput) {
        this.t += dt;
        this.step++;
        const go = this.t >= 0;
        for (const rc of this.racers) {
            if (rc.dead) { this.coast(rc, dt); continue; }
            const input = rc.isPlayer && !rc.finished && playerInput ? playerInput : rc.ai.control(dt);
            rc.input = go ? input : { throttle: 0, steer: 0, handbrake: true };
            this.drive(rc, dt);
            if (go) this.weapons(rc, dt);
        }
        this.moveClutter(dt);
        this.collisions(dt);
        this.projectiles(dt);
        this.traps(dt);
        if (this.step % 4 === 0) {
            this.pickups(dt * 4);
            for (const rc of this.racers) if (!rc.dead) this.progress(rc, dt * 4);
            if (this.hunt) this.hunting(dt * 4);
            this.standings();
        }
    }

    // A wreck: slides to a halt.
    coast(rc, dt) {
        const b = rc.car.body;
        b.applyForce(mul(b.vel, -b.mass * 1.8));
        b.torque -= b.inertia * 2.5 * b.angVel;
        b.step(dt);
        if (rc.z > 0) { rc.vz -= G * dt; rc.z = Math.max(0, rc.z + rc.vz * dt); }
    }

    drive(rc, dt) {
        const { car, base, input } = rc, b = car.body, T = this.track;
        const p = b.pos, fwd = fromAngle(b.angle);
        rc.slick = Math.max(0, rc.slick - dt);
        rc.shield = Math.max(0, rc.shield - dt);
        rc.surf = T.surface(p.x, p.y);

        // ---- up and down: ramps and flight ----
        const g = T.ground(p.x, p.y);
        if (rc.air) {
            rc.vz -= G * dt;
            rc.z += rc.vz * dt;
            if (rc.z <= g) {
                const hard = -rc.vz;
                rc.z = g; rc.air = false; rc.vz = 0;
                this.emit('land', { rc, hard });
                if (hard > 8) this.hurt(rc, (hard - 8) * 3, null, 'esés');
            }
        } else if (g > rc.z + 0.45) {
            // drove into the tall end or the side of a ramp
            const back = mul(b.vel, -0.35);
            b.pos = sub(p, mul(b.vel, dt * 3));
            b.vel = back;
        } else if (g < rc.z - 0.2) {
            rc.air = true;                      // off the lip
            rc.airT = 0;
            this.emit('jump', { rc });
        } else {
            rc.vz = Math.max(0, (g - rc.z) / dt); // climbing speed carries on into the jump
            rc.z = g;
        }
        if (!rc.air && rc.surf === WATER && rc.z < 0.1) { this.sink(rc); return; }

        // ---- nitro ----
        rc.boosting = !!input.nitro && rc.nitro > 0 && !rc.air && input.throttle >= 0;
        if (rc.boosting) rc.nitro = Math.max(0, rc.nitro - dt * 24);

        if (rc.air) {
            // no tyres on the ground: just fly (a touch of steering in the air)
            b.angVel += (input.steer * 1.2 - b.angVel) * Math.min(1, dt * 2);
            b.step(dt);
            return;
        }
        // ---- surface ----
        let grip = GRIP[rc.surf], drag = 1, pull = 1, stop = 1; // pull, stop: engine and brakes
        const tyres = base.lateralDamping / base.mass / 2.9; // better tyres also help off the road
        if (rc.surf === DIRT) drag = 1.12;
        if (rc.surf === OFF) drag = 2.6 / Math.max(0.9, tyres);
        if (rc.surf === SNOW) { pull = 0.92; stop = 0.75; }
        if (rc.surf === ICE) { pull = 0.7; stop = 0.35; }
        if (rc.slick > 0) grip *= 0.13;
        car.cfg.lateralDamping = base.lateralDamping * grip;
        car.cfg.rollingDamping = base.rollingDamping * drag;
        car.cfg.brakeForce = base.brakeForce * stop;
        car.cfg.engineForce = base.engineForce * pull * (rc.boosting ? 1.55 : 1) * (rc.ai.boost ?? 1);
        // Brake and steer at speed: the tail lets go and the car swings round. It
        // keeps sliding for a moment after the brake, so power carries it through.
        const f0 = fromAngle(b.angle), v0 = dot(b.vel, f0);
        if (input.slide && Math.abs(input.steer) > 0.5 && v0 > 9) { rc.drift = 0.4; }
        else rc.drift = Math.max(0, (rc.drift ?? 0) - dt);
        if (rc.drift > 0) {
            car.gripLoss = 1;
            car.cfg.lateralDamping *= 0.62;
            car.cfg.brakeForce *= 0.2;
            const turn = Math.abs(input.steer) > 0.15 ? input.steer * 3.6 : 0;
            b.angVel += (turn - b.angVel) * Math.min(1, dt * 7);
        }
        car.update({ throttle: input.throttle, steer: input.steer, handbrake: !!input.handbrake }, dt);
        if (rc.burn > 0) { rc.burn -= dt; this.hurt(rc, 9 * dt, rc.burnBy, 'tűz', true); }
    }

    sink(rc) {
        const p = rc.car.body.pos;
        this.emit('splash', { x: p.x, y: p.y, rc });
        this.hurt(rc, 22, rc.lastHitT > this.t - 3 ? rc.lastHit : null, 'víz', true);
        if (rc.dead) return;
        if (rc.isPlayer) this.rescue(rc); else this.respawn(rc, 34);
    }

    // Back on the road, `back` metres behind where we got to.
    respawn(rc, back = 6, speed = 6) {
        const T = this.track, b = rc.car.body;
        // not on top of someone or something: try beside it, then further back
        const free = (q) => !this.racers.some((o) => o !== rc && Math.hypot(o.car.body.pos.x - q.x, o.car.body.pos.y - q.y) < 5.5) && !this.blocked(q) && T.surface(q.x, q.y) !== WATER && T.ground(q.x, q.y) === 0;
        let q = null;
        for (let i = 0; i < 8 && !q; i++, back += q ? 0 : 6) q = [0, 4, -4].map((lat) => T.main.at(rc.dist - back, lat)).find(free);
        q ??= T.main.at(rc.dist - back);
        b.pos = v2(q.x, q.y); b.vel = mul(v2(q.tx, q.ty), speed); b.angle = Math.atan2(q.ty, q.tx); b.angVel = 0;
        rc.z = rc.vz = 0; rc.air = false; rc.slick = 0; rc.off = 0; rc.burn = 0; rc.stuck = rc.lost = 0; rc.wrong = false;
        rc.dist -= back;
        rc.shield = Math.max(rc.shield, 1.5);
        rc.ai.reset();
        this.emit('respawn', { rc });
    }

    // Loose things or a mine where we'd like to put a car?
    blocked(q) {
        return this.clutter.some((c) => c.kind !== 'cone' && Math.hypot(c.body.pos.x - q.x, c.body.pos.y - q.y) < 4.5) || this.mines.some((m) => Math.hypot(m.x - q.x, m.y - q.y) < 6);
    }
    // The player's way back: a little ahead and already rolling, so that a
    // crash doesn't decide the race. Not over and over, or it would be a shortcut.
    rescue(rc) {
        const fresh = this.t - rc.rescued > RESCUE_WAIT;
        rc.rescued = this.t;
        this.respawn(rc, fresh ? -RESCUE_AHEAD : 0, fresh ? RESCUE_SPEED : RESCUE_SPEED / 2);
        rc.shield = Math.max(rc.shield, 2.5);
    }
    // Every few steps: does the player need it?
    watch(rc, h, dt) {
        const b = rc.car.body, v = len(b.vel);
        rc.stuck = this.t > 1 && v < 2.5 && rc.input.throttle ? rc.stuck + dt : Math.max(0, rc.stuck - dt * 2);
        const away = !h || h.d > h.path.width / 2 + 5, back = h && dot(fromAngle(b.angle), v2(h.q.tx, h.q.ty)) < -0.3 && rc.input.throttle > 0;
        rc.lost = !rc.air && (away || rc.wrong || (back && v < 6)) ? rc.lost + dt : 0;
        if (rc.stuck > STUCK_TIME || rc.lost > LOST_TIME) this.rescue(rc);
    }
    // Glance off a wall instead of stopping dead: keep the speed along it and
    // bring the nose round to the road.
    glance(rc, was, d, dv) {
        const b = rc.car.body, n = mul(d, 1 / dv), into = dot(was, n), along = sub(was, mul(n, into)), l = len(along);
        if (l < 4) return;
        const t = mul(along, 1 / l), now = dot(b.vel, t);
        if (now < l * 0.93) b.vel = add(b.vel, mul(t, l * 0.93 - now));
        const turn = wrapPi(Math.atan2(t.y, t.x) - b.angle);
        if (Math.abs(turn) < 1.3) b.angVel = b.angVel * 0.3 + turn * 3.5;
    }

    // ---------- collisions and damage ----------
    collisions() {
        const low = [], high = [], before = new Map();
        for (const rc of this.racers) { (rc.z > 0.95 ? high : low).push(rc.car); before.set(rc.car, rc.car.body.vel); }
        for (const c of this.clutter) before.set(c, c.body.vel);
        collideAll([...low, ...this.clutter], this.track.statics);
        if (high.length) collideAll(high, this.tall); // over barriers and crates, not over houses
        for (const rc of this.racers) {
            const b = rc.car.body, d = sub(b.vel, before.get(rc.car)), dv = len(d);
            if (dv < 2.5) continue;
            const at = b.pos;
            this.emit('bump', { rc, dv });
            if (rc.dead) continue;
            // who did it? the closest other racer touching us
            let other = null, od = Infinity;
            for (const o of this.racers) {
                const dd = len(sub(o.car.body.pos, at));
                if (o !== rc && dd < o.car.radius + rc.car.radius + 0.4 && dd < od) { od = dd; other = o; }
            }
            // hit on the nose (pushed backwards): the ram takes it, and gives it
            const nose = dot(d, fromAngle(b.angle)) < -0.6 * dv;
            if (rc.isPlayer && !other) this.glance(rc, before.get(rc.car), d, dv);
            let dmg = (dv - 2.5) * 1.7 * (nose ? 1 - rc.ram * 0.8 : 1);
            if (rc.isPlayer && !other) dmg *= WALL_DAMAGE;
            if (other && !other.dead) {
                const toUs = sub(at, other.car.body.pos), theirNose = dot(toUs, fromAngle(other.car.body.angle)) > 0.75 * len(toUs);
                if (theirNose) dmg *= 1 + other.ram * 1.6;
            }
            if (rc === this.target && !(other && other.isPlayer)) continue; // it shrugs off wrecks
            if (this.hunt && other) dmg *= Math.min(1.6, Math.max(0.35, other.car.cfg.mass / rc.car.cfg.mass));
            this.hurt(rc, dmg, other, 'ütközés');
        }
        const gone = new Set();
        for (const c of this.clutter) {
            const dv = len(sub(c.body.vel, before.get(c)));
            if (dv > 4) this.emit('knock', { kind: c.kind, x: c.body.pos.x, y: c.body.pos.y, dv });
            if (c.kind === 'barrel' && dv > 9) this.fuse(c, 0.05);
            else if (c.kind === 'bomb' && dv > 1.2 && !c.fused) { this.emit('tick', { x: c.body.pos.x, y: c.body.pos.y }); this.fuse(c, 1.1); } // knocked awake
            else if (c.kind === 'crate' && dv > 13) gone.add(c);
        }
        for (const c of gone) this.smash(c);
    }
    smash(c) {
        this.clutter = this.clutter.filter((x) => x !== c);
        this.emit('smash', { kind: c.kind, x: c.body.pos.x, y: c.body.pos.y, vel: c.body.vel });
    }
    hitClutter(c, dmg, by) {
        c.hp -= dmg;
        if (c.hp > 0) return;
        if (c.kind === 'barrel' || c.kind === 'bomb') { c.by = by; c.fused = false; this.fuse(c, 0); } else this.smash(c);
    }
    // Something about to go off (chain reactions run a moment apart).
    fuse(thing, delay) { if (!thing.fused) { thing.fused = true; this.fuses.push({ thing, at: this.t + delay }); } }

    moveClutter(dt) {
        let wet = null;
        for (const c of this.clutter) {
            const b = c.body;
            if (b.vel.x * b.vel.x + b.vel.y * b.vel.y < 1e-4 && Math.abs(b.angVel) < 1e-3) continue;
            b.applyForce(mul(b.vel, -b.mass * c.drag));
            b.torque -= b.inertia * c.drag * b.angVel;
            b.step(dt);
            if (this.track.surface(b.pos.x, b.pos.y) === WATER) (wet ??= new Set()).add(c);
        }
        if (wet) {
            for (const c of wet) this.emit('splash', { x: c.body.pos.x, y: c.body.pos.y });
            this.clutter = this.clutter.filter((c) => !wet.has(c));
        }
    }

    hurt(rc, dmg, by, how, quiet = false) {
        if (rc.dead || rc.finished || dmg <= 0) return;
        if (rc.foe && by?.foe) return; // they don't hurt each other
        if (by && by !== rc) { rc.lastHit = by; rc.lastHitT = this.t; }
        if (rc.shield > 0) return;
        if (how === 'robbanás') rc.blastT = this.t;
        if (rc.isPlayer && by && by !== rc) dmg *= this.mercy;
        rc.hp -= dmg;
        if (!quiet) this.emit('hurt', { rc, dmg, how });
        if (rc.hp > 0) return;
        rc.hp = 0;
        rc.dead = this.t + 0.001;
        const killer = by && by !== rc ? by : rc.lastHitT > this.t - 5 ? rc.lastHit : null;
        if (killer && rc !== this.target) killer.kills++;
        this.emit('kill', { rc, killer, how });
        const p = rc.car.body.pos;
        if (rc === this.target) { this.explode(p.x, p.y, 10, 13, rc, rc); for (const k of [0.25, 0.5, 0.8]) this.fuses.push({ thing: { kind: 'boom', x: p.x + (this.rand() - 0.5) * 9, y: p.y + (this.rand() - 0.5) * 9 }, at: this.t + k }); }
        else this.explode(p.x, p.y, 16, 7, killer ?? rc, rc);
    }

    explode(x, y, power, radius, by, except = null) {
        this.emit('explosion', { x, y, radius });
        const at = v2(x, y);
        const push = (e, k) => {
            const d = sub(e.body.pos, at), l = Math.max(0.5, len(d));
            if (l > radius + e.radius) return 0;
            const f = Math.max(0.15, 1 - Math.max(0, l - e.radius) / radius);
            e.body.vel = add(e.body.vel, mul(d, (k * f) / l));
            e.body.angVel += (this.rand() - 0.5) * k * 0.5 * f;
            return f;
        };
        for (const rc of this.racers) if (rc !== except && rc.z < 3) {
            const f = push(rc.car, 9 * Math.min(1.2, 1500 / rc.car.cfg.mass));
            if (f) this.hurt(rc, power * f, by, 'robbanás');
        }
        for (const c of this.clutter) {
            const f = push(c, 14);
            if (!f || c.fused) continue;
            if (c.kind === 'barrel' || c.kind === 'bomb') { c.by = by; this.fuse(c, 0.12 + this.rand() * 0.15); } else if (f > 0.7 && c.kind === 'crate') this.fuse(c, 0);
        }
        for (const m of this.mines) if (Math.hypot(m.x - x, m.y - y) < radius) this.fuse(m, 0.15);
        for (const o of this.oils) if (!o.fire && Math.hypot(o.x - x, o.y - y) < radius + o.r) { o.fire = 7; o.fireBy = by; this.emit('ignite', { x: o.x, y: o.y }); }
    }

    // ---------- weapons ----------
    weapons(rc, dt) {
        const { input } = rc, b = rc.car.body, f = fromAngle(b.angle), side = v2(-f.y, f.x);
        rc.gunWait -= dt; rc.gearWait -= dt;
        rc.firing = false;
        if (rc.finished) return;
        const hot = this.t > this.hotAt;
        if (input.flame && hot) this.flame(rc, input.aim, dt);
        rc.flaming = !!input.flame && hot;
        if (input.gun && hot && rc.ammo > 0) {
            rc.firing = true;
            if (rc.gunWait <= 0) {
                rc.gunWait = 1 / GUN_RATE;
                rc.ammo--;
                rc.gunSide *= -1;
                const swivel = input.aim !== undefined; // a turret fires from the roof, any way it likes
                const from = swivel ? add(b.pos, mul(fromAngle(input.aim), 1.6)) : add(add(b.pos, mul(f, rc.car.halfL + 0.3)), mul(side, rc.gunSide * rc.car.halfW * 0.55));
                const a = (swivel ? input.aim : b.angle) + (this.rand() - 0.5) * (swivel ? 0.09 : 0.045);
                this.bullets.push({ x: from.x, y: from.y, z: rc.z, vx: Math.cos(a) * BULLET_SPEED + b.vel.x, vy: Math.sin(a) * BULLET_SPEED + b.vel.y, life: BULLET_LIFE, by: rc, dmg: GUN_DAMAGE * rc.gunMul });
                this.emit('shot', { x: from.x, y: from.y, a, rc });
            }
        }
        if (rc.gearWait > 0 || !hot) return;
        if (input.rocket && rc.rocket > 0) {
            rc.rocket--; rc.gearWait = 0.45;
            const a = input.aim ?? b.angle, p = add(b.pos, mul(fromAngle(a), rc.car.halfL + 0.8)), v = Math.max(18, dot(b.vel, fromAngle(a))) + 8;
            this.rockets.push({ x: p.x, y: p.y, a, v, life: 4.2, by: rc, target: rc.foe ? this.player : this.lock(rc) });
            this.emit('rocket', { x: p.x, y: p.y, rc });
        } else if (input.mine && rc.mine > 0) {
            rc.mine--; rc.gearWait = 0.45;
            const p = sub(b.pos, mul(f, rc.car.halfL + 1.1));
            this.mines.push({ x: p.x, y: p.y, by: rc, at: this.t });
            this.emit('drop', { x: p.x, y: p.y, rc, what: 'mine' });
        } else if (input.oil && rc.oil > 0) {
            rc.oil--; rc.gearWait = 0.45;
            const p = sub(b.pos, mul(f, rc.car.halfL + 2.6));
            this.oils.push({ x: p.x, y: p.y, r: 3.1, by: rc, at: this.t, fire: 0, seed: this.rand() * 100 });
            this.emit('drop', { x: p.x, y: p.y, rc, what: 'oil' });
        }
    }
    // Flamethrower: a short jet from the side.
    flame(rc, a, dt) {
        const b = rc.car.body, f = fromAngle(a);
        for (const o of this.racers) {
            if (o === rc || o.dead || o.foe) continue;
            const d = sub(o.car.body.pos, b.pos), l = len(d);
            if (l < 10 && dot(d, f) > l * 0.8) { o.burn = Math.max(o.burn, 0.7); o.burnBy = rc; }
        }
    }
    // Rocket target: the nearest live rival in front of the car.
    lock(rc, range = 95) {
        const b = rc.car.body, f = fromAngle(b.angle);
        let best = null, bs = Infinity;
        for (const o of this.racers) {
            if (o === rc || o.dead || o.finished) continue;
            const d = sub(o.car.body.pos, b.pos), l = len(d);
            if (l > range || dot(d, f) < l * 0.62) continue;
            const score = l * (2 - dot(d, f) / l);
            if (score < bs) { bs = score; best = o; }
        }
        return best;
    }

    projectiles(dt) {
        for (const k of this.bullets) {
            k.life -= dt;
            k.x += k.vx * dt; k.y += k.vy * dt;
            for (const rc of this.racers) if (rc !== k.by && Math.abs(rc.z - k.z) < 1.6 && !(rc.foe && k.by.foe) && Math.abs(rc.car.body.pos.x - k.x) < rc.car.radius + 1 && inBox(rc.car, k, 0.25)) {
                k.life = 0;
                this.hurt(rc, k.dmg, k.by, 'géppuska', true);
                this.emit('spark', { x: k.x, y: k.y, metal: true, rc });
                break;
            }
            if (k.life > 0 && k.z < 1) for (const c of this.clutter) if (Math.abs(c.body.pos.x - k.x) < 2 && inBox(c, k, 0.1)) {
                k.life = 0;
                c.body.applyImpulse(v2(k.vx * 0.6, k.vy * 0.6), v2(k.x, k.y));
                this.hitClutter(c, k.dmg, k.by);
                this.emit('spark', { x: k.x, y: k.y });
                break;
            }
            if (k.life > 0 && this.solidAt(k, 0.8)) { k.life = 0; this.emit('spark', { x: k.x, y: k.y, metal: true }); }
        }
        this.bullets = this.bullets.filter((k) => k.life > 0);

        for (const k of this.rockets) {
            k.life -= dt;
            k.v = Math.min(58, k.v + 34 * dt);
            const t = k.target;
            if (t && !t.dead) {
                const p = t.car.body.pos, d = Math.hypot(p.x - k.x, p.y - k.y), lead = Math.min(0.5, d / 70);
                const want = Math.atan2(p.y + t.car.body.vel.y * lead - k.y, p.x + t.car.body.vel.x * lead - k.x);
                k.a += Math.max(-ROCKET_TURN * dt, Math.min(ROCKET_TURN * dt, wrapPi(want - k.a)));
            } else if (this.step % 20 === 0) k.target = null;
            k.x += Math.cos(k.a) * k.v * dt; k.y += Math.sin(k.a) * k.v * dt;
            const hit = this.racers.find((rc) => rc !== k.by && !rc.dead && !(rc.foe && k.by.foe) && inBox(rc.car, k, 0.6));
            if (hit || k.life <= 0 || this.solidAt(k, 2)) {
                k.life = 0;
                this.explode(k.x, k.y, 32, 6, k.by);
            }
        }
        this.rockets = this.rockets.filter((k) => k.life > 0);
    }
    solidAt(p, tall) {
        for (const s of this.statGrid.near(p, 14)) if (s.tall > tall && inBox(s, p)) return true;
        const b = this.track.bounds;
        return p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1;
    }

    // Mines, oil, fires and fuses.
    traps(dt) {
        for (const m of this.mines) {
            const age = this.t - m.at;
            if (age < 0.5 || m.fused) continue;
            for (const rc of this.racers) {
                if (rc.dead || rc.z > 0.6 || (rc.foe && m.by.foe) || (rc === m.by && age < SAFE_GEAR + 1)) continue;
                if (Math.hypot(rc.car.body.pos.x - m.x, rc.car.body.pos.y - m.y) < rc.car.radius * 0.8 + 0.5) { this.fuse(m, 0); break; }
            }
        }
        for (const o of this.oils) {
            const age = this.t - o.at;
            if (o.fire > 0) { o.fire -= dt; if (o.fire <= 0) o.at = -999; }
            for (const rc of this.racers) {
                if (rc.dead || rc.z > 0.3 || (rc.foe && o.by.foe) || (rc === o.by && age < SAFE_GEAR)) continue;
                if (Math.hypot(rc.car.body.pos.x - o.x, rc.car.body.pos.y - o.y) > o.r + 0.6) continue;
                if (rc.slick < 0.4 && len(rc.car.body.vel) > 6) {
                    rc.car.body.angVel += (this.rand() < 0.5 ? -1 : 1) * (1.5 + this.rand());
                    this.emit('slip', { rc });
                    if (o.by !== rc) { rc.lastHit = o.by; rc.lastHitT = this.t; }
                }
                rc.slick = 1.1;
                if (o.fire > 0) { rc.burn = 1.5; rc.burnBy = o.fireBy; }
            }
        }
        if (this.step % 30 === 0) this.oils = this.oils.filter((o) => this.t - o.at < OIL_LIFE);
        const due = this.fuses.filter((f) => f.at <= this.t);
        if (!due.length) return;
        this.fuses = this.fuses.filter((f) => f.at > this.t);
        for (const { thing } of due) {
            if (thing.kind === 'boom') this.explode(thing.x, thing.y, 6, 9, null);
            else if (thing.kind === 'crate') this.smash(thing);
            else if (thing.kind === 'barrel') {
                this.clutter = this.clutter.filter((c) => c !== thing);
                this.explode(thing.body.pos.x, thing.body.pos.y, 24, 6.5, thing.by ?? null);
            } else if (thing.kind === 'bomb') {
                if (!this.clutter.includes(thing)) continue;
                this.clutter = this.clutter.filter((c) => c !== thing);
                this.emit('nuke', { x: thing.body.pos.x, y: thing.body.pos.y });
                this.explode(thing.body.pos.x, thing.body.pos.y, 40, 16, thing.by ?? null);
            } else {
                this.mines = this.mines.filter((m) => m !== thing);
                this.explode(thing.x, thing.y, 34, 5.5, thing.by);
            }
        }
    }

    pickups(dt) {
        for (const it of this.items) {
            if (it.wait > 0) { it.wait -= dt; if (it.wait <= 0) it.type = pickWeighted(ITEM_MIX, this.rand); continue; }
            for (const rc of this.racers) {
                if (rc.dead || rc.foe || rc.z > 1.4 || Math.hypot(rc.car.body.pos.x - it.x, rc.car.body.pos.y - it.y) > rc.car.radius + 0.4) continue;
                const n = GEAR[it.type].pick;
                if (it.type === 'repair') rc.hp = Math.min(rc.maxHp, rc.hp + n);
                else if (it.type === 'shield') rc.shield = n;
                else if (it.type === 'nitro') rc.nitro = Math.min(100, rc.nitro + n);
                else if (it.type === 'ammo') rc.ammo = Math.max(rc.ammo, Math.min(400, rc.ammo + n));
                else rc[it.type] = Math.max(rc[it.type], Math.min(6, rc[it.type] + n)); // a big car may start with more
                it.wait = this.hunt ? 9 : ITEM_RESPAWN;
                this.emit('pickup', { rc, what: it.type, x: it.x, y: it.y });
                break;
            }
        }
    }

    // ---------- laps and places ----------
    progress(rc, dt) {
        const p = rc.car.body.pos, h = locate(this.track, p.x, p.y, rc.dist);
        const onTrack = h && h.d < h.path.width / 2 + 13;
        if (onTrack && Math.abs(h.dm) < 45) { rc.dist += h.dm; rc.off = 0; }
        else rc.off += dt;
        // heading against the race direction?
        rc.wrong = onTrack && len(rc.car.body.vel) > 5 && dot(rc.car.body.vel, v2(h.q.tx, h.q.ty)) < -4;
        if (rc.isPlayer && !rc.finished) this.watch(rc, h, dt); else if (rc.off > (rc === this.target ? 8 : 4)) this.respawn(rc);
        const lap = Math.floor(rc.dist / this.track.length);
        if (rc.finished || lap <= rc.lap) return;
        if (this.hunt) { rc.lap = lap; return; }
        if (lap > 0) {
            const time = this.t - rc.lapStart;
            rc.lapTimes.push(time);
            const best = !this.bestLap || time < this.bestLap.time;
            if (best) this.bestLap = { time, rc };
            this.emit('lap', { rc, lap, time, best });
        }
        rc.lap = lap;
        rc.lapStart = lap > 0 ? this.t : 0;
        if (lap >= this.laps) {
            rc.finished = this.t;
            this.emit('finish', { rc });
        }
    }
    // ---------- hunts ----------
    hunting(dt) {
        const T = this.target, me = this.player;
        if (T.dead || this.over || this.t < 0) return;
        if (T.def.role !== 'tanker') return;
        const crippled = this.crippled || T.hp < T.maxHp * CRIPPLED; // for good: the mender can't undo it
        if (crippled && !this.crippled) this.emit('crippled', { rc: T });
        this.crippled = crippled;
        // stay right beside it for a while and it's yours
        const b = T.car.body, d = sub(me.car.body.pos, b.pos), f = fromAngle(b.angle), u = dot(d, f), w = Math.abs(-d.x * f.y + d.y * f.x);
        const beside = crippled && !me.dead && Math.abs(u) < 8.5 && w < 6.2;
        this.boarding = beside;
        this.capture = Math.max(0, Math.min(CAPTURE_TIME, this.capture + (beside ? dt : -dt * 0.7)));
        // a hurt tanker sheds barrels
        this.barrelT -= dt;
        if (T.hp < T.maxHp * 0.7 && this.barrelT <= 0 && this.clutter.length < 90) {
            this.barrelT = 4;
            const p = add(b.pos, mul(f, -T.car.halfL - 1.4)), c = loose('barrel', p.x, p.y, this.rand);
            c.body.vel = add(mul(b.vel, 0.45), mul(v2(-f.y, f.x), (this.rand() - 0.5) * 7)); c.by = T;
            this.clutter.push(c);
        }
    }
    standings() {
        this.ranking().forEach((r, i) => (r.place = i + 1));
        if (this.over || this.t < 0) return;
        const alive = this.alive, me = this.player;
        let why = null;
        if (this.hunt) {
            if (this.target.dead) why = 'destroyed';
            else if (this.capture >= CAPTURE_TIME) why = 'captured';
            else if (me.dead) why = 'dead';
            else if (this.hunt.laps && this.target.lap >= this.hunt.laps) why = 'escaped';
        } else if (me ? me.finished : alive.every((r) => r.finished)) why = 'finish';
        else if (me?.dead) why = 'dead';
        else if (alive.length === 1 && this.racers.length > 1) why = 'last';
        if (!why) return;
        this.over = true;
        this.why = why;
        this.emit('over', { why });
    }
}
