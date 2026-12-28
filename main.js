'use strict';

const english = document.documentElement.lang === 'en';

/* ---------- Last change on GitHub ---------- */
// The line stays hidden when GitHub does not answer or the last change is older than 30 days.
async function showActivity() {
  const line = document.getElementById('activity');
  if (!line) return;
  try {
    const res = await fetch('https://api.github.com/repos/MareqU/czech-test-data/commits?per_page=1');
    if (!res.ok) return;
    const [last] = await res.json();
    const days = daysSince(new Date(last.commit.committer.date));
    if (!(days <= 30)) return;
    line.querySelector('a').textContent = ago(days);
    line.hidden = false;
  } catch { /* stays hidden */ }
}

function daysSince(date) {
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((day(new Date()) - day(date)) / 864e5));
}

function ago(days) {
  if (days === 0) return english ? 'today' : 'dnes';
  if (days === 1) return english ? 'yesterday' : 'včera';
  return english ? `${days} days ago` : `před ${days} dny`;
}

/* ---------- The bug ---------- */
// Walks along its line, runs from the mouse, gets tired, and can be caught.
class Bug {
  constructor(track, button, note) {
    this.track = track; this.button = button; this.note = note;
    this.x = 0; this.y = 0; this.dir = 1; this.angle = 0;
    this.walk = 3; this.rest = 0; this.energy = 3.5; this.dash = 0;
    this.away = false; this.caught = false; this.scared = false; this.side = 1;
    this.mouse = null; this.pressed = -1e4; this.pressing = false;
    this.moves = !matchMedia('(prefers-reduced-motion: reduce)').matches;

    button.hidden = false;
    button.addEventListener('pointerdown', (e) => this.press(e));
    // Keyboard and assistive technology: no chase, it is caught right away.
    button.addEventListener('click', () => {
      if (!this.pressing && performance.now() - this.pressed > 800) this.toggle();
    });
    for (const type of ['pointerup', 'pointercancel']) {
      addEventListener(type, () => {
        if (this.pressing) { this.pressing = false; this.pressed = performance.now(); }
      });
    }
    this.draw(true);
    if (!this.moves) return;

    addEventListener('pointermove', (e) => {
      this.mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    });
    let last = 0;
    const tick = (now) => {
      this.step(Math.min(0.05, (now - (last || now)) / 1000));
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // A press catches a moving bug more reliably than a click.
  press(e) {
    if (e.button) return;
    this.pressing = true;
    this.pressed = performance.now();
    // A finger cannot chase it, so the first tap only scares it away.
    if (e.pointerType !== 'mouse' && this.moves && !this.caught && !this.scared) {
      this.scared = true;
      this.dash = 0.9;
      this.dashAngle = Math.random() * Math.PI * 2;
      return;
    }
    this.toggle();
  }

  toggle() {
    this.caught = !this.caught;
    this.scared = false;
    this.dash = 0;
    this.energy = 3.5;
    // A caught bug stays for a moment, then goes back to its line.
    this.rest = this.caught ? 1.5 : 0.4;
    const { catch: catchIt, free, note } = this.button.dataset;
    this.button.setAttribute('aria-label', this.caught ? free : catchIt);
    this.note.textContent = this.caught ? note : '';
    this.draw(true);
  }

  step(dt) {
    if (this.caught && !this.away) return this.draw(true);
    const box = this.track.getBoundingClientRect();
    const max = Math.max(0, box.width - 44);
    if (this.caught) return this.goHome(dt, max);

    const cx = box.left + this.x + 22;
    const cy = box.bottom - 11 + this.y;
    // Only a moving mouse scares it; a parked one does not.
    const m = this.mouse && performance.now() - this.mouse.t < 600 ? this.mouse : null;
    const dx = m ? cx - m.x : 0;
    const dy = m ? cy - m.y : 0;
    const d = m ? Math.hypot(dx, dy) || 1 : Infinity;
    if (d < 130 || this.dash > 0) return this.flee(dt, box, cx, cy, dx / d, dy / d);
    if (this.away) return this.goHome(dt, max);
    if (this.rest > 0) { this.rest -= dt; return this.draw(true); }

    this.walk -= dt;
    if (this.walk < 0) { this.walk = 2 + Math.random() * 4; this.rest = 0.5 + Math.random() * 1.5; }
    this.x += this.dir * 32 * dt;
    if (this.x >= max) { this.x = max; this.dir = -1; }
    if (this.x <= 0) { this.x = 0; this.dir = 1; }
    this.angle = this.dir > 0 ? 0 : Math.PI;
    this.draw(false);
  }

  // Runs from the mouse anywhere in the visible page and slows down when tired.
  flee(dt, box, cx, cy, ux, uy) {
    const w = document.documentElement.clientWidth;
    const h = innerHeight;
    const edge = 80;
    if (!this.away) this.side = Math.random() < 0.5 ? -1 : 1;
    this.away = true;
    this.rest = 1.5;
    if (this.dash > 0) {
      this.dash -= dt;
      ux = Math.cos(this.dashAngle);
      uy = Math.sin(this.dashAngle);
    }
    let vx = ux - uy * 0.5 * this.side;
    let vy = uy + ux * 0.5 * this.side;
    if (cx < edge) vx += (edge - cx) / edge * 1.6;
    if (cx > w - edge) vx -= (cx - w + edge) / edge * 1.6;
    if (cy < edge) vy += (edge - cy) / edge * 1.6;
    if (cy > h - edge) vy -= (cy - h + edge) / edge * 1.6;
    this.energy = Math.max(0, this.energy - dt);
    this.move(vx, vy, this.energy > 0 ? 560 : 120, dt);
    this.x = clamp(box.left + this.x + 22, 24, w - 24) - box.left - 22;
    this.y = clamp(box.bottom - 11 + this.y, 24, h - 24) - box.bottom + 11;
    this.draw(false, true);
  }

  goHome(dt, max) {
    this.energy = Math.min(3.5, this.energy + dt * 0.5);
    if (this.rest > 0) { this.rest -= dt; return this.draw(true); }
    const tx = clamp(this.x, 0, max) - this.x;
    const ty = -this.y;
    const left = Math.hypot(tx, ty);
    const speed = this.caught ? Math.max(300, left) : Math.max(90, left / 4);
    if (left <= speed * dt + 1) {
      this.x += tx; this.y = 0; this.angle = 0;
      this.away = false; this.scared = false; this.energy = 3.5; this.walk = 3;
      return this.draw(false);
    }
    this.move(tx, ty, speed, dt);
    this.draw(false);
  }

  move(vx, vy, speed, dt) {
    const len = Math.hypot(vx, vy);
    if (len < 0.01) return;
    this.x += vx / len * speed * dt;
    this.y += vy / len * speed * dt;
    const turn = Math.atan2(vy, vx) - this.angle;
    this.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 14);
  }

  draw(still, run = false) {
    this.button.toggleAttribute('data-still', still);
    this.button.toggleAttribute('data-run', run);
    this.button.style.transform = `translate(${this.x.toFixed(1)}px, ${this.y.toFixed(1)}px) rotate(${this.angle.toFixed(3)}rad)`;
    if (!this.caught) return;
    const box = this.track.getBoundingClientRect();
    const right = document.documentElement.clientWidth - 12 - this.note.offsetWidth - box.left;
    const x = Math.max(12 - box.left, Math.min(this.x, right));
    const below = box.bottom + this.y + 50 < innerHeight;
    this.note.style.transform = `translate(${x.toFixed(1)}px, ${(this.y + (below ? 34 : -34)).toFixed(1)}px)`;
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

showActivity();
new Bug(document.getElementById('track'), document.getElementById('bug'), document.getElementById('note'));
