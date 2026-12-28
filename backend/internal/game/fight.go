package game

type Dragon struct{ ID, Element, Age int }

// Step is one exchange between the two front dragons. Index 0 is the first team.
type Step struct {
	At    int64  // milliseconds after the fight starts
	Front [2]int // places in line of the two that meet
	From  [2]int // their health before
	Hit   [2]int // damage each one deals; 0 if it fell before it could blow
	Heal  [2]int
	HP    [2]int // their health after
	Gift  [2]int // health a falling light dragon leaves to the next in line
}

const (
	opening  = 1600 // the teams walk in
	exchange = 1350
	fall     = 700 // the next dragon steps up
)

// Fight plays out a battle. The winner is 0, 1, or -1 for a draw; the last value is its length on screen.
func (r *Rules) Fight(teams [2][]Dragon) (steps []Step, winner int, long int64) {
	long = opening
	at := [2]int{}
	hp := [2]int{}
	blown, hurt := [2]bool{}, [2]bool{}
	met := [2]int{} // how many rivals the front dragon has met
	step := func(s, gift int) {
		blown[s], hurt[s], met[s] = false, false, 1
		if at[s] < len(teams[s]) {
			hp[s] = r.HP[teams[s][at[s]].Age-1] + gift
		}
	}
	step(0, 0)
	step(1, 0)
	for at[0] < len(teams[0]) && at[1] < len(teams[1]) {
		d := [2]Dragon{teams[0][at[0]], teams[1][at[1]]}
		x := Step{At: long, Front: at, From: hp}
		quick := [2]bool{}
		for s := range 2 {
			quick[s] = d[s].Element == Wind && !blown[s]
		}
		blow := func(s int) {
			me, you := d[s], d[1-s]
			n := r.Power[me.Age-1]
			if me.Element == Fire && !blown[s] {
				n += r.Blaze[me.Age-1]
			}
			if quick[s] {
				n += r.Gust[me.Age-1]
			}
			if Beats(me.Element, you.Element) {
				n = (n*3 + 1) / 2
			}
			if you.Element == Water && met[1-s] == 1 {
				n -= r.Damp[you.Age-1]
			}
			if you.Element == Earth && !hurt[1-s] {
				n = 1 // the first blow barely scratches it
			}
			x.Hit[s] = max(1, n)
		}
		land := func(s int) {
			hp[1-s] -= x.Hit[s]
			if d[s].Element == Dark {
				x.Heal[s] = r.Drain[d[s].Age-1]
			}
		}
		blow(0)
		blow(1)
		if quick[0] != quick[1] {
			s := 0
			if quick[1] {
				s = 1
			}
			land(s)
			if hp[1-s] > 0 {
				land(1 - s)
			} else {
				x.Hit[1-s] = 0
			}
		} else {
			land(0)
			land(1)
		}
		long += exchange
		fell := false
		for s := range 2 {
			if hp[s] > 0 {
				hp[s] = max(hp[s], min(hp[s]+x.Heal[s], max(x.From[s], r.HP[d[s].Age-1])))
			} else {
				hp[s], x.Heal[s] = 0, 0
			}
			blown[s] = blown[s] || x.Hit[s] > 0
			hurt[s] = hurt[s] || x.Hit[1-s] > 0
			x.HP[s] = hp[s]
		}
		for s := range 2 {
			if hp[s] > 0 {
				continue
			}
			fell = true
			if d[s].Element == Light && at[s]+1 < len(teams[s]) {
				x.Gift[s] = r.Gift[d[s].Age-1]
			}
			at[s]++
			step(s, x.Gift[s])
			if x.HP[1-s] > 0 {
				met[1-s]++
			}
		}
		if fell {
			long += fall
		}
		steps = append(steps, x)
	}
	a, b := at[0] < len(teams[0]), at[1] < len(teams[1])
	switch {
	case a:
		winner = 0
	case b:
		winner = 1
	default:
		winner = -1
	}
	return steps, winner, long
}
