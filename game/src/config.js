// EMBER CUP configuration: 7v7, 3 tactics, 3 levels, 3 match lengths.
// Pitch geometry, teams, formations and match rules live here.
// Every number the rest of the game needs lives here so tuning is one file.

export const VIEW = { w: 1280, h: 720 };

// Pitch rectangle inside the canvas. Stands and LED boards live outside it.
export const PITCH = { x: 90, y: 118, w: 1100, h: 520 };
export const GOAL = { depth: 34, mouth: 150 };          // mouth = goal height on screen
export const BALL_R = 9;
export const PLAYER_R = 15;

export const TEAMS = [
  {
    id: 0, name: "EMBER", short: "EMB", dir: 1,          // attacks right
    kit: "#d7263d", kitDark: "#8f1224", trim: "#ffd166", shorts: "#2b0a12",
    skin: ["#f2c79b", "#c68642", "#8d5524", "#ffdbac", "#e0ac69", "#a0662c", "#f1c27d"],
    hair: ["#1b1b1b", "#3b2314", "#000000", "#5a3a1a", "#222222", "#111111", "#40260f"],
  },
  {
    id: 1, name: "GLACIER", short: "GLA", dir: -1,       // attacks left
    kit: "#17b6e8", kitDark: "#0b6f96", trim: "#ffffff", shorts: "#06283d",
    skin: ["#ffdbac", "#e0ac69", "#f2c79b", "#8d5524", "#c68642", "#f1c27d", "#a0662c"],
    hair: ["#e8dcc3", "#222222", "#6b4a2a", "#111111", "#d9c9a3", "#000000", "#3b2314"],
  },
];

// 7v7 shape in pitch fractions (x from own goal, y across). Roles drive AI.
export const FORMATION = [
  { role: "GK",  x: 0.045, y: 0.50, pace: 0.82 },
  { role: "DEF", x: 0.20,  y: 0.24, pace: 0.94 },
  { role: "DEF", x: 0.20,  y: 0.76, pace: 0.94 },
  { role: "MID", x: 0.40,  y: 0.50, pace: 1.00 },
  { role: "MID", x: 0.46,  y: 0.18, pace: 1.02 },
  { role: "FWD", x: 0.62,  y: 0.34, pace: 1.08 },
  { role: "FWD", x: 0.62,  y: 0.68, pace: 1.08 },
];

// Tactics the player picks on the menu (keys 1/2/3) or mid-match (T).
export const TACTICS = [
  { name: "BALANCED", press: 0.55, line: 0.00, width: 1.00, blurb: "Hold shape, pick moments" },
  { name: "ALL-OUT PRESS", press: 0.95, line: 0.10, width: 0.86, blurb: "Hunt the ball high up" },
  { name: "COUNTER", press: 0.30, line: -0.10, width: 1.14, blurb: "Sit deep, break at pace" },
];

export const DIFFICULTY = [
  { name: "CLUB", aiPace: 0.92, aiReact: 0.55, keeper: 0.80 },
  { name: "PRO", aiPace: 1.00, aiReact: 0.75, keeper: 0.92 },
  { name: "LEGEND", aiPace: 1.07, aiReact: 0.95, keeper: 1.05 },
];

// Real seconds for a full 90-minute match at each length choice.
export const MATCH_LENGTHS = [
  { name: "1 MIN", seconds: 60 },
  { name: "2 MIN", seconds: 120 },
  { name: "3 MIN", seconds: 180 },
];

export const TUNING = {
  playerSpeed: 252,        // px per second, controlled player
  sprintBonus: 1.42,
  aiSpeed: 228,
  ballFriction: 0.55,      // velocity kept per second while rolling
  passSpeed: 560,
  throughSpeed: 500,
  shotMin: 520,
  shotMax: 980,
  dribbleStick: 26,        // how far ahead of the feet the ball sits
  tackleRange: 34,
  tackleCooldown: 0.85,
  staminaDrain: 0.16,      // per second of sprinting
  staminaRegen: 0.07,
  goalPause: 2.6,          // celebration before kickoff reset
  setPiecePause: 1.15,     // throw-in / corner / goal-kick banner time
};

export const CONTROLS = [
  ["WASD / Arrows", "Move"],
  ["Mouse", "Aim passes and shots"],
  ["Click / J", "Pass to the aimed team-mate"],
  ["L / Right-click", "Through ball into space"],
  ["Hold K / Space", "Charge a rising shot, release to fire"],
  ["Shift", "Sprint (drains stamina)"],
  ["Q", "Switch player / press the ball"],
  ["T", "Change tactics: Balanced, Press, Counter"],
  ["P", "Pause"],
  ["R", "Rematch at full time"],
];
