import { COLORS, clamp, playerWidth, playerY, unit, type Drop, type Kind, type State } from "./catcher";

const stars = Array.from({ length: 110 }, (_, i) => {
  const a = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const b = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  return { x: a - Math.floor(a), y: b - Math.floor(b), size: 0.6 + (i % 5) * 0.32, phase: i * 1.7 };
});

function starPath(ctx: CanvasRenderingContext2D, r: number, points = 5, inner = 0.46): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    const radius = i % 2 === 0 ? r : r * inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function shape(ctx: CanvasRenderingContext2D, kind: Kind, r: number): void {
  if (kind === "star") starPath(ctx, r);
  else if (kind === "crystal") {
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.8, -r * 0.2);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 0.8, -r * 0.2);
    ctx.closePath();
  } else if (kind === "meteor") starPath(ctx, r * 1.1, 7, 0.65);
  else if (kind === "magnet") {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else {
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.bezierCurveTo(-r * 1.8, -r * 0.1, -r * 0.65, -r * 1.4, 0, -r * 0.45);
    ctx.bezierCurveTo(r * 0.65, -r * 1.4, r * 1.8, -r * 0.1, 0, r);
    ctx.closePath();
  }
}

function drawDrop(ctx: CanvasRenderingContext2D, s: State, d: Drop, clock: number): void {
  const x = d.x * s.width;
  const y = d.y * s.height;
  const r = 15 * unit(s);
  const color = COLORS[d.kind];

  ctx.save();
  ctx.translate(x, y);
  const trail = ctx.createLinearGradient(0, -r * 4, 0, 0);
  trail.addColorStop(0, "rgba(0,0,0,0)");
  trail.addColorStop(1, color + "55");
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.moveTo(0, -r * 4);
  ctx.lineTo(r * 0.55, 0);
  ctx.lineTo(-r * 0.55, 0);
  ctx.closePath();
  ctx.fill();

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.7);
  glow.addColorStop(0, color + "66");
  glow.addColorStop(1, color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(-r * 2.7, -r * 2.7, r * 5.4, r * 5.4);

  if (d.kind === "meteor") ctx.rotate(clock * 1.5 + d.seed);
  else if (d.kind !== "magnet" && d.kind !== "heart") ctx.rotate(Math.sin(clock * 2 + d.seed) * 0.28);

  ctx.fillStyle = d.kind === "magnet" || d.kind === "meteor" ? "#24132f" : color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  shape(ctx, d.kind, r);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (d.kind === "meteor") {
    ctx.rotate(-(clock * 1.5 + d.seed));
    ctx.fillStyle = color;
    ctx.fillRect(-1.8, -r * 0.48, 3.6, r * 0.58);
    ctx.fillRect(-1.8, r * 0.3, 3.6, 3.6);
  } else if (d.kind === "magnet") {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, r * 0.5);
    ctx.lineTo(-r * 0.45, -r * 0.05);
    ctx.arc(0, -r * 0.05, r * 0.45, Math.PI, 0);
    ctx.lineTo(r * 0.45, r * 0.5);
    ctx.stroke();
  } else if (d.kind === "crystal") {
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(0, r * 1.15);
    ctx.moveTo(-r * 0.8, -r * 0.2);
    ctx.lineTo(r * 0.8, -r * 0.2);
    ctx.stroke();
  } else if (d.kind === "star") {
    ctx.fillStyle = "#fffbe0";
    ctx.beginPath();
    ctx.arc(-r * 0.12, -r * 0.12, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function draw(ctx: CanvasRenderingContext2D, s: State, clock: number, reducedMotion: boolean): void {
  const w = s.width;
  const h = s.height;
  const u = unit(s);
  ctx.save();

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#080b24");
  bg.addColorStop(0.55, "#11113b");
  bg.addColorStop(1, "#21134b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const nebula = ctx.createRadialGradient(w * 0.15, h * 0.3, 0, w * 0.15, h * 0.3, Math.max(w, h) * 0.6);
  nebula.addColorStop(0, "rgba(87,45,180,0.28)");
  nebula.addColorStop(1, "rgba(87,45,180,0)");
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, w, h);

  const nebula2 = ctx.createRadialGradient(w * 0.9, h * 0.7, 0, w * 0.9, h * 0.7, Math.max(w, h) * 0.5);
  nebula2.addColorStop(0, "rgba(14,145,180,0.22)");
  nebula2.addColorStop(1, "rgba(14,145,180,0)");
  ctx.fillStyle = nebula2;
  ctx.fillRect(0, 0, w, h);

  for (const st of stars) {
    const alpha = reducedMotion ? 0.7 : 0.45 + 0.4 * Math.sin(clock * 1.4 + st.phase);
    ctx.globalAlpha = Math.max(0.15, alpha);
    ctx.fillStyle = "#dbeafe";
    const y = (st.y * h + (reducedMotion ? 0 : s.time * 12 * st.size)) % h;
    ctx.fillRect(st.x * w, y, st.size, st.size);
  }
  ctx.globalAlpha = 1;

  // Distant ringed planet.
  const pr = clamp(Math.min(w, h) * 0.17, 45, 150);
  const planetX = w * 0.83;
  const planetY = h * 0.36;
  const planet = ctx.createLinearGradient(planetX - pr, planetY - pr, planetX + pr, planetY + pr);
  planet.addColorStop(0, "#493b89");
  planet.addColorStop(1, "#19183f");
  ctx.fillStyle = planet;
  ctx.beginPath();
  ctx.arc(planetX, planetY, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(planetX, planetY);
  ctx.rotate(-0.35);
  ctx.strokeStyle = "rgba(167,139,250,0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, pr * 1.65, pr * 0.35, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Perspective floor.
  const horizon = h * 0.82;
  ctx.strokeStyle = "rgba(129,140,248,0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -8; i <= 8; i++) {
    ctx.moveTo(w / 2 + i * w * 0.035, horizon);
    ctx.lineTo(w / 2 + i * w * 0.18, h);
  }
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const y = horizon + (h - horizon) * t * t;
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  if (s.shake > 0 && !reducedMotion) {
    ctx.translate(Math.sin(clock * 90) * 6 * s.shake, Math.cos(clock * 73) * 4 * s.shake);
  }

  for (const d of s.drops) drawDrop(ctx, s, d, reducedMotion ? 0 : clock);

  const px = s.x * w;
  const py = playerY(s);
  const half = playerWidth(s) / 2;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(reducedMotion ? 0 : s.tilt);
  if (s.invulnerable > 0 && Math.floor(s.invulnerable * 10) % 2 === 0) ctx.globalAlpha = 0.4;

  const shipColor = s.magnet > 0 ? COLORS.magnet : "#55f5c5";
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, half * 1.5);
  halo.addColorStop(0, shipColor + "44");
  halo.addColorStop(1, shipColor + "00");
  ctx.fillStyle = halo;
  ctx.fillRect(-half * 1.5, -half * 1.5, half * 3, half * 3);

  const flame = 14 + (reducedMotion ? 0 : Math.sin(clock * 24) * 3);
  ctx.fillStyle = "#f0abfc";
  ctx.beginPath();
  ctx.moveTo(-12 * u, 12);
  ctx.lineTo(0, 12 + flame * u);
  ctx.lineTo(12 * u, 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(125,211,252,0.8)";
  ctx.beginPath();
  ctx.ellipse(0, -7, 19 * u, 17 * u, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = shipColor;
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#102d40";
  ctx.strokeStyle = shipColor;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-half, -9);
  ctx.lineTo(-half * 0.72, 6);
  ctx.lineTo(-half * 0.3, 15);
  ctx.lineTo(half * 0.3, 15);
  ctx.lineTo(half * 0.72, 6);
  ctx.lineTo(half, -9);
  ctx.lineTo(half * 0.65, -3);
  ctx.lineTo(-half * 0.65, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = shipColor;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(i * half * 0.4, 5, 2.8 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  if (s.magnet > 0) {
    ctx.strokeStyle = "rgba(199,146,255,0.65)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.ellipse(0, -3, half + 12, 32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  for (const p of s.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x * w - p.size / 2, p.y * h - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const p of s.popups) {
    ctx.globalAlpha = clamp(p.life * 1.5, 0, 1);
    ctx.font = `800 ${Math.round(17 * u)}px Manrope, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0b0d29";
    ctx.strokeText(p.text, p.x * w, p.y * h);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x * w, p.y * h);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

