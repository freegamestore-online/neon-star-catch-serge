export type Kind = "star" | "crystal" | "meteor" | "magnet" | "heart";
export type Phase = "ready" | "playing" | "paused" | "over";
export type SoundEvent = "score" | "power" | "hit" | "level" | "over";

export interface Drop {
  kind: Kind;
  x: number;
  y: number;
  speed: number;
  seed: number;
}
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}
export interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}
export interface State {
  width: number;
  height: number;
  x: number;
  tilt: number;
  phase: Phase;
  score: number;
  lives: number;
  streak: number;
  bestStreak: number;
  caught: number;
  level: number;
  time: number;
  spawnIn: number;
  spawns: number;
  invulnerable: number;
  magnet: number;
  shake: number;
  banner: number;
  lastX: number;
  drops: Drop[];
  particles: Particle[];
  popups: Popup[];
}

export const COLORS: Record<Kind, string> = {
  star: "#ffe066",
  crystal: "#43e8ff",
  meteor: "#ff4d6d",
  magnet: "#c792ff",
  heart: "#ff8bd1",
};

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const multiplier = (s: State) => Math.min(5, 1 + Math.floor(s.streak / 4));
export const unit = (s: State) => clamp(Math.min(s.width / 420, s.height / 460), 0.78, 1.25);
export const playerWidth = (s: State) => clamp(s.width * 0.23, 82, 155);
export const playerY = (s: State) => s.height - clamp(s.height * 0.09, 30, 58);

export function createState(width = 400, height = 600): State {
  return {
    width, height, x: 0.5, tilt: 0, phase: "ready",
    score: 0, lives: 3, streak: 0, bestStreak: 0, caught: 0,
    level: 1, time: 0, spawnIn: 0.25, spawns: 0,
    invulnerable: 0, magnet: 0, shake: 0, banner: 0, lastX: 0.5,
    drops: [], particles: [], popups: [],
  };
}

export function decorativeState(width = 400, height = 600): State {
  const s = createState(width, height);
  s.drops = [
    { kind: "star", x: 0.15, y: 0.2, speed: 0.2, seed: 1 },
    { kind: "crystal", x: 0.82, y: 0.16, speed: 0.2, seed: 2 },
    { kind: "meteor", x: 0.86, y: 0.65, speed: 0.2, seed: 3 },
    { kind: "star", x: 0.2, y: 0.73, speed: 0.2, seed: 4 },
    { kind: "magnet", x: 0.72, y: 0.82, speed: 0.2, seed: 5 },
    { kind: "star", x: 0.42, y: 0.08, speed: 0.2, seed: 6 },
  ];
  return s;
}

export function moveTo(s: State, x: number): void {
  const half = playerWidth(s) / 2 / s.width;
  s.x = clamp(x, half, 1 - half);
}

export function resize(s: State, width: number, height: number): void {
  s.width = Math.max(1, width);
  s.height = Math.max(1, height);
  moveTo(s, s.x);
}

function spawn(s: State): void {
  const n = s.spawns++;
  const roll = Math.random();
  let kind: Kind = "star";
  if (n < 3) kind = n === 2 ? "crystal" : "star";
  else if (n === 8) kind = "magnet";
  else {
    const meteorChance = Math.min(0.34, 0.21 + (s.level - 1) * 0.025);
    if (roll < meteorChance) kind = "meteor";
    else if (roll < meteorChance + 0.025 && s.lives < 3) kind = "heart";
    else if (roll < meteorChance + 0.055) kind = "magnet";
    else if (roll < meteorChance + 0.19) kind = "crystal";
  }

  let x = 0.07 + Math.random() * 0.86;
  if (n === 0) x = s.x;
  else if (n < 3) x = clamp(s.x + (Math.random() - 0.5) * 0.3, 0.1, 0.9);
  else if (kind === "meteor") {
    // Keep meteors from overlapping recently spawned collectibles.
    const nearby = s.drops.filter((d) => d.y < 0.25);
    let bestScore = -1;
    for (let i = 0; i < 6; i++) {
      const candidate = 0.07 + Math.random() * 0.86;
      const distance = nearby.reduce((m, d) => Math.min(m, Math.abs(d.x - candidate)), 1);
      if (distance > bestScore) {
        bestScore = distance;
        x = candidate;
      }
    }
  } else if (Math.abs(x - s.lastX) > 0.55) {
    x = clamp((x + s.lastX) / 2, 0.07, 0.93);
  }
  if (kind !== "meteor") s.lastX = x;

  const base = 0.28 + Math.min(s.level - 1, 10) * 0.035;
  s.drops.push({
    kind, x, y: -0.05,
    speed: base * (0.92 + Math.random() * 0.16) * (kind === "crystal" ? 1.12 : 1),
    seed: Math.random() * Math.PI * 2,
  });
}

