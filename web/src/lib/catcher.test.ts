import { describe, expect, it } from "vitest";
import { createState, moveTo, multiplier, playerY, step, type Kind, type State } from "./catcher";

function dropAtPlayer(s: State, kind: Kind, x = s.x) {
  s.phase = "playing";
  s.spawnIn = 100;
  s.drops.push({ kind, x, y: (playerY(s) - 25) / s.height, speed: 0.5, seed: 0 });
  return advance(s, 0.12);
}
function advance(s: State, seconds: number) {
  const events = [];
  for (let t = 0; t < seconds; t += 0.01) events.push(...step(s, 0.01));
  return events;
}

describe("catcher", () => {
  it("scores catches and builds a multiplier", () => {
    const s = createState();
    for (let i = 0; i < 4; i++) dropAtPlayer(s, "star");
    expect(s.caught).toBe(4);
    expect(multiplier(s)).toBe(2);
    expect(s.score).toBe(50);
    dropAtPlayer(s, "crystal");
    expect(s.score).toBe(110);
  });

  it("removes lives for meteors with a grace period and ends at zero", () => {
    const s = createState();
    dropAtPlayer(s, "meteor");
    expect(s.lives).toBe(2);
    dropAtPlayer(s, "meteor");
    expect(s.lives).toBe(2);
    s.invulnerable = 0;
    dropAtPlayer(s, "heart");
    expect(s.lives).toBe(3);
    for (let i = 0; i < 3; i++) {
      s.invulnerable = 0;
      dropAtPlayer(s, "meteor");
    }
    expect(s.lives).toBe(0);
    expect(s.phase).toBe("over");
  });

  it("keeps the player in bounds and freezes when paused", () => {
    const s = createState();
    moveTo(s, -1);
    expect(s.x).toBeGreaterThan(0);
    moveTo(s, 2);
    expect(s.x).toBeLessThan(1);
    s.phase = "paused";
    step(s, 0.05, -1);
    expect(s.time).toBe(0);
  });

  it("resets the streak when a star is missed", () => {
    const s = createState();
    s.phase = "playing";
    s.spawnIn = 100;
    s.streak = 5;
    s.drops.push({ kind: "star", x: 0.05, y: 1, speed: 2, seed: 0 });
    step(s, 0.1);
    expect(s.streak).toBe(0);
  });
});
