package game

import (
	"math/rand/v2"
	"slices"
)

// Bot plays a seat. Slip is how much its judgement wobbles; it never sees a rival's line-up early.
type Bot struct{ Slip float64 }

var worth = [4]float64{0, 1, 2.3, 5}

// strength is a rough value of a roster: the three best, the reserve, and any kinds worth pairing up.
func strength(team []Dragon) float64 {
	t := slices.Clone(team)
	slices.SortFunc(t, func(a, b Dragon) int { return b.Age - a.Age })
	v := 0.0
	for i, d := range t {
		switch {
		case i < Field:
			v += worth[d.Age]
		case i < Keep:
			v += worth[d.Age] * 0.45
		}
	}
	return v
}

func (b Bot) Pick(g *Game, rng *rand.Rand) int {
	seat := g.Turn()
	mine, foe := g.Players[seat].Team, g.Players[g.Foe[seat]].Team
	gain := func(t []Dragon, d Dragon) float64 {
		next, _ := Merge(append(slices.Clone(t), d))
		return strength(next) - strength(t)
	}
	later := slices.Contains(g.Order[g.At+1:], g.Foe[seat])
	best, top := -1, 0.0
	for i, o := range g.Offers {
		if o.By >= 0 {
			continue
		}
		v := gain(mine, o.Dragon)
		if later {
			v += 0.35 * gain(foe, o.Dragon)
		}
		for _, f := range foe {
			if Beats(o.Element, f.Element) {
				v += 0.12
			}
			if Beats(f.Element, o.Element) {
				v -= 0.12
			}
		}
		if v += rng.NormFloat64() * b.Slip; best < 0 || v > top {
			best, top = i, v
		}
	}
	return best
}

func permute(t []Dragon, visit func([]Dragon)) {
	var walk func(int)
	walk = func(k int) {
		if k == len(t) || k == Field {
			visit(t)
			return
		}
		for i := k; i < len(t); i++ {
			t[k], t[i] = t[i], t[k]
			walk(k + 1)
			t[k], t[i] = t[i], t[k]
		}
	}
	walk(0)
}

// Plan returns the ids in the order that does best against the line-ups the rival might choose.
func (b Bot) Plan(g *Game, seat int, rng *rand.Rand) []int {
	foe := slices.Clone(g.Players[g.Foe[seat]].Team)
	slices.SortFunc(foe, func(a, b Dragon) int { return b.Age - a.Age })
	foe = field(foe)
	var guesses [][]Dragon
	permute(foe, func(t []Dragon) { guesses = append(guesses, slices.Clone(t)) })
	var best []Dragon
	top := 0.0
	permute(slices.Clone(g.Players[seat].Team), func(t []Dragon) {
		v := rng.NormFloat64() * b.Slip
		for _, f := range guesses {
			_, w, _ := g.Rules.Fight([2][]Dragon{field(t), f})
			switch w {
			case 0:
				v += 1 / float64(len(guesses))
			case -1:
				v += 0.4 / float64(len(guesses))
			}
		}
		v += 0.02 * strength(t[:min(Keep, len(t))])
		if best == nil || v > top {
			best, top = slices.Clone(t), v
		}
	})
	if len(best) > Keep { // the strongest of the rest stays in reserve
		slices.SortFunc(best[Field:], func(a, b Dragon) int { return b.Age - a.Age })
	}
	ids := make([]int, len(best))
	for i, d := range best {
		ids[i] = d.ID
	}
	return ids
}
