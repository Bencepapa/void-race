// A computer opponent: follows the track (sometimes an alternative route),
// slows for bends, steers round trouble and uses its weapons.
import { sub, dot, len, fromAngle } from '../vec.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LINES = [-0.7, -0.35, 0, 0.35, 0.7]; // where across the road to drive (share of the half width)

// Pace (1 = flat out) of a car that is `gap` metres behind the player
// (negative = ahead). Harder opponents wait less.
export function rubberBand(gap, skill) {
    if (gap > 0) return 1 + 0.14 * clamp((gap - 15) / 130, 0, 1);
    const slowest = clamp(0.62 + (skill - 0.72) * 0.75, 0.6, 0.88);
    return 1 - (1 - slowest) * clamp((-gap - 20) / 130, 0, 1);
}

export class RaceDriver {
    constructor(rc, race, skill) {
        Object.assign(this, { rc, race, skill });
        this.boost = 1; this.pace = 1;
        this.mood = race.rand();              // likes shortcuts / fights
        this.line = 0;
        this.think = race.rand() * 0.2;
        this.trigger = 0; this.gearT = 8 + race.rand() * 8;
        this.nitro = false;
        this.reset();
    }
    reset() {
        this.path = this.race.track.main;
        this.s = this.path.closed ? ((this.rc.dist % this.path.length) + this.path.length) % this.path.length : 0;
        this.route = undefined;
        this.stuck = 0; this.reverse = 0; this.tries = 0;
    }

    // Where we are along our path; switch between main road and branches.
    follow() {
        const T = this.race.track, L = T.main.length, p = this.rc.car.body.pos;
        const P = this.path, N = P.pts.length, i0 = Math.round(this.s / P.step);
        let bd = Infinity, bi = i0;
        for (let k = -8; k <= 14; k++) {
            const i = P.closed ? (i0 + k + N) % N : i0 + k;
            const q = P.pts[i];
            if (!q) continue;
            const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
            if (d < bd) { bd = d; bi = i; }
        }
        this.s = P.pts[Math.min(N - 1, bi)].s;
        this.away = Math.sqrt(bd);
        if (P === T.main) {
            for (const b of T.branches) {
                const to = ((b.aS - this.s) % L + L) % L;
                if (to < 50 && this.route === undefined) this.route = this.race.rand() < 0.2 + this.mood * 0.45 ? b : null;
                if (this.route === b && (to < 4 || to > L - 6)) { this.path = b; this.s = 0; }
            }
            // past a turn-off we didn't take: free to choose at the next one
            if (this.route === null && T.branches.every((b) => ((b.aS - this.s) % L + L) % L > 50)) this.route = undefined;
        } else if (this.s >= P.length - 3) { this.path = T.main; this.s = P.bS; this.route = undefined; }
    }
    // Point `d` metres on along the route we'll drive.
    ahead(d, lat = 0) {
        const T = this.race.track, L = T.main.length;
        let P = this.path, s = this.s + d;
        if (P !== T.main && s > P.length) { s = P.bS + s - P.length; P = T.main; }
        else if (P === T.main && this.route) {
            const to = ((this.route.aS - this.s) % L + L) % L;
            if (to < 80 && d > to) { P = this.route; s = d - to; }
        }
        const q = P.at(s, lat * (P.width / 2 - 1.6));
        q.w = P.width;
        return q;
    }

    control(dt) {
        const { rc, race } = this, b = rc.car.body, c = rc.car.cfg, f = fromAngle(b.angle);
        const v = dot(b.vel, f);
        this.follow();
        this.think -= dt;
        if (this.think <= 0) { this.think = 0.15; this.decide(v); }

        // steer at a point ahead (further on when faster)
        const look = clamp(6 + v * 0.42, 7, 24), q = this.ahead(look, this.line);
        const d = sub(q, b.pos), alpha = wrapPi(Math.atan2(d.y, d.x) - b.angle);
        const wheel = Math.atan2(2 * c.wheelbase * Math.sin(alpha), Math.max(4, len(d))) * 1.25 - b.angVel * 0.03;
        let steer = clamp(wheel / c.maxSteer, -1, 1);

        // fastest speed that still makes every bend ahead
        let want = 99;
        const aLat = 19 * this.skill * this.pace;
        for (let x = 2; x < 90; x += 4) {
            const at = this.ahead(x), k = Math.abs(at.k);
            if (k < 0.004) continue;
            want = Math.min(want, Math.sqrt((aLat * Math.max(0.5, at.g)) / k + 2 * (at.g < 1 ? 7 : 11) * Math.max(0, x - 6)));
        }
        if (this.pace < 1) want = Math.min(want, rc.def.top * this.pace);
        if (Math.abs(alpha) > 0.7) want = Math.min(want, 13);
        let throttle = v < want - 0.5 ? 1 : v > want + 2.5 ? -1 : 0.25;
        if (rc.finished) { want = Math.min(want, 16); throttle = v < want ? 0.6 : -0.3; }

        // stuck: back out, and if that keeps failing go back on the road
        if (this.reverse > 0) {
            this.reverse -= dt;
            return { throttle: -1, steer: -steer, handbrake: false };
        }
        if (race.t > 1 && Math.abs(v) < 1.6) this.stuck += dt; else { this.stuck = Math.max(0, this.stuck - dt * 2); if (v > 8) this.tries = 0; }
        if (this.stuck > 1) {
            this.stuck = 0;
            if (++this.tries > 3) { race.respawn(rc); return { throttle: 1, steer: 0 }; }
            this.reverse = 1 + race.rand() * 0.6;
        }
        const nitro = this.nitro && this.pace > 0.97 && want > v + 6 && Math.abs(alpha) < 0.15;
        return { throttle, steer, handbrake: false, nitro, gun: this.gun, ...this.useGear(dt) };
    }

