// (1.87) Settings -> Play in the background: a run goes on while the player is in another window or tab. On a computer
// only (Game.autoPause). A browser draws no pictures for a hidden tab and slows its timers down to
// one a second, but a worker's timer keeps its pace, so one of those says when it's time for the next step.
const CODE = 'let t; onmessage = (e) => { clearInterval(t); if (e.data) t = setInterval(() => postMessage(0), e.data); };';
const EVERY = 33; // ms: nothing is drawn, so 30 steps a second are plenty

export class Behind {
  constructor(step) { this.step = step; this.worker = null; this.on = false; }
  // true when the game can go on; false where the browser doesn't allow it (then the run pauses as before)
  start() {
    if (this.on) return true;
    try {
      if (!this.worker) {
        const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
        this.worker = new Worker(url);
        this.worker.onmessage = () => { if (this.on) this.step(); };
        this.worker.onerror = () => { this.stop(); this.worker = null; };
      }
      this.worker.postMessage(EVERY);
      this.on = true;
    } catch { this.worker = null; this.on = false; }
    return this.on;
  }
  stop() { if (this.on) this.worker?.postMessage(0); this.on = false; }
}
