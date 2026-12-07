// Screenshot presets: ?shot=start|play|goal|end&seed=N stages a real
// match state through the same world the player plays, then freezes it.
// The four frames show menu/kickoff, attacking play, a goal, full time.

import { PITCH } from "./config.js";

function place(world, team, slot, fx, fy) {
  const p = world.players[team * 7 + slot];
  p.x = PITCH.x + fx * PITCH.w;
  p.y = PITCH.y + fy * PITCH.h;
  p.vx = 0; p.vy = 0;
  p.face = team === 0 ? 1 : -1;
  p.faceY = 0;
  return p;
}

function attackingShape(world) {
  // Ember breaking forward, Glacier scrambling back.
  place(world, 0, 0, 0.06, 0.50);
  place(world, 0, 1, 0.30, 0.22);
  place(world, 0, 2, 0.28, 0.78);
  place(world, 0, 3, 0.52, 0.52);
  place(world, 0, 4, 0.58, 0.16);
  place(world, 0, 5, 0.74, 0.38);
  place(world, 0, 6, 0.70, 0.70);
  place(world, 1, 0, 0.955, 0.46);
  place(world, 1, 1, 0.80, 0.30);
  place(world, 1, 2, 0.82, 0.72);
  place(world, 1, 3, 0.66, 0.55);
  place(world, 1, 4, 0.60, 0.82);
  place(world, 1, 5, 0.48, 0.30);
  place(world, 1, 6, 0.44, 0.66);
}

export function applyShot(world, name) {
  if (!name) return false;
  world.resetMatch();

  if (name === "start") {
    world.state = "menu";
    world.score = [0, 0];
    return true;
  }

  if (name === "play") {
    world.state = "play";
    world.score = [1, 1];
    world.time = world.matchSeconds * (38 / 90);
    world.stats[0].possession = 46; world.stats[1].possession = 54;
    world.stats[0].passes = 41; world.stats[1].passes = 48;
    attackingShape(world);
    const carrier = world.players[5];
    carrier.face = 1; carrier.faceY = -0.25;
    carrier.stamina = 0.78;
    world.ball.owner = carrier;
    world.ball.receiver = world.players[6];
    world.ball.x = carrier.x + 28; world.ball.y = carrier.y - 7;
    world.ball.trail = Array.from({ length: 12 }, (_, i) => ({
      x: carrier.x - 90 + i * 10, y: carrier.y + 26 - i * 2.6, z: 0,
    }));
    world.controlled = carrier;
    world.showBanner("EMBER BREAK FORWARD", "Pass lane open — Glacier pressing back", 999, 0);
    return true;
  }

  if (name === "goal") {
    world.state = "goal";
    world.stateTimer = 999;
    world.score = [2, 1];
    world.time = world.matchSeconds * (67 / 90);
    attackingShape(world);
    const scorer = place(world, 0, 5, 0.86, 0.42);
    scorer.face = 1;
    const keeper = world.players[7];
    keeper.dive = 1; keeper.diveDir = 1;
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.w + 15;
    world.ball.y = PITCH.y + PITCH.h / 2 - 34;
    world.ball.z = 90;
    world.ball.trail = Array.from({ length: 13 }, (_, i) => ({
      x: scorer.x + 30 + i * 11, y: scorer.y - 4 - i * 3.4, z: i * 8,
    }));
    world.controlled = scorer;
    world.spawnConfetti(0);
    for (const pt of world.particles) { pt.x += (pt.vx * 0.35); pt.y += (pt.vy * 0.35); }
    world.showBanner("GOAL!", "EMBER 2 — 1 GLACIER  ·  67:00", 999, 0);
    return true;
  }

  if (name === "end") {
    world.state = "play";
    world.score = [3, 2];
    attackingShape(world);
    world.stats[0] = { shots: 11, onTarget: 6, passes: 118, tackles: 9,
      possession: 58, shotMap: [
        { x: 0.78, y: 0.40, team: 0 }, { x: 0.84, y: 0.55, team: 0 },
        { x: 0.72, y: 0.62, team: 0 }, { x: 0.88, y: 0.46, team: 0 },
        { x: 0.66, y: 0.30, team: 0 },
      ] };
    world.stats[1] = { shots: 8, onTarget: 4, passes: 96, tackles: 11,
      possession: 42, shotMap: [
        { x: 0.22, y: 0.48, team: 1 }, { x: 0.16, y: 0.60, team: 1 },
        { x: 0.28, y: 0.36, team: 1 }, { x: 0.12, y: 0.44, team: 1 },
      ] };
    world.ball.owner = world.players[3];
    world.controlled = world.players[3];
    world.fullTime();
    return true;
  }
  return false;
}
