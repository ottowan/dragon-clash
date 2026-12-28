// Sim lets bots play and prints how fair the numbers are. go run ./cmd/sim [games]
package main

import (
	"fmt"
	"math/rand/v2"
	"os"
	"strconv"
	"sync"

	"dragon-clash/backend/internal/game"
)

func main() {
	games := 3000
	if len(os.Args) > 1 {
		games, _ = strconv.Atoi(os.Args[1])
	}
	elements(game.Default(), 120000)
	skill()
	var wg sync.WaitGroup
	out := make([]string, 7)
	for n := 2; n <= 6; n++ {
		wg.Add(1)
		go func() { defer wg.Done(); out[n] = table(n, games) }()
	}
	wg.Wait()
	for n := 2; n <= 6; n++ {
		fmt.Print(out[n])
	}
}

// elements: how often a random team with an element wins against a random team of the same ages.
func elements(r *game.Rules, n int) {
	rng := rand.New(rand.NewPCG(1, 2))
	names := []string{"fire", "water", "earth", "wind", "light", "dark"}
	for _, ages := range [][]int{{1, 1, 1}, {2, 2, 2}, {3, 3, 3}, {1, 2, 3}} {
		var win, seen [6]float64
		draws, steps := 0.0, 0
		for range n {
			var t [2][]game.Dragon
			for s := range 2 {
				p := rng.Perm(6)
				q := rng.Perm(3)
				for i := range 3 {
					t[s] = append(t[s], game.Dragon{Element: p[i], Age: ages[q[i]]})
				}
			}
			x, w, _ := r.Fight(t)
			steps += len(x)
			v := [2]float64{0.5, 0.5}
			if w >= 0 {
				v[w], v[1-w] = 1, 0
			} else {
				draws++
			}
			for s := range 2 {
				for _, d := range t[s] {
					win[d.Element] += v[s]
					seen[d.Element]++
				}
			}
		}
		fmt.Printf("ages %v: ", ages)
		for e := range 6 {
			fmt.Printf("%s %.1f  ", names[e], 100*win[e]/seen[e])
		}
		fmt.Printf("| draws %.0f%% exchanges %.1f\n", 100*draws/float64(n), float64(steps)/float64(n))
	}
}

func table(n, games int) string {
	rng := rand.New(rand.NewPCG(uint64(n), 7))
	bot := game.Bot{Slip: 0.12}
	heroes := rand.New(rand.NewPCG(3, 3)).Perm(6)[:n]
	first, lead4, lead4n, shared, draws, fights, adults, gap := 0.0, 0.0, 0.0, 0, 0, 0, 0, 0
	var long, stars int64
	lastFlip := 0
	for range games {
		g := game.New(heroes, game.Default(), rng)
		opener := g.Order[0]
		leader := []int{}
		var before []int
		for g.Phase != "over" {
			for g.Phase == "pick" {
				if g.Pick(g.Turn(), bot.Pick(g, rng)) != nil {
					panic("pick")
				}
			}
			plans := make([][]int, n)
			for i := range plans {
				plans[i] = bot.Plan(g, i, rng)
			}
			for i, p := range plans {
				if g.Arrange(i, p) != nil {
					panic("plan")
				}
			}
			g.Clash()
			m := int64(0)
			for _, b := range g.Battles {
				fights++
				if b.Winner < 0 {
					draws++
				}
				m = max(m, b.Long)
			}
			long += m
			if g.Round == 4 {
				leader = g.Winners()
			}
			if g.Round == 7 {
				before = g.Winners()
			}
			g.Next()
		}
		w := g.Winners()
		if len(w) > 1 {
			shared++
		}
		for _, x := range w {
			if x == opener {
				first += 1 / float64(len(w))
			}
			if len(leader) == 1 && x == leader[0] {
				lead4 += 1 / float64(len(w))
			}
		}
		if len(leader) == 1 {
			lead4n++
		}
		if before[0] != w[0] {
			lastFlip++
		}
		lo, hi := 99, 0
		for _, p := range g.Players {
			lo, hi = min(lo, p.Stars), max(hi, p.Stars)
			stars += int64(p.Stars)
			for _, d := range p.Team {
				if d.Age == 3 {
					adults++
				}
			}
		}
		gap += hi - lo
	}
	f := float64(games)
	return fmt.Sprintf("%d seats: first picker %.0f (100 fair) | leader after 4 wins %.0f%% | last round changes winner %.0f%% | shared %.0f%% | draws %.0f%% | adults/player %.1f | stars %.1f gap %.1f | fight time/round %.0fs\n",
		n, 100*first/f*float64(n), 100*lead4/lead4n, 100*float64(lastFlip)/f, 100*float64(shared)/f, 100*float64(draws)/float64(fights), float64(adults)/f/float64(n), float64(stars)/f/float64(n), float64(gap)/f, float64(long)/f/8000)
}

// skill: one careful bot among careless ones shows whether choices matter.
func skill() {
	for n := 2; n <= 6; n += 2 {
		rng := rand.New(rand.NewPCG(5, uint64(n)))
		won := [3]float64{}
		for kind, sharp := range []struct{ pick, plan bool }{{true, true}, {true, false}, {false, true}} {
			for range 400 {
				g := game.New([]int{0, 1, 2, 3, 4, 5}[:n], game.Default(), rng)
				for g.Phase != "over" {
					for g.Phase == "pick" {
						slip := 50.0
						if g.Turn() == 0 && sharp.pick {
							slip = 0.12
						}
						_ = g.Pick(g.Turn(), game.Bot{Slip: slip}.Pick(g, rng))
					}
					for i := range n {
						slip := 50.0
						if i == 0 && sharp.plan {
							slip = 0.12
						}
						_ = g.Arrange(i, game.Bot{Slip: slip}.Plan(g, i, rng))
					}
					g.Clash()
					g.Next()
				}
				for _, w := range g.Winners() {
					if w == 0 {
						won[kind] += 1 / float64(len(g.Winners()))
					}
				}
			}
		}
		fmt.Printf("%d seats, careful among careless (fair %.0f%%): both %.0f%%  picks only %.0f%%  line-up only %.0f%%\n", n, 100/float64(n), won[0]/4, won[1]/4, won[2]/4)
	}
}
