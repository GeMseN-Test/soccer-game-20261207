// EMBER CUP entry point: wires input, world, rendering and sound together.
// Fixed-step simulation keeps physics identical on every display.

import { Input } from "./input.js";
import { World } from "./world.js";
import { Render } from "./render.js";
import { Sound } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const world = new World(seed);
const input = new Input(canvas);
const render = new Render(canvas);
const sound = new Sound();
const frozenShot = applyShot(world, params.get("shot"));

const SOUND_FOR = {
  kick: () => sound.kick(0.4),
  kickHard: () => sound.kick(1),
  bounce: () => sound.bounce(),
  post: () => sound.post(),
  save: () => { sound.kick(0.8); sound.setExcitement(0.8); },
  tackle: () => sound.kick(0.25),
  goal: () => sound.goalRoar(),
  whistle: () => sound.whistle(false),
  whistleShort: () => sound.whistle(false),
  whistleLong: () => sound.whistle(true),
};

function menuKeys() {
  if (input.hit("1")) world.tactic = 0;
  if (input.hit("2")) world.tactic = 1;
  if (input.hit("3")) world.tactic = 2;
  if (input.hit("4")) world.difficulty = 0;
  if (input.hit("5")) world.difficulty = 1;
  if (input.hit("6")) world.difficulty = 2;
  if (input.hit("7")) world.lengthIdx = 0;
  if (input.hit("8")) world.lengthIdx = 1;
  if (input.hit("9")) world.lengthIdx = 2;
  if (input.hit("enter") || input.mouse.clicked) {
    sound.unlock();
    world.startMatch();
  }
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!frozenShot) {
    if (world.state === "menu") menuKeys();
    if (input.hit("p") && world.state === "play") world.paused = !world.paused;
    if (world.state === "fulltime") {
      if (input.hit("r")) { sound.unlock(); world.startMatch(); }
      if (input.hit("m")) { world.resetMatch(); world.state = "menu"; }
    }
    accumulator += dt;
    while (accumulator >= STEP) {
      world.update(STEP, input);
      accumulator -= STEP;
      // One-shot intents are consumed by the first step that sees them.
      input.endFrame();
    }
    for (const event of world.events.splice(0)) {
      if (SOUND_FOR[event]) SOUND_FOR[event]();
    }
    if (world.state === "play") {
      const danger = Math.abs(world.ball.x - 640) / 640;
      sound.setExcitement(0.25 + danger * 0.45);
    }
  }
  render.draw(world, input);
  if (!frozenShot) input.endFrame();
}

requestAnimationFrame(frame);
