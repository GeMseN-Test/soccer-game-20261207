// Keyboard and mouse state. The world reads intents, never raw events,
// so the same intents can be scripted for screenshots and tests.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();       // keys that went down this frame
    this.mouse = { x: 1090, y: 310, down: false, clicked: false, rightClicked: false };
    this.shotHeld = false;
    this.shotReleased = false;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (k === "k" || k === " ") this.shotHeld = true;
    });
    window.addEventListener("keyup", (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if (k === "k" || k === " ") { this.shotHeld = false; this.shotReleased = true; }
    });

    const toGame = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      };
    };
    canvas.addEventListener("mousemove", (e) => Object.assign(this.mouse, toGame(e)));
    canvas.addEventListener("mousedown", (e) => {
      Object.assign(this.mouse, toGame(e));
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (e.button === 2) this.mouse.rightClicked = true;
    });
    window.addEventListener("mouseup", () => { this.mouse.down = false; });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  axis() {
    let x = 0, y = 0;
    if (this.keys.has("a") || this.keys.has("arrowleft")) x -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) x += 1;
    if (this.keys.has("w") || this.keys.has("arrowup")) y -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) y += 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len, moving: x !== 0 || y !== 0 };
  }

  sprinting() { return this.keys.has("shift"); }
  hit(key) { return this.pressed.has(key); }

  // Called once at the end of every frame to clear one-shot intents.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
    this.shotReleased = false;
  }
}
