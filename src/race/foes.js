// The hunts: a tanker with its escort, and the boss at the end of the campaign.
// What drives there (same shape as CARS), who stands where, and how they fight.
// No drawing in here.
import { sub, dot, fromAngle } from '../vec.js';
import { RaceDriver } from './driver.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// role: what the driver does; gear: what the renderer bolts on
export const FOES = {
    tanker: { id: 'tanker', name: 'Tanker', role: 'tanker', color: '#e8dcc0', length: 15.5, width: 3.2, mass: 15000, top: 34, acc: 7, grip: 12, steer: 0.4, hp: 560 },
    ram: { id: 'ram', name: 'Döfő', role: 'ram', sprite: 's49', gear: 'plough', color: '#ff6a3c', length: 5.2, width: 2.45, mass: 2100, top: 50, acc: 15, grip: 13, steer: 0.52, hp: 95, ram: 0.7 },
    gun: { id: 'gun', name: 'Gépágyús', role: 'gun', sprite: 's16', gear: 'turret', color: '#d9b24a', length: 4.6, width: 2.15, mass: 1300, top: 50, acc: 15, grip: 13, steer: 0.5, hp: 65 },
    rocket: { id: 'rocket', name: 'Rakétás', role: 'rocket', sprite: 's57', gear: 'rack', color: '#d8342b', length: 5.2, width: 2.3, mass: 1700, top: 50, acc: 15, grip: 13, steer: 0.5, hp: 60 },
    miner: { id: 'miner', name: 'Aknarakó', role: 'miner', sprite: 's38', gear: 'crates', color: '#9a7bff', length: 5, width: 2.3, mass: 1600, top: 50, acc: 15, grip: 13, steer: 0.5, hp: 60 },
    flamer: { id: 'flamer', name: 'Lángszórós', role: 'flamer', sprite: 's24', gear: 'flame', color: '#ff9a2e', length: 4.7, width: 2.25, mass: 1500, top: 51, acc: 16, grip: 13.5, steer: 0.52, hp: 75 },
    mender: { id: 'mender', name: 'Szerelő', role: 'mender', sprite: 's70', gear: 'cross', color: '#53e07a', length: 5.6, width: 2.4, mass: 2200, top: 48, acc: 14, grip: 13, steer: 0.5, hp: 80 },
    boss: { id: 'boss', name: 'Vaskirálynő', role: 'boss', sprite: 's68', gear: 'throne', color: '#ff3b6b', length: 7.4, width: 3.3, mass: 4600, top: 51, acc: 15, grip: 13.5, steer: 0.55, hp: 620, ram: 0.45 },
};

// Who takes part: metres ahead of the player's start and across the road.
export const HUNTS = {
    convoy: {
        target: ['tanker', 130, 0], laps: 5,
        foes: [['mender', 114, 0], ['gun', 118, 7], ['gun', 134, -7.5], ['ram', 104, -6], ['flamer', 146, 6.5], ['rocket', 172, 3], ['miner', 160, -4]],
        toughness: 1.7,
    },
    boss: { target: ['boss', 60, 0], laps: null, foes: [['gun', 48, 6], ['ram', 74, -5]], toughness: 1.6 },
};

const LEASH = 34;                  // m a guard strays from its charge along the road
const BOSS_MOVES = ['gun', 'ram', 'miner', 'rocket', 'flamer'];

export class FoeDriver extends RaceDriver {
    constructor(rc, race, skill) {
        super(rc, race, skill);
        this.role = rc.def.role;
        this.lat = this.want = rc.slot.lat;
        this.side = Math.sign(rc.slot.lat) || (race.rand() < 0.5 ? 1 : -1);
        this.t = race.rand() * 3; this.fireT = 1 + race.rand() * 2; this.look = 0;
        this.phase = 'line'; this.phaseT = 2 + race.rand() * 2; this.move = 0;
        this.boost = 1.1; this.aim = null;
    }
    reset() { super.reset(); this.stuckT = 0; }

    // Signed metres along the lap from us to `o` (+ = ahead of us).
    gap(o) { const L = this.race.track.length; let d = (o.dist - this.rc.dist) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }
    // Where across the road something is, seen from our bit of it.
    across(p) { const q = this.path.at(this.s + this.along(p)); return -(p.x - q.x) * q.ty + (p.y - q.y) * q.tx; }
    along(p) { const q = this.path.at(this.s); return (p.x - q.x) * q.tx + (p.y - q.y) * q.ty; }

