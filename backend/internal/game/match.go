package game

import (
	secure "crypto/rand"
	"encoding/binary"
	"math/rand/v2"
	"slices"
)

// Paces are the seconds a choice may take. The middle one is the default.
var Paces = []int{15, 30, 60}

// Match is a game on the clock.
type Match struct {
	*Game
	Pace     int
	PhaseID  int64 // goes up with every pick and phase, so late clicks can be told apart
	Deadline int64
	Ready    int64 // when the last pick has been acted out on screen
	Start    int64 // when this phase began; fights are timed from here
	Done     []bool
	rng      *rand.Rand
	bot      Bot
}

const linger = 12000 // how long the result of a fight may stay up

func Random() *rand.Rand {
	var b [16]byte
	if _, err := secure.Read(b[:]); err != nil {
		panic(err)
	}
	return rand.New(rand.NewPCG(binary.LittleEndian.Uint64(b[:8]), binary.LittleEndian.Uint64(b[8:])))
}

func NewMatch(heroes []int, pace int, now, id int64) *Match {
	r := Random()
	m := &Match{Game: New(heroes, Default(), r), Pace: pace, PhaseID: id, rng: r, bot: Bot{Slip: 0.25}}
	m.enter(now, 1800)
	return m
}

// enter starts the clock for a new pick or phase, after the screen has had its time to catch up.
func (m *Match) enter(now, pause int64) {
	m.PhaseID++
	m.Start = now
	m.Ready = now + pause
	m.Deadline = m.Ready + int64(m.Pace)*1000
	m.Done = make([]bool, len(m.Players))
	if m.Phase == "fight" {
		long := int64(0)
		for _, b := range m.Battles {
			long = max(long, b.Long)
		}
		m.Deadline = now + long + linger
	}
}

func (m *Match) Choose(seat, offer int, now int64) error {
	if err := m.Pick(seat, offer); err != nil {
		return err
	}
	m.enter(now, 700+1300*int64(len(m.Last.Grew)))
	return nil
}

// Settle marks a seat as done with planning or watching, and moves on once everyone is.
func (m *Match) Settle(seat int, now int64) error {
	if m.Phase != "plan" && m.Phase != "fight" || m.Done[seat] {
		return ErrMove
	}
	m.Done[seat] = true
	if !slices.Contains(m.Done, false) {
		m.forward(now)
	}
	return nil
}

func (m *Match) forward(now int64) {
	if m.Phase == "plan" {
		m.Clash()
		m.enter(now, 0)
		return
	}
	m.Next()
	m.enter(now, 1500)
}

// Waiting tells whether the game wants something from this seat.
func (m *Match) Waiting(seat int) bool {
	return m.Turn() == seat || (m.Phase == "plan" || m.Phase == "fight") && !m.Done[seat]
}

// Think lets the bot act for a seat the game waits for.
func (m *Match) Think(seat int, now int64) {
	var err error
	switch m.Phase {
	case "pick":
		err = m.Choose(seat, m.bot.Pick(m.Game, m.rng), now)
	case "plan":
		if err = m.Arrange(seat, m.bot.Plan(m.Game, seat, m.rng)); err == nil {
			err = m.Settle(seat, now)
		}
	default:
		err = m.Settle(seat, now)
	}
	if err != nil {
		panic(err)
	}
}

// Expire acts when time is up: the bot picks, and line-ups stay as they are.
func (m *Match) Expire(now int64) bool {
	if m.Phase == "over" || now < m.Deadline {
		return false
	}
	if m.Phase == "pick" {
		m.Think(m.Turn(), now)
	} else {
		m.forward(now)
	}
	return true
}

type View struct {
	Players                         []Player
	Round, Rounds, Prize            int
	Phase                           string
	Offers                          []Offer
	Order                           []int
	At, Turn                        int
	Foe                             []int
	Battles                         []Battle
	Last                            *Pick
	Done                            []bool
	Winners                         []int
	PhaseID, Deadline, Ready, Start int64
	Pace                            int
}

// View is everything seat i may know. Rivals' dragons are public but not the order they stand in.
func (m *Match) View(i int) View {
	v := View{Round: m.Round, Rounds: Rounds, Prize: Prize(m.Round), Phase: m.Phase, Offers: slices.Clone(m.Offers),
		Order: slices.Clone(m.Order), At: m.At, Turn: m.Turn(), Foe: slices.Clone(m.Foe), Battles: append([]Battle{}, m.Battles...),
		Last: m.Last, Done: slices.Clone(m.Done), Winners: []int{}, PhaseID: m.PhaseID, Deadline: m.Deadline, Ready: m.Ready, Start: m.Start, Pace: m.Pace}
	for j, p := range m.Players {
		p.Team = append([]Dragon{}, p.Team...)
		if j != i {
			slices.SortFunc(p.Team, func(a, b Dragon) int {
				if a.Age != b.Age {
					return b.Age - a.Age
				}
				return a.Element - b.Element
			})
		}
		v.Players = append(v.Players, p)
	}
	if m.Phase == "over" {
		v.Winners = m.Winners()
	}
	return v
}