function burst(s: State, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 210;
    const max = 0.35 + Math.random() * 0.4;
    s.particles.push({
      x: x / s.width, y: y / s.height,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: max, max, color, size: 2 + Math.random() * 3,
    });
  }
  if (s.particles.length > 220) s.particles.splice(0, s.particles.length - 220);
}

function popup(s: State, x: number, y: number, text: string, color: string): void {
  s.popups.push({
    x: clamp(x / s.width, 0.12, 0.88),
    y: (y - 30) / s.height,
    text, color, life: 1,
  });
  if (s.popups.length > 8) s.popups.shift();
}

export function step(s: State, dt: number, direction = 0): SoundEvent[] {
  const events: SoundEvent[] = [];
  if (s.phase !== "playing") return events;
  s.time += dt;
  const beforeX = s.x;
  if (direction !== 0) {
    const speed = Math.max(s.width * 0.95, 340);
    moveTo(s, s.x + (direction * speed * dt) / s.width);
  }
  const movement = (s.x - beforeX) / Math.max(dt, 0.001);
  s.tilt += (clamp(movement * 0.35, -0.22, 0.22) - s.tilt) * Math.min(1, dt * 12);

  s.invulnerable = Math.max(0, s.invulnerable - dt);
  s.magnet = Math.max(0, s.magnet - dt);
  s.shake = Math.max(0, s.shake - dt * 1.8);
  s.banner = Math.max(0, s.banner - dt);

  const level = 1 + Math.floor(s.time / 20);
  if (level > s.level) {
    s.level = level;
    s.banner = 2;
    s.score += 50;
    events.push("level");
  }

  s.spawnIn -= dt;
  if (s.spawnIn <= 0) {
    spawn(s);
    s.spawnIn = Math.max(0.3, 0.72 - (s.level - 1) * 0.065) * (0.85 + Math.random() * 0.3);
  }

  const px = s.x * s.width;
  const py = playerY(s);
  const half = playerWidth(s) / 2;
  const radius = 15 * unit(s);
  const remaining: Drop[] = [];

  for (const d of s.drops) {
    const prevY = d.y * s.height;
    d.y += d.speed * dt;
    if (s.magnet > 0 && d.kind !== "meteor" && d.y > 0.12) {
      d.x += (s.x - d.x) * Math.min(1, dt * 7);
    }
    const x = d.x * s.width;
    const y = d.y * s.height;
    const crossed = prevY <= py + 12 && y >= py - radius - 8;
    const hit = crossed && Math.abs(x - px) <= half + (d.kind === "meteor" ? -4 : radius * 0.65);

    if (hit) {
      if (d.kind === "meteor") {
        if (s.invulnerable > 0) {
          burst(s, x, py, "#64748b", 5);
        } else {
          s.lives -= 1;
          s.streak = 0;
          s.invulnerable = 2;
          s.shake = 1;
          burst(s, x, py, COLORS.meteor, 28);
          popup(s, x, py, "−1 life", COLORS.meteor);
          events.push("hit");
          if (s.lives <= 0) {
            s.lives = 0;
            s.phase = "over";
            events.push("over");
          }
        }
      } else {
        s.streak += 1;
        s.caught += 1;
        s.bestStreak = Math.max(s.bestStreak, s.streak);
        const m = multiplier(s);
        let text: string;
        if (d.kind === "magnet") {
          s.magnet = 6;
          s.score += 10 * m;
          text = "MAGNET!";
          events.push("power");
        } else if (d.kind === "heart") {
          if (s.lives < 3) {
            s.lives += 1;
            text = "+1 life";
          } else {
            s.score += 50;
            text = "+50";
          }
          events.push("power");
        } else {
          const points = (d.kind === "crystal" ? 30 : 10) * m;
          s.score += points;
          text = `+${points}`;
          events.push(s.streak % 4 === 0 && s.streak <= 16 ? "power" : "score");
        }
        burst(s, x, py, COLORS[d.kind], d.kind === "star" ? 12 : 20);
        popup(s, x, py, text, COLORS[d.kind]);
      }
      if (s.phase === "over") break;
      continue;
    }

    if (y > s.height + radius * 2) {
      if (d.kind === "star" || d.kind === "crystal") s.streak = 0;
      continue;
    }
    remaining.push(d);
  }
  s.drops = remaining;

  for (const p of s.particles) {
    p.life -= dt;
    p.x += (p.vx * dt) / s.width;
    p.y += (p.vy * dt) / s.height;
    p.vy += 180 * dt;
  }
  s.particles = s.particles.filter((p) => p.life > 0);
  for (const p of s.popups) {
    p.life -= dt * 1.15;
    p.y -= (35 * dt) / s.height;
  }
  s.popups = s.popups.filter((p) => p.life > 0);
  return events;
}
