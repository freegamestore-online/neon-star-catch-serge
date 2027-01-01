import {
  GameButton,
  GameShell,
  GameTopbar,
  useGameSounds,
  useSound,
} from "@freegamestore/games";
import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent } from "react";
import {
  createState,
  decorativeState,
  moveTo,
  multiplier,
  resize,
  step,
  type Phase,
  type SoundEvent,
  type State,
} from "./lib/catcher";
import { draw } from "./lib/render";

const BEST_KEY = "neon-star-catch-serge-best";

function loadBest(): number {
  try {
    const value = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

type PlaySound = (event: SoundEvent) => void;

function SoundBridge({ soundRef }: { soundRef: MutableRefObject<PlaySound | null> }) {
  const sounds = useGameSounds();
  const { muted } = useSound();
  useEffect(() => {
    soundRef.current = (event) => {
      if (muted) return;
      if (event === "score") sounds.playScore();
      else if (event === "power") sounds.playClear();
      else if (event === "hit") sounds.playError();
      else if (event === "level") sounds.playLevelUp();
      else sounds.playGameOver();
    };
    return () => {
      soundRef.current = null;
    };
  }, [sounds, muted, soundRef]);
  return null;
}

function snapshot(s: State) {
  return {
    phase: s.phase,
    score: s.score,
    lives: s.lives,
    level: s.level,
    multiplier: multiplier(s),
    magnet: Math.ceil(s.magnet),
    banner: s.banner > 0,
    caught: s.caught,
    bestStreak: s.bestStreak,
  };
}
type Hud = ReturnType<typeof snapshot>;

const PRIORITY: Record<SoundEvent, number> = { score: 1, power: 2, hit: 3, level: 4, over: 5 };

function Legend() {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-left text-xs font-semibold sm:text-sm">
      <span className="flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true" className="w-4 text-center text-lg leading-none text-warning">★</span> Stars +10</span>
      <span className="flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true" className="w-4 text-center text-lg leading-none text-accent">◆</span> Crystals +30</span>
      <span className="flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true" className="w-4 text-center text-lg leading-none">∪</span> Magnets attract</span>
      <span className="flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true" className="w-4 text-center text-lg leading-none text-danger">✹</span> Avoid meteors</span>
    </div>
  );
}

export default function App() {
  const game = useRef<State>(decorativeState());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const keys = useRef(new Set<string>());
  const soundRef = useRef<PlaySound | null>(null);
  const [hud, setHud] = useState<Hud>(() => snapshot(game.current));
  const lastHud = useRef<Hud>(hud);
  const [best, setBest] = useState(loadBest);
  const bestRef = useRef(best);
  const [newBest, setNewBest] = useState(false);
  const initialBest = useRef(best);
  const endedAt = useRef(0);

  function sync() {
    const s = game.current;
    if (s.score > bestRef.current) {
      bestRef.current = s.score;
      setBest(s.score);
      try {
        localStorage.setItem(BEST_KEY, String(s.score));
      } catch {
        // The game remains playable when browser storage is unavailable.
      }
    }
    const next = snapshot(s);
    const prev = lastHud.current;
    if ((Object.keys(next) as (keyof Hud)[]).some((k) => next[k] !== prev[k])) {
      lastHud.current = next;
      setHud(next);
    }
  }

  function blurButton() {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function start() {
    const old = game.current;
    const next = createState(old.width, old.height);
    next.phase = "playing";
    // Stagger the opening stars so the action starts without a long wait.
    next.drops = [
      { kind: "star", x: 0.5, y: 0.42, speed: 0.28, seed: 1 },
      { kind: "star", x: 0.5 + (Math.random() < 0.5 ? -0.18 : 0.18), y: 0.18, speed: 0.28, seed: 2 },
    ];
    next.lastX = next.drops[1]!.x;
    game.current = next;
    keys.current.clear();
    initialBest.current = bestRef.current;
    setNewBest(false);
    sync();
    blurButton();
  }

  function pause() {
    if (game.current.phase !== "playing") return;
    game.current.phase = "paused";
    keys.current.clear();
    sync();
  }

  function resume() {
    if (game.current.phase !== "paused") return;
    game.current.phase = "playing";
    keys.current.clear();
    sync();
    blurButton();
  }

  function togglePause() {
    const phase = game.current.phase;
    if (phase === "playing") {
      pause();
      blurButton();
    } else if (phase === "paused") resume();
    else start();
  }

  const actions = useRef({ start, pause, resume, togglePause, sync });
  actions.current = { start, pause, resume, togglePause, sync };

  useEffect(() => {
    const canvas = canvasRef.current;
    const area = areaRef.current;
    if (!canvas || !area) return;
    const ctx = canvas.getContext("2d");
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    function fit() {
      if (!canvas || !area) return;
      const rect = area.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      resize(game.current, width, height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    fit();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    observer?.observe(area);
    window.addEventListener("resize", fit);

    let frame = 0;
    let last = performance.now();
    let clock = 0;

    function loop(now: number) {
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      clock += dt;
      const s = game.current;
      const left = keys.current.has("ArrowLeft") || keys.current.has("KeyA");
      const right = keys.current.has("ArrowRight") || keys.current.has("KeyD");
      const events = step(s, dt, (right ? 1 : 0) - (left ? 1 : 0));
      if (events.length) {
        const event = events.reduce((a, b) => (PRIORITY[b] > PRIORITY[a] ? b : a));
        soundRef.current?.(event);
      }
      const phase = s.phase as Phase;
      if (s.phase === "over" && lastHud.current.phase !== "over") {
        endedAt.current = performance.now();
        setNewBest(s.score > initialBest.current);
        keys.current.clear();
      }
      if (phase === "playing" || events.length) actions.current.sync();

      if (ctx && canvas) {
        ctx.setTransform(canvas.width / s.width, 0, 0, canvas.height / s.height, 0, 0);
        draw(ctx, s, clock, motion?.matches ?? false);
      }
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const code = e.code || (
        e.key.length === 1 ? (e.key === " " ? "Space" : "Key" + e.key.toUpperCase()) : e.key
      );
      const movement = ["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(code);
      if (movement) {
        e.preventDefault();
        keys.current.add(code);
        return;
      }
      if (code === "ArrowUp" || code === "ArrowDown") {
        e.preventDefault();
        return;
      }
      const s = game.current;
      if (code === "KeyP" || code === "Escape") {
        if (!e.repeat && (s.phase === "playing" || s.phase === "paused")) {
          e.preventDefault();
          actions.current.togglePause();
        }
        return;
      }
      if (code === "Space" || code === "Enter") {
        const target = e.target;
        if (target instanceof HTMLElement && target.closest("button, a, input, select, textarea")) return;
        e.preventDefault();
        if (e.repeat) return;
        if (s.phase === "playing") {
          if (code === "Space") actions.current.pause();
        } else if (s.phase === "paused") {
          actions.current.resume();
        } else if (s.phase !== "over" || performance.now() - endedAt.current > 600) {
          actions.current.start();
        }
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      keys.current.delete(e.code);
    }
    function onVisibility() {
      if (document.hidden) {
        keys.current.clear();
        actions.current.pause();
      }
    }
    function onBlur() {
      keys.current.clear();
      actions.current.pause();
    }
    function onClick(e: MouseEvent) {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const label = target.closest("[data-fgs-tb-btn]")?.getAttribute("aria-label");
      if (label === "Game rules" || label === "About this game") actions.current.pause();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("click", onClick, true);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  function point(e: PointerEvent<HTMLCanvasElement>) {
    const s = game.current;
    if (s.phase !== "playing") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0) moveTo(s, (e.clientX - rect.left) / rect.width);
  }

  const active = hud.phase === "playing" || hud.phase === "paused";

  return (
    <GameShell
      topbar={
        <GameTopbar
          title="Neon Star Catch"
          score={hud.score}
          showScore
          onPlayPause={togglePause}
          paused={hud.phase !== "playing"}
          onRestart={start}
          about={<a className="underline" href="https://freegamestore.online">Neon Star Catch on FreeGameStore</a>}
          rules={
            <div className="space-y-3 text-sm leading-relaxed">
              <p>Move your ship with the arrow keys, A and D, your mouse, or by dragging a finger across the playfield.</p>
              <p>Catch yellow stars for 10 points and cyan crystals for 30. Every 4 catches in a row raises your multiplier, up to ×5. Missing a star or crystal resets your streak.</p>
              <p>Avoid red meteors. You have 3 lives. Purple magnets attract collectibles for 6 seconds, and pink hearts restore a life.</p>
              <p>Every 20 seconds brings a faster level. Press Space, P, or Escape to pause.</p>
            </div>
          }
        />
      }
    >
      <SoundBridge soundRef={soundRef} />
      <div ref={areaRef} className="absolute inset-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          aria-label="Neon Star Catch playfield"
          className="absolute inset-0 block h-full w-full cursor-pointer touch-none"
          onPointerDown={(e) => {
            if (game.current.phase !== "playing") return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            point(e);
          }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse" || e.currentTarget.hasPointerCapture?.(e.pointerId)) point(e);
          }}
          onContextMenu={(e) => e.preventDefault()}
        />

        {active && (
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-1 p-2">
            <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2 py-1.5 text-xs font-bold text-ink sm:gap-3 sm:px-3 sm:text-sm">
              <span>Score <strong className="tabular-nums text-accent">{hud.score}</strong></span>
              <span className="text-danger" aria-label={`${hud.lives} lives`}>
                {"♥".repeat(hud.lives)}<span className="text-muted">{"♡".repeat(3 - hud.lives)}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-2 py-1.5 text-xs font-bold text-ink sm:gap-3 sm:px-3 sm:text-sm">
              <span>Combo ×{hud.multiplier}</span>
              <span>Lv {hud.level}</span>
              <span className="text-muted">Best {best}</span>
              {hud.magnet > 0 && <span>Magnet {hud.magnet}s</span>}
            </div>
          </div>
        )}

        {hud.phase === "playing" && hud.banner && (
          <div role="status" className="pointer-events-none absolute inset-x-0 top-24 flex justify-center">
            <span className="rounded-xl border border-line bg-panel px-5 py-2 font-display text-2xl font-bold text-ink">
              Level {hud.level}!
            </span>
          </div>
        )}

        {hud.phase === "playing" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-1 hidden text-center text-xs font-medium text-muted [@media(pointer:fine)]:block">
            <span className="rounded bg-panel px-2 py-0.5">← → / A D or mouse to move · Space to pause</span>
          </div>
        )}

        {hud.phase !== "playing" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/35 p-2">
            <div
              role="dialog"
              aria-labelledby="catcher-dialog-title"
              className="w-full max-w-sm rounded-2xl border border-line bg-paper p-5 text-center text-ink shadow-2xl [@media(max-height:480px)]:max-w-xl [@media(max-height:480px)]:p-3"
            >
              {hud.phase === "ready" && (
                <div className="space-y-4 [@media(max-height:480px)]:space-y-2">
                  <div>
                    <p className="mb-1 text-xs font-extrabold uppercase tracking-widest text-accent [@media(max-height:480px)]:hidden">Space arcade</p>
                    <h1 id="catcher-dialog-title" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl [@media(max-height:480px)]:text-2xl">
                      Neon Star Catch
                    </h1>
                    <p className="mt-2 text-sm text-muted [@media(max-height:480px)]:mt-1">
                      Catch the stars. Dodge the meteors. Chain your combos.
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-panel p-3 [@media(max-height:480px)]:p-2">
                    <Legend />
                  </div>
                  <GameButton size="lg" block onClick={start}>Start game</GameButton>
                  <div className="space-y-1 text-xs text-muted">
                    <p>Arrow keys, A / D, mouse, or drag with your finger.</p>
                    <p>Best score: {best}</p>
                  </div>
                </div>
              )}

              {hud.phase === "paused" && (
                <div className="space-y-4 [@media(max-height:480px)]:space-y-2">
                  <h1 id="catcher-dialog-title" className="font-display text-3xl font-extrabold">Paused</h1>
                  <p className="text-sm text-muted">Score {hud.score} · Level {hud.level} · {hud.lives} {hud.lives === 1 ? "life" : "lives"} left</p>
                  <div className="flex flex-col gap-2">
                    <GameButton block onClick={resume}>Resume</GameButton>
                    <GameButton block variant="secondary" onClick={start}>Restart</GameButton>
                  </div>
                </div>
              )}

              {hud.phase === "over" && (
                <div className="space-y-4 [@media(max-height:480px)]:space-y-2">
                  <div>
                    <h1 id="catcher-dialog-title" className="font-display text-3xl font-extrabold">Game over</h1>
                    {newBest && <p className="mt-1 text-sm font-bold text-accent">New best score!</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Score", value: hud.score },
                      { label: "Best", value: best },
                      { label: "Caught", value: hud.caught },
                      { label: "Best streak", value: hud.bestStreak },
                    ].map((item) => (
                      <div key={item.label} className="rounded-xl bg-panel p-2">
                        <div className="text-2xl font-extrabold tabular-nums [@media(max-height:480px)]:text-lg">{item.value}</div>
                        <div className="text-xs text-muted">{item.label}</div>
                      </div>
                    ))}
                  </div>
                  <GameButton size="lg" block onClick={start}>Play again</GameButton>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
}
