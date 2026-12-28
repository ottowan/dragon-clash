import { useEffect, useRef, useState } from "react";
import { Dragon, Thumb, preload, type Move } from "./Dragon";
import { Bubble } from "./Emotes";
import { face, heroes, icon } from "./heroes";
import { Modal } from "./Modal";
import { HP, LAND, POWER, ages, mergesTo, myBattle, power, prey, prize, ranking, scene, slots } from "./rules";
import { play } from "./sound";
import type { Battle, Dragon as Pet, Emote, Game, Room, Send } from "./types";

type Name = (i: number) => string;

function useClock(offset: number, every: number) {
  const [now, tick] = useState(() => Date.now() + offset);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now() + offset), every);
    return () => clearInterval(id);
  }, [offset, every]);
  return now;
}

const called = (d: Pick<Pet, "Element" | "Age">) => `มังกร${heroes[d.Element].element} ${ages[d.Age]}`;
const Kind = ({ of }: { of: number }) => <img className="kind" src={icon(of)} alt={heroes[of].element} />;
const Stats = ({ d }: { d: Pet }) => (
  <span className="stats">
    ❤️{HP[d.Age - 1]} 💥{POWER[d.Age - 1]}
  </span>
);

export default function Play({ room, g, offset, send, emotes, leave }: { room: Room; g: Game; offset: number; send: Send; emotes: Emote[]; leave: () => void }) {
  const me = room.Me,
    foe = g.Foe[me],
    now = useClock(offset, g.Phase === "fight" ? 80 : 250);
  const name: Name = (i) => (i === me ? "คุณ" : room.Seats[i].Name);
  const [chosen, choose] = useState(-1),
    [held, hold] = useState(-1),
    [hidden, hide] = useState(false),
    [phase, setPhase] = useState(g.PhaseID);
  if (phase !== g.PhaseID) {
    setPhase(g.PhaseID);
    hold(-1);
    hide(false);
    if (g.Phase !== "pick" || g.Offers[chosen]?.By !== -1) choose(-1);
  }
  const act = (type: string, extra = {}) => send(type, { PhaseID: g.PhaseID, ...extra });
  const settled = g.Done[me];
  const fight = g.Phase === "fight" ? myBattle(g, me) : undefined;
  const at = now - g.Start;
  const watching = !!fight && at < fight.Long;
  const mine = g.Turn === me && now >= g.Ready;
  const left = Math.max(0, Math.ceil((g.Deadline - Math.max(now, g.Ready)) / 1000));

  useEffect(preload, []);
  useEffect(() => {
    if (mine) play("turn");
  }, [mine]);
  const last = g.Last;
  useEffect(() => {
    if (last) play(last.Grew?.length ? "grow" : "pick");
  }, [last?.Seat, last?.Offer]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (g.Phase === "over") play(g.Winners.includes(me) ? "win" : "lose");
  }, [g.Phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stars from a fight still being shown are kept back so the end is not given away.
  const stars = (i: number) => {
    const b = watching ? g.Battles.find((x) => x.Seats[0] === i || (x.Seats[1] === i && !x.Shadow)) : undefined;
    return g.Players[i].Stars - (b ? b.Stars[b.Seats[0] === i ? 0 : 1] : 0);
  };
  const shadowed = g.Foe[foe] !== me;
  const versus = `${name(foe)}${shadowed ? " (เงา)" : ""}`;
  const head =
    g.Phase === "over"
      ? "จบเกมแล้ว!"
      : g.Phase === "pick"
        ? now < g.Ready && last
          ? `${name(last.Seat)} เลือก${called(g.Offers[last.Offer])}${last.Grew?.length ? ` รวมร่างเป็น${ages[last.Grew.at(-1)!.Age]}!` : ""}`
          : mine
            ? "ตาคุณ! เลือกมังกร 1 ตัว"
            : g.At === 0 && now < g.Ready
              ? `รอบ ${g.Round} คุณเจอกับ ${versus}`
              : `ตาของ ${name(g.Turn)}`
        : g.Phase === "plan"
          ? settled
            ? "พร้อมแล้ว รอเพื่อนจัดทีม"
            : `จัดแถวสู้กับ ${versus}`
          : `คุณ ปะทะ ${versus}`;

  const team = g.Players[me].Team;
  function tapSlot(i: number) {
    if (g.Phase !== "plan" || settled) return;
    if (held < 0 || held >= team.length) return hold(i);
    if (held !== i) {
      const ids = team.map((d) => d.ID);
      [ids[held], ids[i]] = [ids[i], ids[held]];
      act("arrange", { Team: ids });
    }
    hold(-1);
  }
  const reading = g.Phase === "pick" && chosen >= 0 ? g.Offers[chosen] : g.Phase === "plan" && held >= 0 ? team[held] : undefined;

  return (
    <div className={`play seats${g.Players.length}`} data-phase={g.Phase}>
      <ol className="rounds" aria-label={`รอบ ${g.Round} จาก ${g.Rounds}`}>
        {Array.from({ length: g.Rounds }, (_, i) => (
          <li key={i} className={i + 1 === g.Round ? "now" : i + 1 < g.Round ? "past" : ""}>
            {"★".repeat(prize(i + 1, g.Rounds))}
          </li>
        ))}
      </ol>
      <ul className="table">
        {g.Players.map((p, i) => (
          <li key={i} className={`${heroes[p.Hero].key}${g.Turn === i ? " turn" : ""}${i === me ? " me" : i === foe ? " foe" : ""}${!room.Seats[i].Connected ? " gone" : ""}`} data-seat={i}>
            <header>
              <img src={face(p.Hero)} alt="" />
              <b>{name(i)}</b>
              <span className="stars">⭐{stars(i)}</span>
            </header>
            <span className="squad">
              {p.Team.map((d) => (
                <span key={d.ID} role="img" aria-label={called(d)} className={`mini age${d.Age}`}>
                  <Thumb element={d.Element} age={d.Age} />
                </span>
              ))}
            </span>
            {i === foe && g.Phase !== "over" && <em>คู่ต่อสู้</em>}
            {g.Phase === "plan" && g.Done[i] && <em className="done">พร้อม</em>}
            <Bubble emote={emotes.find((e) => e.Seat === i)} />
          </li>
        ))}
      </ul>
      <div className={"banner" + (mine || (g.Phase === "plan" && !settled) ? " mine" : "")} role="status">
        <span>{head}</span>
        {(g.Phase === "pick" || g.Phase === "plan") && now >= g.Ready && <time className={left <= 5 ? "hurry" : ""}>{left}</time>}
      </div>

      {g.Phase === "pick" && (
        <div className="market" style={{ "--n": g.Offers.length } as React.CSSProperties}>
          {g.Offers.map((o, i) => {
            const up = o.By < 0 ? mergesTo(team, o) : 0;
            const wanted = o.By < 0 && mergesTo(g.Players[foe].Team, o) > 0;
            return (
              <button
                key={o.ID}
                className={`offer ${heroes[o.Element].key}${o.By >= 0 ? " taken" : ""}`}
                disabled={o.By >= 0}
                aria-pressed={chosen === i}
                aria-label={called(o) + (up ? ` รวมร่างเป็น${ages[up]}ได้` : "") + (o.By >= 0 ? ` ${name(o.By)}เลือกไปแล้ว` : "")}
                onClick={() => choose(i)}
              >
                <Kind of={o.Element} />
                <span className="dragon">{o.By < 0 ? <Dragon element={o.Element} age={o.Age} late={i * 0.23} /> : <Thumb element={o.Element} age={o.Age} />}</span>
                <Stats d={o} />
                {up > 0 && <mark>รวมร่าง!</mark>}
                {!up && wanted && <mark className="rival">เขารอตัวนี้</mark>}
                {o.By >= 0 && <img className="taker" src={face(g.Players[o.By].Hero)} alt="" />}
              </button>
            );
          })}
        </div>
      )}
      {g.Phase === "plan" && (
        <section className="scout">
          <h3>ทีมของ {versus}</h3>
          <div>
            {g.Players[foe].Team.map((d) => (
              <span key={d.ID} className={"card2 " + heroes[d.Element].key}>
                <Kind of={d.Element} />
                <span className="dragon flip">
                  <Dragon element={d.Element} age={d.Age} />
                </span>
                <Stats d={d} />
              </span>
            ))}
          </div>
          <p>เห็นตัว แต่ไม่เห็นลำดับ ลองเดาว่าใครจะขึ้นหน้า</p>
        </section>
      )}
      {fight && <Arena b={fight} at={at} name={name} g={g} />}

      {g.Phase !== "over" && (
        <p className="read" aria-live="polite">
          {reading ? (
            <>
              <b>{called(reading)}</b> {power(reading)} · ชนะทาง <Kind of={prey[reading.Element]} />
            </>
          ) : g.Phase === "pick" ? (
            "แตะมังกรเพื่ออ่านพลัง"
          ) : g.Phase === "plan" ? (
            "แตะ 2 ตัวเพื่อสลับที่"
          ) : (
            ""
          )}
        </p>
      )}
      {g.Phase !== "fight" && g.Phase !== "over" && (
        <div className="line" role="group" aria-label="ทีมของคุณ">
          {Array.from({ length: Math.max(4, team.length) }, (_, i) => {
            const d = team[i];
            const grown = last?.Seat === me && now < g.Ready ? last.Grew?.at(-1) : undefined;
            const born = d && grown?.ID === d.ID ? grown : undefined;
            return (
              <button
                key={d?.ID ?? "empty" + i}
                className={`slot ${d ? heroes[d.Element].key : "empty"}${i === 3 ? " bench" : i > 3 ? " out" : ""}`}
                disabled={!d || g.Phase !== "plan" || settled}
                aria-pressed={held === i && !!d}
                aria-label={`${slots[i]}: ${d ? called(d) : "ว่าง"}`}
                onClick={() => tapSlot(i)}
              >
                <small>{slots[i]}</small>
                {d && (
                  <>
                    <span className="dragon">
                      <Dragon element={d.Element} age={born ? born.Age - 1 : d.Age} move={(born ? "evolve" : "idle") as Move} late={i * 0.3} />
                    </span>
                    <Kind of={d.Element} />
                    <Stats d={d} />
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}
      <div className="deed">
        {g.Phase === "pick" && (
          <button className="go" disabled={!mine || chosen < 0} onClick={() => act("pick", { Index: chosen })}>
            {mine ? (chosen < 0 ? "แตะเลือกมังกรก่อน" : "เอาตัวนี้") : "รอเพื่อนเลือก"}
          </button>
        )}
        {g.Phase === "plan" && (
          <button className="go" disabled={settled} onClick={() => act("done")}>
            {settled ? "รอเพื่อน" : team.length > 4 ? "พร้อมสู้ (ปล่อยตัวท้าย)" : "พร้อมสู้"}
          </button>
        )}
        {g.Phase === "fight" && (
          <button className={watching ? "" : "go"} disabled={settled} onClick={() => act("done")}>
            {settled ? "รอเพื่อนดูจบ" : watching ? "ข้าม" : g.Round === g.Rounds ? "ดูผลทั้งเกม" : "รอบต่อไป"}
          </button>
        )}
        {g.Phase === "over" && hidden && (
          <button className="go" onClick={() => hide(false)}>
            ดูผลอีกครั้ง
          </button>
        )}
      </div>
      {g.Phase === "over" && !hidden && (
        <Modal title={g.Winners.includes(me) ? (g.Winners.length > 1 ? "คุณชนะร่วม!" : "คุณชนะ!") : `${g.Winners.map(name).join(" และ ")} ชนะ!`} close={() => hide(true)}>
          <ol className="ranks">
            {ranking(g).map(({ seat, place }) => {
              const p = g.Players[seat],
                best = [...p.Team].sort((a, b) => b.Age - a.Age)[0];
              return (
                <li key={seat} className={seat === me ? "me" : ""}>
                  <b>{place}</b>
                  <span className="dragon">
                    <Dragon element={best.Element} age={best.Age} move={place === 1 ? "win" : "idle"} />
                  </span>
                  <span>
                    <strong>{name(seat)}</strong>
                    <small>
                      ⭐{p.Stars} · ล้มมังกร {p.Felled} ตัว
                    </small>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="row">
            <button onClick={leave}>ออกจากห้อง</button>
            {room.Host === me ? (
              <button className="go" onClick={() => send("rematch")}>
                เล่นอีกตา
              </button>
            ) : (
              <span>รอหัวหน้าห้องเริ่มใหม่</span>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function Arena({ b, at, name, g }: { b: Battle; at: number; name: Name; g: Game }) {
  const s = scene(b, at);
  const cue = useRef(-1);
  const beat = at < b.Steps[0].At ? -1 : s.over ? 9999 : s.step * 2 + (s.landed ? 1 : 0);
  useEffect(() => {
    if (cue.current === beat) return;
    cue.current = beat;
    if (beat < 0) return;
    if (beat === 9999) play(b.Winner === 0 ? "win" : b.Winner === 1 ? "lose" : "turn");
    else if (beat % 2 === 0) play("blow");
    else if (s.sides.some((x) => x.fallen)) play("fall");
  });
  return (
    <div className="arena" data-over={s.over}>
      {s.sides.map((x, k) => {
        const line = b.Teams[k],
          d = line[x.front],
          full = HP[d.Age - 1];
        const won = s.over && b.Winner === k;
        const move: Move = won ? "win" : x.fallen ? "bomb" : x.blowing ? "breath" : "idle";
        const shown = Math.max(full, b.Steps[s.step].From[k]);
        return (
          <section key={k} className={`side ${k ? "theirs" : "ours"}`} aria-label={name(b.Seats[k])}>
            <header>
              <img src={face(g.Players[b.Seats[k]].Hero)} alt="" />
              <b>{name(b.Seats[k])}</b>
            </header>
            <div className="queue">
              {line.map((q, i) =>
                i > x.front ? (
                  <span key={q.ID} className={`mini age${q.Age}`}>
                    <Thumb element={q.Element} age={q.Age} />
                  </span>
                ) : null,
              )}
            </div>
            <div className={"fighter" + (x.fallen ? " fallen" : "")} key={d.ID}>
              <span className={`dragon age${d.Age}`}>
                <Dragon element={d.Element} age={d.Age} move={move} cue={move === "breath" ? s.step : 0} />
              </span>
              {x.lost > 0 && (
                <span className="pop bad" key={"l" + s.step}>
                  -{x.lost}
                </span>
              )}
              {x.healed > 0 && !x.fallen && (
                <span className="pop good" key={"h" + s.step}>
                  +{x.healed}
                </span>
              )}
              {x.fallen && x.gift > 0 && (
                <span className="pop good" key="g">
                  ให้เลือด +{x.gift}
                </span>
              )}
            </div>
            <div className="life" role="img" aria-label={`${called(d)} เลือด ${x.hp} จาก ${shown}`}>
              <Kind of={d.Element} />
              <span>
                <i style={{ width: (100 * x.hp) / shown + "%", transitionDuration: s.landed ? "300ms" : "0ms" }} />
                <b>{x.hp}</b>
              </span>
            </div>
          </section>
        );
      })}
      {at < b.Steps[0].At && <strong className="versus">ปะทะ!</strong>}
      {s.over && (
        <strong className={"verdict " + (b.Winner === 0 ? "good" : b.Winner === 1 ? "bad" : "")} role="status">
          {b.Winner === 0 ? "ชนะ!" : b.Winner === 1 ? "แพ้" : "เสมอ"}
          <small>{b.Stars[0] ? `ได้ ⭐${b.Stars[0]}` : "รอบหน้าเอาใหม่"}</small>
        </strong>
      )}
    </div>
  );
}