    // A few times a second: which line to take, whether to shoot, how hard to push.
    decide(v) {
        const { rc, race } = this, b = rc.car.body, f = fromAngle(b.angle);
        const half = this.ahead(5).w / 2 - 1.6, reach = clamp(12 + v * 0.9, 15, 50);
        const things = [];
        const add = (x, y, r, cost) => { if (Math.hypot(x - b.pos.x, y - b.pos.y) < reach + 6) things.push({ x, y, r, cost }); };
        for (const m of race.mines) if (m.by !== rc || race.t - m.at > 2) add(m.x, m.y, 1.2, 9);
        for (const o of race.oils) if (o.by !== rc || race.t - o.at > 2) add(o.x, o.y, o.r, 6);
        for (const c of race.clutter) add(c.body.pos.x, c.body.pos.y, 0.8, c.kind === 'cone' ? 0.2 : c.kind === 'bomb' ? 12 : c.kind === 'barrel' ? 4 : 2);
        for (const c of race.track.craters) add(c.x, c.y, c.r, 3);
        for (const it of race.items) if (it.wait <= 0) add(it.x, it.y, 0.6, it.type === 'repair' && rc.hp > rc.maxHp * 0.9 ? 0 : -1.2);
        for (const o of race.racers) if (o !== rc) {
            const slower = o.dead || dot(o.car.body.vel, f) < v - 2;
            if (slower) add(o.car.body.pos.x, o.car.body.pos.y, 1.6, o.dead ? 9 : 3);
        }
        const cost = LINES.map((l) => Math.abs(l - this.line) * 0.8 + Math.abs(l) * 0.25);
        for (let x = 4; x < reach; x += 3) {
            const q = this.ahead(x);
            for (const h of things) {
                const rx = h.x - q.x, ry = h.y - q.y;
                if (Math.abs(rx * q.tx + ry * q.ty) > 1.6 || h.done) continue;
                h.done = true;
                const lat = -rx * q.ty + ry * q.tx;
                LINES.forEach((l, i) => { if (Math.abs(l * half - lat) < h.r + rc.car.halfW + 0.35) cost[i] += h.cost; });
            }
        }
        this.line = LINES[cost.indexOf(Math.min(...cost))];

        // guns: someone in front, close, and in line
        const fight = race.rand() < 0.1 + this.skill * 0.55;
        const aim = race.lock(rc, 42);
        this.gun = false;
        if (aim && fight && rc.ammo > 0) {
            const d = sub(aim.car.body.pos, b.pos), off = Math.abs(wrapPi(Math.atan2(d.y, d.x) - b.angle));
            this.gun = off < 0.05 + 1.6 / Math.max(6, len(d));
        }
        this.nitro = rc.nitro > 35 ? race.rand() < 0.5 : this.nitro && rc.nitro > 5;
        // keep the field together, as arcade racers do: those ahead of the player
        // ease off the further away they get, those behind push harder
        const me = race.player, gap = me && !me.dead && !me.finished ? me.dist - rc.dist : 0;
        this.pace = rubberBand(gap, this.skill);
        this.boost = (0.9 + this.skill * 0.1) * Math.max(1, this.pace);
    }

    useGear(dt) {
        this.gearT -= dt;
        if (this.gearT > 0) return {};
        this.gearT = 0.6;
        const { rc, race } = this, b = rc.car.body, f = fromAngle(b.angle);
        // the field bunches up round the player: don't let everyone fire at once
        const spare = (o) => o.isPlayer && race.t - o.blastT < 18 - this.skill * 10;
        if (rc.rocket > 0) {
            const t = race.lock(rc, 80);
            if (t && !spare(t) && len(sub(t.car.body.pos, b.pos)) > 14 && race.rand() < 0.3 * this.skill) { this.gearT = 5 / this.skill + race.rand() * 5; return { rocket: true }; }
        }
        if (rc.mine > 0 || rc.oil > 0) {
            const tail = race.racers.some((o) => {
                if (o === rc || o.dead || spare(o)) return false;
                const d = sub(o.car.body.pos, b.pos), l = len(d);
                return l > 6 && l < 28 && dot(d, f) < -0.8 * l;
            });
            if (tail && race.rand() < 0.45) { this.gearT = 5 + race.rand() * 6; return rc.mine > 0 && (rc.oil === 0 || race.rand() < 0.5) ? { mine: true } : { oil: true }; }
        }
        return {};
    }
}
