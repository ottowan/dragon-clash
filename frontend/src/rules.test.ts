import go from "../../backend/internal/game/rules.go?raw";
import { expect, test } from "vitest";
import { EXTRA, HP, POWER, mergesTo, myBattle, ranking, scene } from "./rules";
import type { Battle, Game } from "./types";

const d = (Element: number, Age: number, ID = 0) => ({ ID, Element, Age });

test("the numbers shown are the server's", () => {
  const list = (name: string) => go.match(new RegExp(name + String.raw`:\s*\[3\]int\{([^}]+)\}`))![1].split(",").map(Number);
  expect([list("HP"), list("Power")]).toEqual([HP, POWER]);
  expect(["Blaze", "Damp", "Scratch", "Gust", "Gift", "Drain"].map(list)).toEqual(EXTRA);
});
test("merging runs on while there is a match", () => {
  expect(mergesTo([d(0, 1), d(0, 2)], d(0, 1))).toBe(3);
  expect(mergesTo([d(0, 1)], d(1, 1))).toBe(0);
  expect(mergesTo([d(0, 3)], d(0, 3))).toBe(0);
});
const battle: Battle = {
  Seats: [2, 0], Shadow: false, Teams: [[d(0, 1)], [d(1, 1)]], Winner: 0, Stars: [1, 0], Long: 4300,
  Steps: [
    { At: 1600, Front: [0, 0], From: [5, 5], Hit: [3, 3], Heal: [0, 0], HP: [2, 2], Gift: [0, 0] },
    { At: 2950, Front: [0, 0], From: [2, 2], Hit: [2, 0], Heal: [0, 0], HP: [2, 0], Gift: [0, 0] },
  ],
};
test("your side is always on the left", () => {
  const g = { Battles: [battle] } as unknown as Game;
  const b = myBattle(g, 0)!;
  expect([b.Seats, b.Winner, b.Stars, b.Steps[1].HP]).toEqual([[0, 2], 1, [0, 1], [0, 2]]);
  expect(myBattle({ Battles: [{ ...battle, Shadow: true }] } as unknown as Game, 0)).toBeUndefined();
});
test("health changes when the breath lands", () => {
  const hp = (t: number) => scene(battle, t).sides.map((s) => s.hp);
  expect([hp(0), hp(1700), hp(2400), hp(3000), hp(3700)]).toEqual([[5, 5], [5, 5], [2, 2], [2, 2], [2, 0]]);
  expect(scene(battle, 3100).sides[1].blowing).toBe(false);
  expect([scene(battle, 4200).over, scene(battle, 4301).over]).toEqual([false, true]);
});
test("ties share a place", () => {
  const p = (Stars: number, Felled: number) => ({ Stars, Felled });
  expect(ranking({ Players: [p(3, 1), p(5, 2), p(5, 2), p(3, 4)] } as unknown as Game).map((r) => [r.seat, r.place])).toEqual([[1, 1], [2, 1], [3, 3], [0, 4]]);
});
