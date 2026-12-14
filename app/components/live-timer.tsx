import { useEffect, useId, useRef, useState } from "react";

const DURATIONS = [
  { label: "30s", seconds: 30 },
  { label: "45s", seconds: 45 },
  { label: "1m", seconds: 60 },
  { label: "2m", seconds: 120 },
];

type Status = "idle" | "running" | "paused" | "done";

function format(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// Short buzzer beeps through Web Audio. The context is created on the
// Start tap so mobile browsers allow it to play sound later.
function useBuzzer() {
  const ctx = useRef<AudioContext | null>(null);

  function unlock() {
    if (!ctx.current) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AC) ctx.current = new AC();
    }
    void ctx.current?.resume();
  }

  function beep(times: number, freq = 880) {
    const ac = ctx.current;
    if (!ac) return;
    for (let i = 0; i < times; i++) {
      const start = ac.currentTime + i * 0.3;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain).connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    }
  }

  return { unlock, beep };
}

// Keep the phone screen on while a go is running.
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    navigator.wakeLock
      .request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    return () => void lock?.release();
  }, [active]);
}

export function LiveTimer() {
  const [seconds, setSeconds] = useState(30);
  const [status, setStatus] = useState<Status>("idle");
  const [remaining, setRemaining] = useState(30_000);
  const endAt = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const selectId = useId();
  const { unlock, beep } = useBuzzer();
  useWakeLock(status === "running");

  // Count down against a fixed end time so the timer stays accurate even
  // when the browser throttles the interval.
  useEffect(() => {
    if (status !== "running") return;
    let warned = false;
    const id = setInterval(() => {
      const left = Math.max(0, endAt.current - Date.now());
      setRemaining(left);
      if (left <= 10_000 && left > 0 && !warned && seconds > 10) {
        warned = true;
        beep(1, 660);
      }
      if (left === 0) {
        clearInterval(id);
        checkNextPairing();
        setStatus("done");
        beep(3);
        navigator.vibrate?.([300, 150, 300, 150, 300]);
      }
    }, 100);
    return () => clearInterval(id);
  }, [status, seconds]);

  // Tick off the first unchecked pairing in the list right below the timer.
  function checkNextPairing() {
    const list = root.current?.nextElementSibling;
    const box = list?.querySelector<HTMLInputElement>(
      'input[type="checkbox"]:not(:checked)',
    );
    if (box) box.checked = true;
  }

  function start() {
    unlock();
    const from = status === "paused" ? remaining : seconds * 1000;
    endAt.current = Date.now() + from;
    setRemaining(from);
    setStatus("running");
  }

  function stop() {
    setRemaining(Math.max(0, endAt.current - Date.now()));
    setStatus("paused");
  }

  function reset(next = seconds) {
    setStatus("idle");
    setRemaining(next * 1000);
  }

  const running = status === "running";
  const done = status === "done";
  const urgent = running && remaining <= 10_000;
  const progress = 1 - remaining / (seconds * 1000);

  return (
    <div
      ref={root}
      className={`live-timer my-3 overflow-hidden rounded-xl border-2 bg-surface transition-colors ${
        done
          ? "animate-pulse border-red-600 bg-red-600/10"
          : running
            ? "border-primary"
            : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3 p-3">
        <div
          role="timer"
          aria-live="off"
          className={`min-w-[4.5ch] font-mono text-5xl font-black tabular-nums ${
            done || urgent ? "text-red-600" : "text-fg"
          }`}
        >
          {done ? "TIME" : format(remaining)}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <label className="sr-only" htmlFor={selectId}>
            Round length
          </label>
          {/* The box is drawn by this span so it matches the buttons exactly;
              the native <select> sits invisibly on top to handle the picking. */}
          <span
            className={`relative box-border flex h-12 items-center gap-2 rounded-lg border border-line bg-line pr-2.5 pl-3 text-lg leading-none font-bold text-fg focus-within:outline-2 focus-within:outline-primary ${
              running ? "opacity-50" : ""
            }`}
          >
            {DURATIONS.find((d) => d.seconds === seconds)?.label}
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              className="size-4 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 6l4 4 4-4" />
            </svg>
            <select
              id={selectId}
              value={seconds}
              disabled={running}
              onChange={(e) => {
                const next = Number(e.target.value);
                setSeconds(next);
                reset(next);
              }}
              className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
            >
              {DURATIONS.map((d) => (
                <option key={d.seconds} value={d.seconds}>
                  {d.label}
                </option>
              ))}
            </select>
          </span>

          {running ? (
            <button
              type="button"
              onClick={stop}
              className="box-border h-12 rounded-lg border text-lg leading-none font-bold w-24 border-fg bg-fg text-bg"
            >
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={done ? () => { reset(); } : start}
              className="box-border h-12 rounded-lg border text-lg leading-none font-bold w-24 border-primary bg-primary text-white"
            >
              {done ? "Next" : status === "paused" ? "Resume" : "Start"}
            </button>
          )}

          <button
            type="button"
            onClick={() => reset()}
            disabled={status === "idle"}
            aria-label="Reset timer"
            className="box-border h-12 rounded-lg border text-lg leading-none font-bold grid w-12 place-items-center border-line bg-line text-fg disabled:text-muted"
          >
            ↺
          </button>
        </div>
      </div>

      <div className="h-1.5 bg-line">
        <div
          className={`h-full transition-[width] duration-100 ease-linear ${
            urgent || done ? "bg-red-600" : "bg-primary"
          }`}
          style={{ width: `${Math.min(1, progress) * 100}%` }}
        />
      </div>
    </div>
  );
}
