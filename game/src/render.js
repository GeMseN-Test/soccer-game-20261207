// Canvas rendering: floodlit stadium, marked pitch, readable kits,
// broadcast scorebug, radar, banners, menu and full-time summary.

import { VIEW, PITCH, GOAL, BALL_R, TEAMS, TACTICS, DIFFICULTY,
         MATCH_LENGTHS } from "./config.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// Stable hash so the crowd does not shimmer between frames.
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export class Render {
  constructor(canvas) {
    this.ctx = canvas.getContext("2d");
    this.frame = 0;
  }

  draw(world, input) {
    const c = this.ctx;
    this.frame++;
    c.clearRect(0, 0, VIEW.w, VIEW.h);
    this.stadium(world);
    this.pitch();
    this.goals(world);
    this.ballTrail(world);
    const sorted = [...world.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) this.player(world, p);
    this.ball(world);
    this.particles(world);
    this.scorebug(world);
    this.radar(world);
    this.statusBars(world, input);
    if (world.state === "menu") this.menu(world);
    if (world.state === "fulltime") this.fullTime(world);
    if (world.banner && world.state !== "fulltime") this.banner(world);
    if (world.paused) this.centerCard("PAUSED", "Press P to resume");
  }

  stadium(world) {
    const c = this.ctx;
    const sky = c.createLinearGradient(0, 0, 0, VIEW.h);
    sky.addColorStop(0, "#081426");
    sky.addColorStop(0.55, "#0c2233");
    sky.addColorStop(1, "#071018");
    c.fillStyle = sky;
    c.fillRect(0, 0, VIEW.w, VIEW.h);

    // Crowd banks top and bottom; they bounce harder after a goal.
    const bounce = world.state === "goal" ? 5 : 1.6;
    const t = performance.now() / 1000;
    for (let bank = 0; bank < 2; bank++) {
      const y0 = bank === 0 ? 8 : VIEW.h - 62;
      c.fillStyle = bank === 0 ? "#10283d" : "#0d2133";
      c.fillRect(0, y0, VIEW.w, 54);
      for (let i = 0; i < 340; i++) {
        const x = hash(i + bank * 900) * VIEW.w;
        const row = Math.floor(hash(i * 3 + bank) * 4);
        const y = y0 + 8 + row * 12 +
          Math.abs(Math.sin(t * 3.2 + hash(i) * 9)) * -bounce;
        const palette = ["#ffd166", "#e8eef4", "#d7263d", "#17b6e8", "#f4a261", "#90e0a8"];
        c.fillStyle = palette[Math.floor(hash(i * 7) * palette.length)];
        c.beginPath(); c.arc(x, y, 3.1, 0, 6.29); c.fill();
        c.fillRect(x - 3, y + 3, 6, 5);
      }
    }
    // Floodlight glow in the four corners.
    for (const [x, y] of [[40, 30], [1240, 30], [40, 690], [1240, 690]]) {
      const g = c.createRadialGradient(x, y, 4, x, y, 260);
      g.addColorStop(0, "rgba(255,244,200,0.55)");
      g.addColorStop(1, "rgba(255,244,200,0)");
      c.fillStyle = g;
      c.fillRect(x - 260, y - 260, 520, 520);
      c.fillStyle = "#fff7d6";
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(x + (i % 3 - 1) * 13, y + (Math.floor(i / 3) - 0.5) * 13, 4.5, 0, 6.29);
        c.fill();
      }
    }
    // LED perimeter boards.
    const boards = ["EMBER CUP", "7v7 FLOODLIGHT", "PASS · PRESS · SHOOT",
                    "EMBER vs GLACIER", "STATS + SHOT MAP"];
    c.font = "bold 16px Trebuchet MS, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < 5; i++) {
      const x = 52 + i * 238;
      const flash = world.state === "goal" && (this.frame >> 3) % 2 === 0;
      c.fillStyle = flash ? "#ffd166" : (i % 2 ? "#0b3b5c" : "#5c0b1e");
      c.fillRect(x, 66, 228, 34);
      c.strokeStyle = "rgba(255,255,255,0.35)";
      c.strokeRect(x, 66, 228, 34);
      c.fillStyle = flash ? "#3a0a14" : "#ffffff";
      c.fillText(boards[i], x + 114, 84);
    }
  }

  pitch() {
    const c = this.ctx;
    const { x, y, w, h } = PITCH;
    // Mowed stripes.
    for (let i = 0; i < 14; i++) {
      c.fillStyle = i % 2 ? "#1d7a3a" : "#229144";
      c.fillRect(x + (w / 14) * i, y, w / 14 + 1, h);
    }
    const sheen = c.createLinearGradient(x, y, x, y + h);
    sheen.addColorStop(0, "rgba(255,255,220,0.13)");
    sheen.addColorStop(0.5, "rgba(255,255,220,0)");
    sheen.addColorStop(1, "rgba(0,40,10,0.20)");
    c.fillStyle = sheen;
    c.fillRect(x, y, w, h);

    c.strokeStyle = "rgba(255,255,255,0.92)";
    c.lineWidth = 3;
    c.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.stroke();
    c.beginPath(); c.arc(x + w / 2, y + h / 2, 82, 0, 6.29); c.stroke();
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(x + w / 2, y + h / 2, 5, 0, 6.29); c.fill();
    // Boxes, penalty spots, arcs, corners.
    for (const side of [0, 1]) {
      const gx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      c.strokeRect(Math.min(gx, gx + dir * 150), y + h / 2 - 150, 150, 300);
      c.strokeRect(Math.min(gx, gx + dir * 58), y + h / 2 - 82, 58, 164);
      c.beginPath(); c.arc(gx + dir * 104, y + h / 2, 4, 0, 6.29); c.fill();
      c.beginPath();
      c.arc(gx + dir * 104, y + h / 2, 66,
        side === 0 ? -0.95 : Math.PI - 0.95, side === 0 ? 0.95 : Math.PI + 0.95);
      c.stroke();
    }
    for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, 1.57],
                                [x + w, y + h, 3.14], [x, y + h, 4.71]]) {
      c.beginPath(); c.arc(cx, cy, 16, a0, a0 + 1.57); c.stroke();
    }
  }

  goals(world) {
    const c = this.ctx;
    const midY = PITCH.y + PITCH.h / 2;
    for (const side of [0, 1]) {
      const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const backX = lineX + (side === 0 ? -GOAL.depth : GOAL.depth);
      const top = midY - GOAL.mouth / 2, bottom = midY + GOAL.mouth / 2;
      // Net box with mesh.
      c.fillStyle = "rgba(240,248,255,0.20)";
      c.fillRect(Math.min(lineX, backX), top, GOAL.depth, GOAL.mouth);
      c.strokeStyle = "rgba(255,255,255,0.45)";
      c.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        const nx = lineX + (backX - lineX) * (i / 5);
        c.beginPath(); c.moveTo(nx, top); c.lineTo(nx, bottom); c.stroke();
      }
      for (let i = 1; i < 8; i++) {
        const ny = top + (GOAL.mouth / 8) * i;
        c.beginPath(); c.moveTo(lineX, ny); c.lineTo(backX, ny); c.stroke();
      }
      // Posts and crossbar line, bright enough to read at speed.
      c.strokeStyle = "#ffffff";
      c.lineWidth = 6;
      c.beginPath(); c.moveTo(lineX, top); c.lineTo(lineX, bottom); c.stroke();
      c.fillStyle = TEAMS[side].kit;
      c.beginPath(); c.arc(lineX, top, 7, 0, 6.29); c.fill();
      c.beginPath(); c.arc(lineX, bottom, 7, 0, 6.29); c.fill();
      c.fillStyle = "rgba(255,255,255,0.9)";
      c.beginPath(); c.arc(lineX, top, 3.5, 0, 6.29); c.fill();
      c.beginPath(); c.arc(lineX, bottom, 3.5, 0, 6.29); c.fill();
    }
  }

  player(world, p) {
    const c = this.ctx;
    const team = TEAMS[p.team];
    const speed = Math.hypot(p.vx, p.vy);
    const run = Math.sin(p.runPhase) * clamp(speed / 240, 0, 1);
    const diveX = p.dive > 0 ? p.dive * 26 : 0;
    const diveY = p.dive > 0 ? p.diveDir * p.dive * 20 : 0;
    const x = p.x + diveX * team.dir, y = p.y + diveY;

    // Shadow.
    c.fillStyle = "rgba(0,30,10,0.35)";
    c.beginPath(); c.ellipse(p.x, p.y + 20, 16, 6, 0, 0, 6.29); c.fill();

    // Controlled marker: gold ring plus stamina arc.
    if (world.controlled === p && world.state === "play") {
      c.strokeStyle = "#ffd166"; c.lineWidth = 3;
      c.beginPath(); c.ellipse(p.x, p.y + 19, 21, 8, 0, 0, 6.29); c.stroke();
      c.strokeStyle = p.stamina > 0.3 ? "#7CFC9A" : "#ff5a5a";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(p.x, p.y - 4, 24, -Math.PI / 2, -Math.PI / 2 + p.stamina * 6.29);
      c.stroke();
    }
    // Pass receiver marker.
    if (world.ball.receiver === p) {
      c.strokeStyle = "rgba(255,255,255,0.85)"; c.lineWidth = 2;
      c.beginPath(); c.ellipse(p.x, p.y + 19, 19, 7, 0, 0, 6.29); c.stroke();
    }

    // Legs with socks, swinging while running.
    c.lineCap = "round";
    for (const s of [-1, 1]) {
      const swing = run * 10 * s;
      c.strokeStyle = team.shorts; c.lineWidth = 7;
      c.beginPath(); c.moveTo(x + s * 5, y + 8); c.lineTo(x + s * 6 + swing, y + 16); c.stroke();
      c.strokeStyle = team.trim; c.lineWidth = 5;
      c.beginPath(); c.moveTo(x + s * 6 + swing, y + 15); c.lineTo(x + s * 6 + swing * 1.25, y + 21); c.stroke();
    }
    // Arms.
    for (const s of [-1, 1]) {
      c.strokeStyle = team.skin[p.slot]; c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x + s * 12, y - 8);
      c.lineTo(x + s * 17, y + 3 - run * 6 * s);
      c.stroke();
    }
    // Torso: kit with chest stripe and number.
    const grad = c.createLinearGradient(x - 14, y, x + 14, y);
    grad.addColorStop(0, team.kitDark);
    grad.addColorStop(0.5, team.kit);
    grad.addColorStop(1, team.kitDark);
    c.fillStyle = grad;
    c.beginPath();
    c.roundRect(x - 14, y - 16, 28, 27, 8);
    c.fill();
    c.fillStyle = team.trim;
    c.fillRect(x - 14, y - 5, 28, 5);
    c.fillStyle = "#ffffff";
    c.font = "bold 13px Trebuchet MS, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(String(p.slot + 1), x, y - 10);
    // Head and hair.
    c.fillStyle = team.skin[p.slot];
    c.beginPath(); c.arc(x, y - 25, 9.5, 0, 6.29); c.fill();
    c.fillStyle = team.hair[p.slot];
    c.beginPath(); c.arc(x, y - 28.5, 9.5, Math.PI, 6.29); c.fill();
    if (p.role === "GK") {
      c.fillStyle = "#111111";
      c.font = "bold 8px Trebuchet MS, sans-serif";
      c.fillText("GK", x, y + 6);
    }
  }

  ballTrail(world) {
    const c = this.ctx;
    const trail = world.ball.trail;
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i];
      const a = (i / trail.length) * 0.30;
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.beginPath();
      c.arc(t.x, t.y - t.z * 0.55, BALL_R * (0.45 + i / trail.length * 0.5), 0, 6.29);
      c.fill();
    }
  }

  ball(world) {
    const c = this.ctx;
    const b = world.ball;
    // Ground shadow shrinks as the ball rises: height reads in a still.
    const lift = clamp(b.z / 220, 0, 1);
    c.fillStyle = `rgba(0,30,10,${0.42 - lift * 0.22})`;
    c.beginPath();
    c.ellipse(b.x, b.y + 8, BALL_R * (1 - lift * 0.4), 4.5 * (1 - lift * 0.4), 0, 0, 6.29);
    c.fill();
    const r = BALL_R * (1 + lift * 0.45);
    const y = b.y - b.z * 0.55;
    c.fillStyle = "#ffffff";
    c.strokeStyle = "#14202b"; c.lineWidth = 2;
    c.beginPath(); c.arc(b.x, y, r, 0, 6.29); c.fill(); c.stroke();
    // Pentagons rotate with spin.
    c.fillStyle = "#14202b";
    for (let i = 0; i < 5; i++) {
      const a = b.spin + (i / 5) * 6.29;
      c.beginPath();
      c.arc(b.x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.24, 0, 6.29);
      c.fill();
    }
    c.beginPath(); c.arc(b.x, y, r * 0.30, 0, 6.29); c.fill();
  }

  particles(world) {
    const c = this.ctx;
    for (const pt of world.particles) {
      c.save();
      c.translate(pt.x, pt.y);
      c.rotate(pt.rot);
      c.globalAlpha = clamp(1 - pt.t / pt.life, 0, 1);
      c.fillStyle = pt.color;
      c.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      c.restore();
    }
    c.globalAlpha = 1;
  }

  scorebug(world) {
    const c = this.ctx;
    const x = 360, y = 104, w = 560, h = 52;
    c.fillStyle = "rgba(4,16,28,0.92)";
    c.beginPath(); c.roundRect(x, y, w, h, 10); c.fill();
    c.strokeStyle = "rgba(255,209,102,0.8)"; c.lineWidth = 2; c.stroke();
    // Team colour blocks.
    c.fillStyle = TEAMS[0].kit; c.fillRect(x + 8, y + 8, 118, h - 16);
    c.fillStyle = TEAMS[1].kit; c.fillRect(x + w - 126, y + 8, 118, h - 16);
    c.fillStyle = "#ffffff";
    c.font = "bold 24px Trebuchet MS, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(TEAMS[0].name, x + 67, y + h / 2 + 1);
    c.fillText(TEAMS[1].name, x + w - 67, y + h / 2 + 1);
    c.font = "bold 34px Trebuchet MS, sans-serif";
    c.fillText(`${world.score[0]} — ${world.score[1]}`, x + w / 2 - 72, y + h / 2 + 1);
    // Clock pill.
    c.fillStyle = "#ffd166";
    c.beginPath(); c.roundRect(x + w / 2 - 8, y + 9, 92, h - 18, 8); c.fill();
    c.fillStyle = "#231303";
    c.font = "bold 25px Consolas, monospace";
    c.fillText(world.clockText(), x + w / 2 + 38, y + h / 2 + 1);
  }

  radar(world) {
    const c = this.ctx;
    const x = 516, y = 646, w = 248, h = 62;
    c.fillStyle = "rgba(4,26,16,0.82)";
    c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.moveTo(x + w / 2, y + 4); c.lineTo(x + w / 2, y + h - 4); c.stroke();
    c.beginPath(); c.arc(x + w / 2, y + h / 2, 13, 0, 6.29); c.stroke();
    const px = (v) => x + ((v - PITCH.x) / PITCH.w) * w;
    const py = (v) => y + ((v - PITCH.y) / PITCH.h) * h;
    for (const p of world.players) {
      c.fillStyle = TEAMS[p.team].kit;
      c.strokeStyle = "#ffffff"; c.lineWidth = 1;
      c.beginPath(); c.arc(px(p.x), py(p.y), 4, 0, 6.29); c.fill(); c.stroke();
    }
    c.fillStyle = "#ffffff";
    c.beginPath(); c.arc(px(world.ball.x), py(world.ball.y), 3.4, 0, 6.29); c.fill();
  }

  statusBars(world, input) {
    const c = this.ctx;
    if (world.state !== "play") return;
    // Tactic + difficulty chip, bottom-left.
    c.fillStyle = "rgba(4,16,28,0.85)";
    c.beginPath(); c.roundRect(96, 652, 300, 44, 8); c.fill();
    c.fillStyle = "#ffffff";
    c.font = "bold 16px Trebuchet MS, sans-serif";
    c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText(`TACTIC ${TACTICS[world.tactic].name}  ·  ${DIFFICULTY[world.difficulty].name}`, 112, 675);
    // Controls hint, bottom-right.
    c.fillStyle = "rgba(4,16,28,0.85)";
    c.beginPath(); c.roundRect(800, 652, 384, 44, 8); c.fill();
    c.fillStyle = "#dbe9f4";
    c.font = "15px Trebuchet MS, sans-serif";
    c.fillText("WASD move · Click pass · Hold K shoot · Shift sprint", 816, 675);
    // Aim arrow from the ball owner and shot charge meter.
    const owner = world.ball.owner;
    if (owner && owner.team === 0) {
      const dx = input.mouse.x - owner.x, dy = input.mouse.y - owner.y;
      const d = Math.hypot(dx, dy) || 1;
      const len = 64 + world.shotCharge * 90;
      c.strokeStyle = world.charging ? "#ffd166" : "rgba(255,255,255,0.75)";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(owner.x, owner.y - 6);
      c.lineTo(owner.x + (dx / d) * len, owner.y - 6 + (dy / d) * len);
      c.stroke();
      c.fillStyle = c.strokeStyle;
      c.beginPath();
      c.arc(owner.x + (dx / d) * len, owner.y - 6 + (dy / d) * len, 5, 0, 6.29);
      c.fill();
    }
    if (world.charging) {
      c.fillStyle = "rgba(0,0,0,0.6)";
      c.fillRect(540, 612, 200, 18);
      const grad = c.createLinearGradient(540, 0, 740, 0);
      grad.addColorStop(0, "#7CFC9A"); grad.addColorStop(0.7, "#ffd166");
      grad.addColorStop(1, "#ff5a5a");
      c.fillStyle = grad;
      c.fillRect(542, 614, 196 * world.shotCharge, 14);
      c.fillStyle = "#ffffff";
      c.font = "bold 13px Trebuchet MS, sans-serif";
      c.textAlign = "center";
      c.fillText("SHOT POWER", 640, 603);
    }
  }

  banner(world) {
    const c = this.ctx;
    const b = world.banner;
    const pop = clamp(b.t / 0.22, 0, 1);
    const scale = 0.7 + 0.3 * pop;
    const fade = b.dur > 10 ? 1 : clamp((b.dur - b.t) / 0.35, 0, 1);
    c.save();
    c.globalAlpha = fade;
    c.translate(640, 250);
    c.scale(scale, scale);
    const big = b.title === "GOAL!";
    c.fillStyle = "rgba(4,14,24,0.88)";
    c.beginPath(); c.roundRect(-330, big ? -78 : -58, 660, big ? 150 : 112, 18); c.fill();
    c.strokeStyle = b.team >= 0 ? TEAMS[b.team].kit : "#ffd166";
    c.lineWidth = 4; c.stroke();
    c.fillStyle = big ? "#ffd166" : "#ffffff";
    c.font = `900 ${big ? 86 : 44}px Trebuchet MS, sans-serif`;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(b.title, 0, big ? -22 : -16);
    c.fillStyle = "#dbe9f4";
    c.font = "bold 24px Trebuchet MS, sans-serif";
    c.fillText(b.sub, 0, big ? 44 : 30);
    c.restore();
  }

  centerCard(title, sub) {
    const c = this.ctx;
    c.fillStyle = "rgba(4,14,24,0.88)";
    c.beginPath(); c.roundRect(440, 300, 400, 130, 16); c.fill();
    c.strokeStyle = "#ffd166"; c.lineWidth = 3; c.stroke();
    c.fillStyle = "#ffffff";
    c.font = "900 52px Trebuchet MS, sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(title, 640, 348);
    c.font = "20px Trebuchet MS, sans-serif";
    c.fillStyle = "#dbe9f4";
    c.fillText(sub, 640, 394);
  }

  menu(world) {
    const c = this.ctx;
    c.fillStyle = "rgba(3,10,18,0.58)";
    c.fillRect(0, 100, VIEW.w, 560);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#ffd166";
    c.font = "900 92px Trebuchet MS, sans-serif";
    c.fillText("EMBER CUP", 640, 196);
    c.fillStyle = "#ffffff";
    c.font = "bold 30px Trebuchet MS, sans-serif";
    c.fillText("7v7 FLOODLIGHT FOOTBALL — PASS · PRESS · SHOOT", 640, 258);
    c.font = "21px Trebuchet MS, sans-serif";
    c.fillStyle = "#dbe9f4";
    c.fillText(`${TEAMS[0].name} (you, crimson) vs ${TEAMS[1].name} (cyan) — ` +
      `90-minute clock, set pieces, keeper dives, stamina, tactics`, 640, 296);

    // Choice chips: tactics / difficulty / length.
    const groups = [
      ["1/2/3 TACTIC", TACTICS.map((t) => t.name), world.tactic],
      ["4/5/6 LEVEL", DIFFICULTY.map((d) => d.name), world.difficulty],
      ["7/8/9 LENGTH", MATCH_LENGTHS.map((m) => m.name), world.lengthIdx],
    ];
    groups.forEach(([label, options, active], gi) => {
      const y = 348 + gi * 52;
      c.fillStyle = "#9fc3dd";
      c.font = "bold 16px Trebuchet MS, sans-serif";
      c.textAlign = "right";
      c.fillText(label, 420, y);
      c.textAlign = "center";
      options.forEach((name, i) => {
        const x = 440 + i * 196;
        c.fillStyle = i === active ? "#ffd166" : "rgba(16,40,61,0.92)";
        c.beginPath(); c.roundRect(x, y - 20, 184, 40, 9); c.fill();
        c.fillStyle = i === active ? "#231303" : "#ffffff";
        c.font = "bold 17px Trebuchet MS, sans-serif";
        c.fillText(name, x + 92, y + 1);
      });
    });

    c.fillStyle = "#7CFC9A";
    c.font = "900 34px Trebuchet MS, sans-serif";
    c.textAlign = "center";
    c.fillText("PRESS ENTER OR CLICK TO KICK OFF", 640, 528);
    c.fillStyle = "#dbe9f4";
    c.font = "17px Trebuchet MS, sans-serif";
    c.fillText("WASD move · Mouse aim · Click/J pass · L through ball · Hold K shoot", 640, 570);
    c.fillText("Shift sprint (stamina) · Q switch · T tactics · P pause · R rematch", 640, 598);
  }

  fullTime(world) {
    const c = this.ctx;
    const [a, b] = world.score;
    c.fillStyle = "rgba(3,10,18,0.62)";
    c.fillRect(0, 100, VIEW.w, 560);
    c.fillStyle = "rgba(5,18,30,0.94)";
    c.beginPath(); c.roundRect(240, 150, 800, 470, 20); c.fill();
    c.strokeStyle = "#ffd166"; c.lineWidth = 3; c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#ffd166";
    c.font = "900 64px Trebuchet MS, sans-serif";
    c.fillText("FULL TIME", 640, 204);
    c.fillStyle = "#ffffff";
    c.font = "900 54px Trebuchet MS, sans-serif";
    c.fillText(`${TEAMS[0].name} ${a} — ${b} ${TEAMS[1].name}`, 640, 268);
    c.font = "bold 26px Trebuchet MS, sans-serif";
    c.fillStyle = "#dbe9f4";
    c.fillText(world.banner ? world.banner.sub : "", 640, 312);

    const poss = world.possessionPct();
    const rows = [
      ["Possession", `${poss[0]}%`, `${poss[1]}%`],
      ["Shots", world.stats[0].shots, world.stats[1].shots],
      ["On target", world.stats[0].onTarget, world.stats[1].onTarget],
      ["Passes", world.stats[0].passes, world.stats[1].passes],
      ["Tackles won", world.stats[0].tackles, world.stats[1].tackles],
    ];
    c.font = "bold 22px Trebuchet MS, sans-serif";
    rows.forEach(([label, va, vb], i) => {
      const y = 362 + i * 36;
      c.fillStyle = TEAMS[0].kit; c.textAlign = "right"; c.fillText(String(va), 520, y);
      c.fillStyle = "#9fc3dd"; c.textAlign = "center"; c.fillText(label, 640, y);
      c.fillStyle = TEAMS[1].kit; c.textAlign = "left"; c.fillText(String(vb), 760, y);
    });
    // Shot map mini-pitch.
    const mx = 880, my = 348, mw = 132, mh = 180;
    c.strokeStyle = "rgba(255,255,255,0.6)"; c.lineWidth = 2;
    c.strokeRect(mx, my, mw, mh);
    c.beginPath(); c.moveTo(mx, my + mh / 2); c.lineTo(mx + mw, my + mh / 2); c.stroke();
    c.fillStyle = "#9fc3dd";
    c.font = "bold 14px Trebuchet MS, sans-serif";
    c.textAlign = "center";
    c.fillText("SHOT MAP", mx + mw / 2, my - 14);
    for (const s of [...world.stats[0].shotMap, ...world.stats[1].shotMap]) {
      c.fillStyle = TEAMS[s.team].kit;
      c.strokeStyle = "#ffffff"; c.lineWidth = 1;
      c.beginPath();
      c.arc(mx + s.y * mw, my + s.x * mh, 6, 0, 6.29);
      c.fill(); c.stroke();
    }
    c.fillStyle = "#7CFC9A";
    c.font = "900 28px Trebuchet MS, sans-serif";
    c.fillText("PRESS R FOR A REMATCH · M FOR MENU", 640, 584);
  }
}
