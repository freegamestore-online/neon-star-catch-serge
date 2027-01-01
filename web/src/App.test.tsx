import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { playerY, type State } from "./lib/catcher";

const tracked = vi.hoisted(() => ({ state: null as unknown }));

vi.mock("./lib/render", () => ({
  draw: (_ctx: unknown, state: unknown) => {
    tracked.state = state;
  },
}));

describe("App", () => {
  let callback: FrameRequestCallback;
  let now = 0;

  function frames(count: number) {
    act(() => {
      for (let i = 0; i < count; i++) {
        now += 50;
        callback(now);
      }
    });
  }

  beforeEach(() => {
    localStorage.clear();
    now = performance.now();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      setTransform() {},
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      callback = cb;
      return 1;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows the game field and supports starting, pausing, and resuming", () => {
    render(<App />);
    expect(screen.getByLabelText("Neon Star Catch playfield")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /start game/i }));
    expect(screen.queryByRole("button", { name: /start game/i })).toBeNull();
    fireEvent.keyDown(window, { key: "p", code: "KeyP" });
    expect(screen.getByRole("heading", { name: "Paused" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /resume/i }));
    expect(screen.queryByRole("heading", { name: "Paused" })).toBeNull();
  });

  it("shows game over, saves the score, and starts a new round", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /start game/i }));
    frames(1);
    const s = tracked.state as State;

    function hit(kind: "star" | "meteor") {
      s.spawnIn = 100;
      s.invulnerable = 0;
      s.drops = [{ kind, x: s.x, y: playerY(s) / s.height, speed: 0, seed: 0 }];
      frames(1);
    }

    hit("star");
    hit("meteor");
    hit("meteor");
    hit("meteor");
    expect(screen.getByRole("heading", { name: "Game over" })).toBeTruthy();
    expect(localStorage.getItem("neon-star-catch-serge-best")).toBe("10");
    fireEvent.click(screen.getByRole("button", { name: /play again/i }));
    expect(screen.queryByRole("heading", { name: "Game over" })).toBeNull();
    expect(screen.getByLabelText("3 lives")).toBeTruthy();
  });
});
