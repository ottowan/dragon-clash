import type { Battle, Dragon, Game } from "./types";

// Keep these the same as Default() in backend/internal/game/rules.go; rules.test.ts compares them.
export const HP = [5, 10, 18],
  POWER = [2, 4, 7];
export const EXTRA = [
  [2, 3, 5], // Blaze
  [1, 1, 2], // Damp
  [1, 2, 3], // Scratch
  [1, 2, 3], // Gust
  [3, 5, 9], // Gift
  [1, 2, 3], // Drain
];
export const ages = ["", "เด็ก", "วัยรุ่น", "เต็มวัย"];
export const slots = ["หน้า", "กลาง", "หลัง", "สำรอง", "ปล่อย"];
/** Whom each element blows half as hard again at. */
export const prey = [3, 0, 1, 2, 5, 4];

export function power({ Element, Age }: Pick<Dragon, "Element" | "Age">) {
  const n = EXTRA[Element][Age - 1];
  return [
    `พ่นครั้งแรกแรงขึ้น ${n}`,
    `คู่ต่อสู้ตัวแรกพ่นใส่เบาลง ${n}`,
    `โดนพ่นครั้งแรก เสียเลือดไม่เกิน ${n}`,
    `ครั้งแรกได้พ่นก่อน และแรงขึ้น ${n}`,
    `ตอนล้ม ให้เลือดตัวถัดไป ${n}`,
    `ทุกครั้งที่พ่น ได้เลือดคืน ${n}`,
  ][Element];
}

/** What picking this dragon turns it into, following every merge; 0 when nothing merges. */
export function mergesTo(team: Dragon[], d: Dragon) {
  let age = d.Age;
  while (age < 3 && team.some((x) => x.Element === d.Element && x.Age === age)) age++;
  return age > d.Age ? age : 0;
}

/** The fight a seat is in, turned so that this seat is always on the left. */
export function myBattle(g: Game, me: number): Battle | undefined {
  const b = g.Battles.find((x) => x.Seats[0] === me || (x.Seats[1] === me && !x.Shadow));
  if (!b || b.Seats[0] === me) return b;
  const turn = <T,>(p: [T, T]): [T, T] => [p[1], p[0]];
  return {
    ...b,
    Seats: turn(b.Seats),
    Teams: turn(b.Teams),
    Stars: turn(b.Stars),
    Winner: b.Winner < 0 ? -1 : 1 - b.Winner,
    Steps: b.Steps.map((s) => ({ ...s, Front: turn(s.Front), From: turn(s.From), Hit: turn(s.Hit), Heal: turn(s.Heal), HP: turn(s.HP), Gift: turn(s.Gift) })),
  };
}

export const LAND = 620, // into an exchange, when the breath arrives
  EXCHANGE = 1350;

/** What a fight looks like at a moment, in milliseconds from its start. */
export function scene(b: Battle, at: number) {
  const n = b.Steps.length;
  let i = 0;
  while (i + 1 < n && at >= b.Steps[i].At + EXCHANGE) i++;
  const s = b.Steps[i],
    into = at - s.At,
    landed = into >= LAND;
  const over = i === n - 1 && into >= EXCHANGE;
  const sides = ([0, 1] as const).map((k) => ({
    front: s.Front[k],
    hp: landed ? s.HP[k] : s.From[k],
    blowing: into >= 0 && into < EXCHANGE && s.Hit[k] > 0,
    lost: landed && !over ? s.Hit[1 - k] : 0,
    healed: landed && !over ? s.Heal[k] : 0,
    fallen: landed && s.HP[k] === 0,
    gift: s.Gift[k],
  }));
  return { step: i, sides, landed, over };
}

/** Seats from first to last, with shared places. */
export function ranking(g: Game) {
  const ahead = (a: number, b: number) => g.Players[a].Stars - g.Players[b].Stars || g.Players[a].Felled - g.Players[b].Felled;
  return g.Players.map((_, seat) => ({ seat, place: 1 + g.Players.filter((_, j) => ahead(j, seat) > 0).length })).sort((a, b) => a.place - b.place || a.seat - b.seat);
}

export const prize = (round: number, rounds: number) => (round >= rounds ? 3 : round >= 4 ? 2 : 1);

export const emotes: Record<string, [string, string]> = {
  laugh: ["😂", "หัวเราะ"],
  shock: ["😱", "ตกใจ"],
  evil: ["😈", "ยิ้มร้าย"],
  clap: ["👏", "ปรบมือ"],
  cry: ["😭", "ร้องไห้"],
};
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
