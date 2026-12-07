// Match simulation: passing, pressing, shooting, stamina, keeper dives,
// set pieces and a 90-minute clock that reaches full time.
// Rendering only reads this state; input only sends intents into it.

import { PITCH, GOAL, BALL_R, PLAYER_R, TEAMS, FORMATION, TACTICS,
         DIFFICULTY, MATCH_LENGTHS, TUNING } from "./config.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a, b, t) => a + (b - a) * t;

export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor(seed = 7) {
    this.rng = mulberry(seed);
    this.state = "menu";            // menu | play | goal | setpiece | fulltime
    this.paused = false;
    this.tactic = 0;
    this.difficulty = 1;
    this.lengthIdx = 1;
    this.time = 0;                  // seconds played in this match
    this.banner = null;             // {title, sub, t, dur, team}
    this.particles = [];
    this.events = [];               // sound cues drained by main
    this.shotCharge = 0;
    this.charging = false;
    this.resetMatch();
  }

  get matchSeconds() { return MATCH_LENGTHS[this.lengthIdx].seconds; }
  get minute() { return clamp((this.time / this.matchSeconds) * 90, 0, 90); }
  clockText() {
    const m = Math.floor(this.minute);
    const s = Math.floor((this.minute - m) * 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  homePos(team, slot) {
    const f = FORMATION[slot];
    const fx = team === 0 ? f.x : 1 - f.x;
    return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.y * PITCH.h };
  }

  resetMatch() {
    this.score = [0, 0];
    this.time = 0;
    this.stats = [0, 1].map(() => ({
      shots: 0, onTarget: 0, passes: 0, tackles: 0, possession: 0, shotMap: [],
    }));
    this.players = [];
    for (let team = 0; team < 2; team++) {
      for (let slot = 0; slot < 7; slot++) {
        const home = this.homePos(team, slot);
        this.players.push({
          team, slot, role: FORMATION[slot].role, pace: FORMATION[slot].pace,
          x: home.x, y: home.y, vx: 0, vy: 0, face: TEAMS[team].dir, faceY: 0,
          stamina: 1, tackleCd: 0, kickCd: 0, dive: 0, diveDir: 0,
          runPhase: this.rng() * 6.28, think: this.rng() * 0.4,
        });
      }
    }
    this.ball = { x: 640, y: 378, vx: 0, vy: 0, z: 0, vz: 0,
                  owner: null, receiver: null, lastTouch: 0, trail: [], spin: 0 };
    this.controlled = this.players[3];
    this.kickoff(0);
  }

  kickoff(team) {
    for (const p of this.players) {
      const home = this.homePos(p.team, p.slot);
      p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0; p.dive = 0;
    }
    const taker = this.players[team * 7 + 3];
    taker.x = 640 - TEAMS[team].dir * 18; taker.y = 378;
    this.ball.x = 640; this.ball.y = 378;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.z = 0; this.ball.vz = 0;
    this.ball.owner = taker; this.ball.receiver = null; this.ball.lastTouch = team;
    this.ball.trail.length = 0;
    if (team === 0) this.controlled = taker;
    else this.controlled = this.nearest(0, this.ball);
  }

  startMatch() {
    this.resetMatch();
    this.state = "play";
    this.paused = false;
    this.showBanner("KICK OFF", `${TEAMS[0].name} vs ${TEAMS[1].name} — ${TACTICS[this.tactic].name}`, 1.4, -1);
    this.events.push("whistle");
  }

  showBanner(title, sub, dur = 1.6, team = -1) {
    this.banner = { title, sub, t: 0, dur, team };
  }

  teamPlayers(team) { return this.players.filter((p) => p.team === team); }
  nearest(team, point, exclude = null) {
    let best = null, bd = 1e9;
    for (const p of this.teamPlayers(team)) {
      if (p === exclude || p.role === "GK") continue;
      const d = dist(p, point);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  goalCenter(team) {  // goal this team attacks
    return { x: TEAMS[team].dir > 0 ? PITCH.x + PITCH.w : PITCH.x,
             y: PITCH.y + PITCH.h / 2 };
  }

  // ---- player intents -------------------------------------------------
  passToAim(aim, through = false) {
    const owner = this.ball.owner;
    if (!owner || owner.team !== 0 || this.state !== "play") return;
    let target = null, best = -1e9;
    for (const p of this.teamPlayers(0)) {
      if (p === owner) continue;
      const toP = Math.atan2(p.y - owner.y, p.x - owner.x);
      const toAim = Math.atan2(aim.y - owner.y, aim.x - owner.x);
      let diff = Math.abs(toP - toAim);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      const score = -diff * 420 - dist(owner, p) * 0.25 + (p.x - owner.x) * 0.35;
      if (score > best) { best = score; target = p; }
    }
    if (!target) return;
    const lead = through ? 0.55 : 0.22;
    const tx = target.x + target.vx * lead + (through ? 90 : 0);
    const ty = target.y + target.vy * lead;
    this.kickBall(tx, ty, through ? TUNING.throughSpeed : TUNING.passSpeed, 0);
    this.ball.receiver = target;
    this.stats[0].passes++;
    this.controlled = target;
    this.events.push("kick");
  }

  shoot(aim, power) {
    const owner = this.ball.owner;
    if (!owner || this.state !== "play") return;
    const goal = this.goalCenter(owner.team);
    // Aim mostly at the mouse, pulled toward the goal mouth.
    const tx = lerp(aim.x, goal.x, 0.55);
    const ty = clamp(lerp(aim.y, goal.y, 0.35),
      goal.y - GOAL.mouth / 2 - 26, goal.y + GOAL.mouth / 2 + 26);
    const speed = TUNING.shotMin + (TUNING.shotMax - TUNING.shotMin) * power;
    this.kickBall(tx, ty, speed, 130 + power * 260);
    this.ball.receiver = null;
    this.stats[owner.team].shots++;
    this.stats[owner.team].shotMap.push({
      x: (owner.x - PITCH.x) / PITCH.w, y: (owner.y - PITCH.y) / PITCH.h, team: owner.team,
    });
    this.events.push("kickHard");
  }

  kickBall(tx, ty, speed, vz) {
    const b = this.ball;
    const d = Math.hypot(tx - b.x, ty - b.y) || 1;
    b.vx = ((tx - b.x) / d) * speed;
    b.vy = ((ty - b.y) / d) * speed;
    b.vz = vz;
    b.lastTouch = b.owner ? b.owner.team : b.lastTouch;
    if (b.owner) b.owner.kickCd = 0.35;
    b.owner = null;
  }

  switchPlayer() {
    const next = this.nearest(0, this.ball, this.controlled);
    if (next) this.controlled = next;
  }

  // ---- simulation -----------------------------------------------------
  update(dt, input) {
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    this.updateParticles(dt);
    if (this.state === "menu" || this.state === "fulltime" || this.paused) return;

    if (this.state === "goal" || this.state === "setpiece") {
      this.stateTimer -= dt;
      this.updateBall(dt, true);
      for (const p of this.players) this.movePlayer(p, p.x, p.y, 0, dt);
      if (this.stateTimer <= 0) {
        if (this.pendingKickoff !== undefined && this.pendingKickoff !== null) {
          this.kickoff(this.pendingKickoff);
          this.pendingKickoff = null;
        }
        this.state = "play";
      }
      return;
    }

    this.time += dt;
    if (this.time >= this.matchSeconds) { this.fullTime(); return; }
    const owner = this.ball.owner;
    if (owner) this.stats[owner.team].possession += dt;

    this.handleControlled(dt, input);
    for (const p of this.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.kickCd = Math.max(0, p.kickCd - dt);
      if (p !== this.controlled) this.aiPlayer(p, dt);
      p.stamina = clamp(p.stamina + TUNING.staminaRegen * dt *
        (Math.hypot(p.vx, p.vy) < 40 ? 1.6 : 0.5), 0.12, 1);
    }
    this.updateBall(dt, false);
    this.resolveTackles(dt);
  }

  handleControlled(dt, input) {
    const p = this.controlled;
    if (!p) return;
    if (input.hit("q")) this.switchPlayer();
    if (input.hit("t")) {
      this.tactic = (this.tactic + 1) % TACTICS.length;
      this.showBanner(TACTICS[this.tactic].name, TACTICS[this.tactic].blurb, 1.2, 0);
    }
    const axis = input.axis();
    const sprint = input.sprinting() && p.stamina > 0.14 && axis.moving;
    const speed = TUNING.playerSpeed * p.pace * (sprint ? TUNING.sprintBonus : 1) *
      (0.72 + p.stamina * 0.28);
    if (sprint) p.stamina = clamp(p.stamina - TUNING.staminaDrain * dt, 0, 1);
    p.vx = axis.x * speed; p.vy = axis.y * speed;
    if (axis.moving) { p.face = axis.x || p.face; p.faceY = axis.y; }
    p.x = clamp(p.x + p.vx * dt, PITCH.x - 26, PITCH.x + PITCH.w + 26);
    p.y = clamp(p.y + p.vy * dt, PITCH.y - 20, PITCH.y + PITCH.h + 20);
    p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.055;

    const mine = this.ball.owner === p;
    if (mine && (input.mouse.clicked || input.hit("j"))) this.passToAim(input.mouse, false);
    if (mine && (input.mouse.rightClicked || input.hit("l"))) this.passToAim(input.mouse, true);
    if (mine && input.shotHeld) {
      this.charging = true;
      this.shotCharge = clamp(this.shotCharge + dt * 1.5, 0, 1);
    }
    if (this.charging && input.shotReleased) {
      if (mine) this.shoot(input.mouse, Math.max(0.25, this.shotCharge));
      this.charging = false; this.shotCharge = 0;
    }
    if (!mine) { this.charging = false; this.shotCharge = 0; }
  }

  aiPlayer(p, dt) {
    const b = this.ball;
    const diff = DIFFICULTY[this.difficulty];
    const tactic = TACTICS[this.tactic];
    const home = this.homePos(p.team, p.slot);
    let tx = home.x, ty = home.y, urgency = 0.62;

    // Shift the whole shape toward the ball, like a real team block.
    const shiftX = (b.x - 640) * (p.team === 0 ? 0.30 : 0.34);
    const shiftY = (b.y - 378) * 0.22;
    tx += shiftX; ty = 378 + (home.y - 378) * (p.team === 0 ? tactic.width : 1) + shiftY;
    if (p.team === 0) tx += tactic.line * PITCH.w * 0.5;

    if (p.role === "GK") {
      const ownGoalX = p.team === 0 ? PITCH.x : PITCH.x + PITCH.w;
      tx = ownGoalX + TEAMS[p.team].dir * 34;
      ty = clamp(378 + (b.y - 378) * 0.62, 378 - GOAL.mouth / 2, 378 + GOAL.mouth / 2);
      urgency = 0.9;
      // Keeper claims a slow loose ball in the box, then distributes.
      if (!b.owner && Math.abs(b.x - ownGoalX) < 130 && Math.hypot(b.vx, b.vy) < 260 &&
          dist(p, b) < 30) {
        b.owner = p; b.vx = 0; b.vy = 0; b.z = 0; b.lastTouch = p.team;
        p.think = 0.7;
      }
      if (b.owner === p) {
        p.think -= dt;
        if (p.think <= 0) {
          const mate = this.teamPlayers(p.team)[3 + Math.floor(this.rng() * 4)];
          this.kickBall(mate.x, mate.y, 640, 240);
          b.receiver = mate;
          this.stats[p.team].passes++;
          this.events.push("kick");
        }
      }
      this.movePlayer(p, tx, ty, urgency, dt);
      return;
    }

    const owner = b.owner;
    if (owner === p) { this.aiWithBall(p, dt); return; }

    if (!owner) {
      // Loose ball: closest two of each team chase, receiver runs onto it.
      const chasers = this.teamPlayers(p.team)
        .filter((q) => q.role !== "GK")
        .sort((a, c) => dist(a, b) - dist(c, b)).slice(0, 2);
      if (b.receiver === p || chasers.includes(p)) {
        tx = b.x + b.vx * 0.18; ty = b.y + b.vy * 0.18; urgency = 1;
      }
    } else if (owner.team === p.team) {
      // Support: offer a passing lane ahead of the ball.
      if (p.role === "FWD" || p.role === "MID") {
        tx += TEAMS[p.team].dir * 90;
        ty += (p.y < 378 ? -46 : 46);
        urgency = 0.78;
      }
    } else {
      // Defending: nearest presses, second contains, rest hold shape.
      const sorted = this.teamPlayers(p.team)
        .filter((q) => q.role !== "GK")
        .sort((a, c) => dist(a, owner) - dist(c, owner));
      const press = p.team === 0 ? tactic.press : 0.62;
      if (sorted[0] === p) {
        tx = owner.x; ty = owner.y; urgency = 1;
      } else if (sorted[1] === p) {
        tx = lerp(owner.x, home.x, 0.45); ty = lerp(owner.y, home.y, 0.45);
        urgency = 0.85;
      }
    }
    const paceScale = p.team === 1 ? diff.aiPace : 1;
    this.movePlayer(p, tx, ty, urgency * paceScale, dt);
  }

  aiWithBall(p, dt) {
    const goal = this.goalCenter(p.team);
    const dGoal = dist(p, goal);
    p.think -= dt;
    // Dribble toward goal, veering away from the nearest opponent.
    let tx = goal.x, ty = goal.y + Math.sin(this.time * 1.7 + p.slot) * 70;
    const foe = this.nearest(1 - p.team, p);
    if (foe && dist(foe, p) < 95) ty += p.y < foe.y ? -120 : 120;
    this.movePlayer(p, tx, ty, 0.96, dt);

    if (p.think > 0) return;
    p.think = 0.45 + this.rng() * 0.5;
    const diff = DIFFICULTY[this.difficulty];
    if (dGoal < 330 && this.rng() < 0.72) {
      const aim = { x: goal.x, y: goal.y + (this.rng() - 0.5) * GOAL.mouth * 0.9 };
      this.shoot(aim, 0.45 + this.rng() * 0.5);
    } else if (foe && dist(foe, p) < 110 && this.rng() < 0.55 + diff.aiReact * 0.3) {
      const mates = this.teamPlayers(p.team).filter((q) => q !== p && q.role !== "GK");
      const mate = mates[Math.floor(this.rng() * mates.length)];
      this.kickBall(mate.x + mate.vx * 0.2, mate.y + mate.vy * 0.2, TUNING.passSpeed, 0);
      this.ball.receiver = mate;
      this.stats[p.team].passes++;
      this.events.push("kick");
    }
  }

  movePlayer(p, tx, ty, urgency, dt) {
    const dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    const speed = TUNING.aiSpeed * p.pace * urgency * (0.72 + p.stamina * 0.28);
    if (d > 6) {
      const step = Math.min(d, speed * dt);
      p.vx = (dx / d) * speed; p.vy = (dy / d) * speed;
      p.x += (dx / d) * step; p.y += (dy / d) * step;
      p.face = dx / d; p.faceY = dy / d;
      if (urgency > 0.9) p.stamina = clamp(p.stamina - TUNING.staminaDrain * 0.35 * dt, 0, 1);
    } else { p.vx = 0; p.vy = 0; }
    p.x = clamp(p.x, PITCH.x - 26, PITCH.x + PITCH.w + 26);
    p.y = clamp(p.y, PITCH.y - 20, PITCH.y + PITCH.h + 20);
    p.runPhase += Math.hypot(p.vx, p.vy) * dt * 0.055;
  }

  updateBall(dt, frozen) {
    const b = this.ball;
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 14) b.trail.shift();

    if (b.owner) {
      const o = b.owner;
      const fx = o.face, fy = o.faceY || 0;
      const fl = Math.hypot(fx, fy) || 1;
      b.x = o.x + (fx / fl) * TUNING.dribbleStick;
      b.y = o.y + (fy / fl) * TUNING.dribbleStick;
      b.z = 0; b.vx = o.vx; b.vy = o.vy;
      b.spin += Math.hypot(o.vx, o.vy) * dt * 0.05;
      return;
    }
    if (frozen) { b.vx *= 0.9; b.vy *= 0.9; }

    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= 900 * dt;
      if (b.z <= 0) { b.z = 0; b.vz = Math.abs(b.vz) > 160 ? -b.vz * 0.42 : 0;
                      if (b.vz > 0) this.events.push("bounce"); }
    }
    const drag = Math.pow(TUNING.ballFriction, dt);
    b.vx *= drag; b.vy *= drag;
    b.spin += Math.hypot(b.vx, b.vy) * dt * 0.045;

    if (!frozen) {
      this.ballPlayerCollisions();
      this.ballBoundaries();
    }
  }

  ballPlayerCollisions() {
    const b = this.ball;
    if (b.owner) return;
    const speed = Math.hypot(b.vx, b.vy);
    for (const p of this.players) {
      if (p.kickCd > 0) continue;
      const reach = p.role === "GK" ? 40 : PLAYER_R + BALL_R + 4;
      if (dist(p, b) > reach || b.z > 46) continue;
      if (p.role === "GK" && speed > 330) {
        // Save: parry away from goal, keeper dives toward the ball.
        const diff = DIFFICULTY[this.difficulty];
        const quality = p.team === 1 ? diff.keeper : 0.95;
        if (this.rng() < quality) {
          p.dive = 1; p.diveDir = b.y < p.y ? -1 : 1;
          b.vx = TEAMS[p.team].dir * (260 + this.rng() * 200);
          b.vy = (b.y < 378 ? -1 : 1) * (180 + this.rng() * 160);
          b.vz = 160; b.lastTouch = p.team; b.receiver = null;
          this.stats[1 - p.team].onTarget++;
          this.showBanner("SAVED!", `${TEAMS[p.team].name} keeper keeps it out`, 1.1, p.team);
          this.events.push("save");
          return;
        }
        continue;   // beaten: ball flies on
      }
      // First touch: fast balls deflect, controlled balls are trapped.
      if (speed > 620 && b.receiver !== p) {
        b.vx *= 0.35; b.vy = -b.vy * 0.5 + (this.rng() - 0.5) * 160;
        b.lastTouch = p.team;
        return;
      }
      b.owner = p; b.receiver = null; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
      b.lastTouch = p.team;
      p.think = Math.max(p.think, 0.35);
      if (p.team === 0 && p.role !== "GK") this.controlled = p;
      return;
    }
  }

  ballBoundaries() {
    const b = this.ball;
    const left = PITCH.x, right = PITCH.x + PITCH.w;
    const top = PITCH.y, bottom = PITCH.y + PITCH.h;
    const mouthTop = 378 - GOAL.mouth / 2, mouthBottom = 378 + GOAL.mouth / 2;
    const inMouth = b.y > mouthTop && b.y < mouthBottom;

    // Posts.
    for (const px of [left, right]) {
      for (const py of [mouthTop, mouthBottom]) {
        if (Math.hypot(b.x - px, b.y - py) < BALL_R + 5 && Math.abs(b.vx) > 60) {
          b.vx = -b.vx * 0.62; b.vy += (b.y < py ? -90 : 90);
          this.showBanner("OFF THE POST!", "So close — the woodwork saves them", 1.2, -1);
          this.events.push("post");
          return;
        }
      }
    }
    if (b.x < left - GOAL.depth + 8 && inMouth) return this.goal(1);
    if (b.x > right + GOAL.depth - 8 && inMouth) return this.goal(0);
    if (b.x < left - 6 && !inMouth) return this.byline(0);
    if (b.x > right + 6 && !inMouth) return this.byline(1);
    if (b.y < top - 6 || b.y > bottom + 6) return this.throwIn(b.y < top ? top : bottom);
    // Net side walls keep a goal-bound ball in the mouth channel.
    if (inMouth && (b.x < left || b.x > right)) {
      b.y = clamp(b.y, mouthTop + BALL_R, mouthBottom - BALL_R);
    }
  }

  goal(team) {
    this.score[team]++;
    this.stats[team].onTarget++;
    this.state = "goal";
    this.stateTimer = TUNING.goalPause;
    this.pendingKickoff = 1 - team;
    this.ball.vx *= 0.25; this.ball.vy *= 0.25;
    this.showBanner("GOAL!", `${TEAMS[team].name} ${this.score[0]} — ${this.score[1]} ${TEAMS[1].name}` +
      `  ·  ${this.clockText()}`, TUNING.goalPause, team);
    this.spawnConfetti(team);
    this.events.push("goal");
  }

  byline(defendingTeam) {
    // Last touch decides corner vs goal kick.
    const b = this.ball;
    const attacking = 1 - defendingTeam;
    if (b.lastTouch === defendingTeam) {
      const cx = defendingTeam === 0 ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
      const cy = b.y < 378 ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
      this.setPiece(`CORNER — ${TEAMS[attacking].name}`, "Swing it into the box",
        attacking, cx, cy);
    } else {
      const gk = this.players[defendingTeam * 7];
      this.setPiece(`GOAL KICK — ${TEAMS[defendingTeam].name}`, "Keeper restarts play",
        defendingTeam, gk.x + TEAMS[defendingTeam].dir * 30, 378, true);
    }
  }

  throwIn(lineY) {
    const team = 1 - this.ball.lastTouch;
    const x = clamp(this.ball.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    this.setPiece(`THROW-IN — ${TEAMS[team].name}`, "Back in play from the touchline",
      team, x, lineY + (lineY === PITCH.y ? 16 : -16));
  }

  setPiece(title, sub, team, x, y, keeperBall = false) {
    const taker = keeperBall ? this.players[team * 7] : this.nearest(team, { x, y });
    taker.x = x; taker.y = y; taker.vx = 0; taker.vy = 0;
    taker.face = TEAMS[team].dir; taker.faceY = 0;
    const b = this.ball;
    b.x = x + TEAMS[team].dir * 20; b.y = y;
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    b.owner = taker; b.receiver = null; b.lastTouch = team;
    taker.think = 0.8;
    if (team === 0 && !keeperBall) this.controlled = taker;
    this.state = "setpiece";
    this.stateTimer = TUNING.setPiecePause;
    this.pendingKickoff = null;
    this.showBanner(title, sub, TUNING.setPiecePause, team);
    this.events.push("whistleShort");
  }

  resolveTackles(dt) {
    const owner = this.ball.owner;
    if (!owner) return;
    for (const p of this.players) {
      if (p.team === owner.team || p.role === "GK" || p.tackleCd > 0) continue;
      if (dist(p, owner) > TUNING.tackleRange) continue;
      p.tackleCd = TUNING.tackleCooldown;
      const press = p.team === 0 ? TACTICS[this.tactic].press : 0.62;
      const chance = (0.38 + press * 0.55) * dt * 8;
      if (this.rng() < chance) {
        this.ball.owner = p;
        this.ball.lastTouch = p.team;
        this.stats[p.team].tackles++;
        p.think = 0.4;
        if (p.team === 0) this.controlled = p;
        this.events.push("tackle");
        return;
      }
    }
  }

  spawnConfetti(team) {
    const goal = this.goalCenter(team);
    const colors = [TEAMS[team].kit, TEAMS[team].trim, "#ffffff", "#ffd166"];
    for (let i = 0; i < 150; i++) {
      this.particles.push({
        x: goal.x, y: goal.y + (this.rng() - 0.5) * 160,
        vx: (this.rng() - 0.5) * 420, vy: -120 - this.rng() * 320,
        g: 520, life: 1.6 + this.rng() * 1.2, t: 0,
        size: 4 + this.rng() * 6, rot: this.rng() * 6.28,
        color: colors[i % colors.length],
      });
    }
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.t += dt;
      pt.vy += pt.g * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.rot += dt * 6;
    }
    this.particles = this.particles.filter((pt) => pt.t < pt.life);
    for (const p of this.players) p.dive = Math.max(0, p.dive - dt * 1.4);
  }

  fullTime() {
    this.state = "fulltime";
    this.time = this.matchSeconds;
    const [a, b] = this.score;
    const verdict = a === b ? "DRAW" :
      `${TEAMS[a > b ? 0 : 1].name} WIN THE EMBER CUP`;
    this.showBanner("FULL TIME", verdict, 999, a === b ? -1 : (a > b ? 0 : 1));
    this.events.push("whistleLong");
    if (a !== b) this.spawnConfetti(a > b ? 0 : 1);
  }

  possessionPct() {
    const [a, b] = [this.stats[0].possession, this.stats[1].possession];
    const total = a + b || 1;
    return [Math.round((a / total) * 100), Math.round((b / total) * 100)];
  }
}
