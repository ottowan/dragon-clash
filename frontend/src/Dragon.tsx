import { memo, type CSSProperties } from "react";
import { heroes } from "./heroes";

export type Move = "idle" | "eat" | "happy" | "bomb" | "frozen" | "win" | "breath" | "evolve";
const ROWS = ["idle", "eat", "happy", "bomb", "frozen", "win", "breath"];
const AGE = ["", "baby", "teen", "adult"];
const LOOPS = new Set<Move>(["idle", "happy", "win"]);
const TIME: Record<Move, number> = { idle: 1.7, happy: 0.95, win: 1.3, eat: 1.4, bomb: 1.4, frozen: 1.1, evolve: 1.7, breath: 1.3 };

// Browsers keep the sheets for a week; raise this when any of them is redrawn.
const VERSION = "?1";
const strip = (sheet: string, row: number, rows: number, frames: number, seconds: number, loop: boolean, delay = 0): CSSProperties => ({
  backgroundImage: `url(/sprites/${sheet}.webp${VERSION})`,
  backgroundSize: `${frames * 100}% ${rows * 100}%`,
  backgroundPositionY: `${(row / (rows - 1)) * 100}%`,
  animation: `strip ${seconds}s steps(${frames}, jump-none) ${delay}s ${loop ? "infinite" : "1 both"}`,
});

/** A moving dragon. For "evolve", age is the one it is growing out of. */
export const Dragon = memo(function Dragon({ element, age, move = "idle", cue = 0, late = 0 }: { element: number; age: number; move?: Move; cue?: number; late?: number }) {
  const key = heroes[element].key;
  const style = move === "evolve" ? strip(`${key}-evolve`, age, 3, 16, TIME.evolve, false) : strip(`${key}-${AGE[age]}`, ROWS.indexOf(move), 7, 12, TIME[move], LOOPS.has(move), LOOPS.has(move) ? -late : 0);
  return (
    <span className="sprite pet" key={move + cue} style={style} data-move={move} data-stage={age}>
      {move === "breath" && <span className={"flame " + key} style={strip(`${key}-breath`, 0, 2, 12, TIME.breath, false)} />}
    </span>
  );
});

/** A small still picture, cheap enough to show dozens of. */
export function Thumb({ element, age }: { element: number; age: number }) {
  return <i className="thumb" style={{ backgroundImage: `url(/sprites/thumbs.webp${VERSION})`, backgroundPosition: `${(age - 1) * 50}% ${element * 20}%` }} />;
}

let loaded = false;
/** Fetch the sheets early, a couple at a time, so no dragon blinks when it first moves. */
export function preload() {
  if (loaded) return;
  loaded = true;
  const all = (kind: string) => heroes.map((h) => `${h.key}-${kind}`);
  const names = [...all("baby"), ...all("breath"), ...all("teen"), ...all("evolve"), ...all("adult")];
  const next = () => {
    const n = names.shift();
    if (!n) return;
    const i = new Image();
    i.onload = i.onerror = next;
    i.src = `/sprites/${n}.webp${VERSION}`;
  };
  next();
  next();
}
