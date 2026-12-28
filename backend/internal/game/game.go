package game

import (
	"errors"
	"math/rand/v2"
	"slices"
)

type Player struct {
	Hero, Stars, Felled int
	Team                []Dragon // in fighting order; the fourth waits in reserve
}

type Offer struct {
	Dragon
	By int // the seat that took it, or -1
}

// Pick is the last choice made, for the screen to act out.
type Pick struct {
	Seat, Offer int
	Grew        []Dragon // what it merged into, one entry per step up
}

type Battle struct {
	Seats  [2]int
	Shadow bool // the second team is a copy and wins nothing
	Teams  [2][]Dragon
	Steps  []Step
	Winner int // 0, 1 or -1
	Stars  [2]int
	Long   int64
}

// Game moves through "pick", "plan" and "fight" each round, then "over".
type Game struct {
	Rules   *Rules
	Players []Player
	Round   int
	Phase   string
	Offers  []Offer
	Order   []int // seats in picking order this round
	At      int
	Foe     []int // whom each seat meets this round
	Battles []Battle
	Last    *Pick
	ring    []int
	next    int
	rng     *rand.Rand
}

var ErrMove = errors.New("not allowed now")

func New(heroes []int, r *Rules, rng *rand.Rand) *Game {
	g := &Game{Rules: r, rng: rng, ring: rng.Perm(len(heroes))}
	if len(heroes)%2 == 1 {
		g.ring = append(g.ring, -1)
	}
	for _, h := range heroes {
		g.Players = append(g.Players, Player{Hero: h})
	}
	g.begin()
	return g
}

func (g *Game) id() int { g.next++; return g.next }

// begin deals a new round: who meets whom, who picks first and what is on offer.
func (g *Game) begin() {
	g.Round++
	g.Phase, g.At, g.Last, g.Battles = "pick", 0, nil, nil
	n := len(g.Players)
	// Everyone in the ring but the first moves one place a round, so all rivals come by.
	if g.Round > 1 && len(g.ring) > 2 {
		last := g.ring[len(g.ring)-1]
		copy(g.ring[2:], g.ring[1:len(g.ring)-1])
		g.ring[1] = last
	}
	g.Foe = make([]int, n)
	for i := range len(g.ring) / 2 {
		a, b := g.ring[i], g.ring[len(g.ring)-1-i]
		if a < 0 {
			a, b = b, a
		}
		if b < 0 { // the odd one out meets a copy of somebody's team
			b = (a + 1 + g.Round%(n-1)) % n
			g.Foe[a] = b
			continue
		}
		g.Foe[a], g.Foe[b] = b, a
	}
	g.Order = g.rng.Perm(n)
	slices.SortStableFunc(g.Order, func(a, b int) int { return g.Players[a].Stars - g.Players[b].Stars })
	count := n + 2
	if g.Round == 1 { // two each, there and back
		for i := n - 1; i >= 0; i-- {
			g.Order = append(g.Order, g.Order[i])
		}
		count += n
	}
	g.Offers = nil
	bag := g.rng.Perm(6) // no element is on offer twice before all six have been
	for i := range count {
		if i%6 == 0 && i > 0 {
			bag = g.rng.Perm(6)
		}
		age := Baby
		if g.rng.IntN(100) < g.Rules.Teens[g.Round-1] {
			age = Teen
		}
		g.Offers = append(g.Offers, Offer{Dragon{g.id(), bag[i%6], age}, -1})
	}
}

// Turn is the seat that picks now, or -1.
func (g *Game) Turn() int {
	if g.Phase != "pick" {
		return -1
	}
	return g.Order[g.At]
}

// Merge joins equal pairs until none are left. The grown dragon keeps the place of the first.
func Merge(team []Dragon) (out, grew []Dragon) {
	out = slices.Clone(team)
again:
	for i, a := range out {
		for j := i + 1; j < len(out); j++ {
			if b := out[j]; a.Element == b.Element && a.Age == b.Age && a.Age < Adult {
				out[i].Age++
				out[i].ID = b.ID
				grew = append(grew, out[i])
				out = slices.Delete(out, j, j+1)
				goto again
			}
		}
	}
	return out, grew
}

func (g *Game) Pick(seat, offer int) error {
	if g.Turn() != seat || offer < 0 || offer >= len(g.Offers) || g.Offers[offer].By >= 0 {
		return ErrMove
	}
	o, p := &g.Offers[offer], &g.Players[seat]
	o.By = seat
	var grew []Dragon
	p.Team, grew = Merge(append(p.Team, o.Dragon))
	g.Last = &Pick{seat, offer, grew}
	if g.At++; g.At == len(g.Order) {
		g.Phase = "plan"
	}
	return nil
}

// Arrange puts the seat's dragons in the given order of ids. Past the fourth they will leave.
func (g *Game) Arrange(seat int, ids []int) error {
	p := &g.Players[seat]
	if g.Phase != "plan" || len(ids) != len(p.Team) {
		return ErrMove
	}
	team := []Dragon{}
	for _, id := range ids {
		i := slices.IndexFunc(p.Team, func(d Dragon) bool { return d.ID == id })
		if i < 0 || slices.ContainsFunc(team, func(d Dragon) bool { return d.ID == id }) {
			return ErrMove
		}
		team = append(team, p.Team[i])
	}
	p.Team = team
	return nil
}

func field(t []Dragon) []Dragon { return slices.Clone(t[:min(Field, len(t))]) }

// Clash lets every pair fight and hands out the stars.
func (g *Game) Clash() {
	for i := range g.Players {
		p := &g.Players[i]
		p.Team = p.Team[:min(Keep, len(p.Team))]
	}
	g.Phase, g.Last = "fight", nil
	for a, b := range g.Foe {
		shadow := g.Foe[b] != a
		if !shadow && a > b {
			continue
		}
		x := Battle{Seats: [2]int{a, b}, Shadow: shadow, Teams: [2][]Dragon{field(g.Players[a].Team), field(g.Players[b].Team)}}
		x.Steps, x.Winner, x.Long = g.Rules.Fight(x.Teams)
		if x.Winner < 0 {
			x.Stars = [2]int{1, 1}
		} else {
			x.Stars[x.Winner] = Prize(g.Round)
		}
		if shadow {
			x.Stars[1] = 0
		}
		for _, s := range x.Steps {
			for side := range 2 {
				if s.HP[1-side] == 0 && (side == 0 || !shadow) {
					g.Players[x.Seats[side]].Felled++
				}
			}
		}
		for side, seat := range x.Seats {
			g.Players[seat].Stars += x.Stars[side]
		}
		g.Battles = append(g.Battles, x)
	}
}

// Next goes on after the fights.
func (g *Game) Next() {
	if g.Round == Rounds {
		g.Phase = "over"
		return
	}
	g.begin()
}

// Ahead compares two players: stars first, then rivals felled.
func (g *Game) Ahead(a, b int) int {
	x, y := g.Players[a], g.Players[b]
	if x.Stars != y.Stars {
		return x.Stars - y.Stars
	}
	return x.Felled - y.Felled
}

func (g *Game) Winners() []int {
	w := []int{0}
	for i := 1; i < len(g.Players); i++ {
		if c := g.Ahead(i, w[0]); c > 0 {
			w = []int{i}
		} else if c == 0 {
			w = append(w, i)
		}
	}
	return w
}