    control(dt) {
        const { rc, race } = this, b = rc.car.body, f = fromAngle(b.angle), v = dot(b.vel, f), T = race.target, me = race.player;
        this.path = race.track.main; this.route = null;
        this.follow();
        this.t += dt; this.fireT -= dt; this.phaseT -= dt; this.look -= dt;
        const out = { throttle: 0, steer: 0, handbrake: false };

        // ---- where to be: metres ahead of whom, how far across ----
        let ref = T, ds = rc.slot.ds, lat = rc.slot.lat, role = this.role;
        const meNear = me && !me.dead && race.t > 2 && (rc === T || Math.abs(T.ai.gap(me)) < LEASH + 25);
        if (role === 'boss') {
            if (this.phaseT <= 0 && this.phase === 'line') { this.move = (this.move + 1) % BOSS_MOVES.length; this.phaseT = 7 - this.skill; }
            role = BOSS_MOVES[this.move];
        }
        this.now = role;
        const rage = rc === T && rc.hp < rc.maxHp * 0.5;
        if (this.role === 'tanker') { ref = null; lat = 0; }
        else if (meNear && role !== 'mender') {
            const p = this.across(me.car.body.pos);
            ref = me;
            if (role === 'gun') { ds = 5 + Math.sin(this.t * 0.5) * 9; lat = p + this.side * (6.5 + Math.sin(this.t * 0.8) * 1.5); }
            else if (role === 'rocket') { ds = 42; lat = this.side * 5 + Math.sin(this.t * 0.6) * 3; }
            else if (role === 'miner') { ds = 26; lat = p; this.drop(out, p, rage); }
            else if (role === 'flamer') { ds = 1 + Math.sin(this.t * 0.7) * 4; lat = p + this.side * 4.4; }
            else if (role === 'ram') { ds = 0.5; lat = this.ramming(p); }
            this.shoot(out, role, rage);
        } else if (rc === T) { ref = me; ds = 40; }
        if (role === 'mender' && T.hp < T.maxHp && !T.dead && Math.abs(this.gap(T)) < 26) { T.hp = Math.min(T.maxHp, T.hp + 5 * dt); rc.mending = true; } else rc.mending = false;

        // ---- how fast ----
        let want;
        if (!ref) want = race.crippled ? 17 : 28; // the tanker just goes on
        else { const r = ref.car.body, rv = Math.min(rc.def.top, Math.max(ref === me && ref.stuck > 0.2 ? 6 : 10, dot(r.vel, f))), g = this.gap(ref) + ds; want = rv + clamp(g * 0.7, -13, 20);
            // guards don't let themselves be drawn away: never far from what they protect
            if (rc !== T) { const t = this.gap(T), tv = dot(T.car.body.vel, f), lo = t - LEASH, hi = t + LEASH; if (g < lo || t > LEASH) want = Math.max(want, tv + clamp((Math.max(lo, 0) + 4) * 0.8, 2, 20)); else if (g > hi) want = Math.min(want, tv + clamp(hi * 0.7, -13, 20)); } }
        for (let x = 4; x < 70; x += 6) { const k = Math.abs(this.path.at(this.s + x).k); if (k > 0.004) want = Math.min(want, Math.sqrt(22 / k + 22 * Math.max(0, x - 6))); }
        this.boost = want > v + 6 ? 1.35 : 1.1;
        out.throttle = clamp((want - v) * 0.45, -0.8, 1);
        out.nitro = rage && want > v + 8;
        rc.nitro = 100;

        // ---- steering, round whatever is in the way ----
        if (this.look <= 0) { this.look = 0.12; this.want = this.clearLane(lat, v, role); }
        const half = this.path.width / 2 - rc.car.halfW - 0.8;
        this.lat += clamp(clamp(this.want, -half, half) - this.lat, -11 * dt, 11 * dt);
        const q = this.path.at(this.s + clamp(7 + v * 0.4 + rc.car.halfL * 0.6, 8, 30), this.lat), d = sub(q, b.pos), alpha = wrapPi(Math.atan2(d.y, d.x) - b.angle);
        const c = rc.car.cfg, wheel = Math.atan2(2 * c.wheelbase * Math.sin(alpha), Math.max(5, Math.hypot(d.x, d.y))) * 1.3 - b.angVel * 0.04;
        out.steer = clamp(wheel / c.maxSteer, -1, 1);

        // ---- left behind or stuck: rejoin somewhere the player isn't looking ----
        this.stuckT = race.t > 1 && Math.abs(v) < 2 ? this.stuckT + dt : 0;
        const home = rc === T ? me : T, lost = home && !home.dead && Math.abs(this.gap(home)) > (rc === T ? 260 : 110) && (rc === T || Math.abs(this.gap(me)) > 65);
        if (this.stuckT > 1.6 || lost) {
            if (lost) rc.dist += this.gap(home) + (rc === T ? 75 : -38);
            race.respawn(rc, 0, 24);
            this.lat = 0; this.stuckT = 0;
        }
        return out;
    }

    // Line up beside the player, swing in, back off.
    ramming(p) {
        const me = this.race.player, near = Math.abs(this.gap(me)) < 4.5;
        if (this.phase === 'line') {
            if (this.phaseT <= 0 && near) { this.phase = 'hit'; this.phaseT = 0.9; this.race.emit('horn', { rc: this.rc }); }
            return p + this.side * 5.2;
        }
        if (this.phase === 'hit') { if (this.phaseT <= 0) { this.phase = 'back'; this.phaseT = 2; } return p - this.side * 3; }
        if (this.phaseT <= 0) { this.phase = 'line'; this.phaseT = 1.6 + this.race.rand() * 2.2 - this.skill; if (this.race.rand() < 0.3) this.side *= -1; }
        return p + this.side * 7.5;
    }
    drop(out, p, rage) {
        const back = -this.gap(this.race.player);
        if (this.fireT > 0 || back < 12 || back > 45 || Math.abs(this.across(this.rc.car.body.pos) - p) > 3) return;
        this.fireT = (rage ? 2.4 : 4.4) - this.skill + this.race.rand();
        out[this.race.rand() < 0.55 ? 'mine' : 'oil'] = true;
    }
    shoot(out, role, rage) {
        const { rc, race } = this, me = race.player, b = rc.car.body, d = sub(me.car.body.pos, b.pos), l = Math.hypot(d.x, d.y), a = Math.atan2(d.y, d.x);
        rc.turret = a;
        if (race.t < race.hotAt) return;
        if (role === 'gun' && l < 48) {
            // bursts, a bit wide; the pause between them is the time to strike back
            const beat = this.t % 3;
            if (beat < (rage ? 1.7 : 1.15)) { out.gun = true; out.aim = Math.atan2(d.y + me.car.body.vel.y * l / 140 - b.vel.y * l / 140, d.x + me.car.body.vel.x * l / 140 - b.vel.x * l / 140) + Math.sin(this.t * 5) * (0.1 - this.skill * 0.05); }
        } else if (role === 'rocket' && this.fireT <= 0 && l > 14 && l < 90 && race.t - me.blastT > 3) {
            this.fireT = (this.role === 'boss' ? 2.6 : 8.5) - this.skill * 1.5 + race.rand() * 2;
            out.rocket = true; out.aim = a;
        } else if (role === 'flamer' && l < 9.5) { out.flame = true; out.aim = a; }
    }

    // The nearest free bit of road to `lat`.
    clearLane(lat, v, role) {
        const { rc, race } = this, T = race.target, hw = rc.car.halfW, half = this.path.width / 2 - hw - 0.8, reach = 14 + v * 1.1, busy = [];
        const add = (p, r) => { const x = this.along(p); if (x > -rc.car.halfL && x < reach) { const c = this.across(p); if (Math.abs(c) < half + 3) busy.push([c - r - hw - 0.6, c + r + hw + 0.6]); } };
        if (this.role !== 'tanker') {
            for (const h of race.track.hazards) if (Math.abs(h.x - rc.car.body.pos.x) < 80 && Math.abs(h.y - rc.car.body.pos.y) < 80) add(h, h.r);
            for (const c of race.clutter) if (c.kind === 'wreck' || c.kind === 'barrel') add(c.body.pos, c.radius * 0.8);
            for (const o of race.racers) {
                if (o === rc || (o === race.player && !o.dead)) continue;
                const g = this.along(o.car.body.pos), reachO = o.car.halfL + rc.car.halfL + 3;
                if (o.dead) add(o.car.body.pos, 2.4);
                else if (Math.abs(g) < reachO) { const c = this.across(o.car.body.pos), r = o.car.halfW + hw + (o === T ? 1.4 : 0.8); busy.push([c - r, c + r]); }
            }
        }
        lat = clamp(lat, -half, half);
        const free = (x) => Math.abs(x) <= half && !busy.some(([a, b]) => x > a && x < b);
        if (free(lat)) return lat;
        const own = this.across(rc.car.body.pos);
        let best = lat, bc = Infinity;
        for (const [a, b] of busy) for (const x of [a - 0.05, b + 0.05]) if (free(x)) { const cost = Math.abs(x - lat) + Math.abs(x - own) * 0.8; if (cost < bc) { bc = cost; best = x; } }
        return best;
    }
}
export const CRIPPLED = 0.35;      // below this share of its health the tanker limps, and can be taken
export const CAPTURE_TIME = 4;     // s right beside it
