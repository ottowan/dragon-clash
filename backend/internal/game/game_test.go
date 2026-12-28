package game

import (
	"math/rand/v2"
	"reflect"
	"testing"
)

func d(id, e, a int) Dragon { return Dragon{id, e, a} }

func first(t *testing.T, a, b []Dragon) ([]Step, int) {
	t.Helper()
	s, w, _ := Default().Fight([2][]Dragon{a, b})
	return s, w
}

func TestMerge(t *testing.T) {
	out, grew := Merge([]Dragon{d(1, Fire, 2), d(2, Water, 1), d(3, Fire, 1), d(4, Fire, 1)})
	if len(out) != 2 || out[0].Age != Adult || out[0].Element != Fire || len(grew) != 2 {
		t.Fatal(out, grew)
	}
	if out, _ = Merge([]Dragon{d(1, Fire, 3), d(2, Fire, 3)}); len(out) != 2 {
		t.Fatal("adults do not merge", out)
	}
}

func TestPowers(t *testing.T) {
	x := []Dragon{d(9, Light, 1)}
	hit := func(a, b Dragon) [2]int { s, _ := first(t, []Dragon{a}, []Dragon{b}); return s[0].Hit }
	for _, c := range []struct {
		name string
		a, b Dragon
		want [2]int
	}{
		{"fire opens harder", d(1, Fire, 1), x[0], [2]int{4, 2}},
		{"fire beats wind, half more, but wind goes first", d(1, Fire, 1), d(2, Wind, 1), [2]int{6, 3}},
		{"water softens the first rival", d(1, Water, 1), x[0], [2]int{2, 1}},
		{"earth shrugs off the first blow", d(1, Earth, 2), d(2, Light, 3), [2]int{4, 2}},
		{"light and dark hurt each other", d(1, Dark, 1), x[0], [2]int{3, 3}},
	} {
		if got := hit(c.a, c.b); got != c.want {
			t.Error(c.name, got)
		}
	}
	// Wind strikes first: a rival that falls never blows back.
	s, w := first(t, []Dragon{d(1, Wind, 3)}, []Dragon{d(2, Dark, 1)})
	if w != 0 || s[0].Hit != [2]int{10, 0} {
		t.Error("wind", s)
	}
	// Light leaves health to the next in line.
	s, _ = first(t, []Dragon{d(1, Light, 1), d(3, Earth, 1)}, []Dragon{d(2, Fire, 3)})
	if s[0].Gift[0] != 3 || s[1].From[0] != 8 {
		t.Error("gift", s)
	}
	// Dark heals but never past its full health.
	s, _ = first(t, []Dragon{d(1, Dark, 3)}, []Dragon{d(2, Water, 1), d(3, Water, 1)})
	for _, x := range s {
		if x.HP[0] > 18 {
			t.Error("overheal", x)
		}
	}
}

// Turning the table round must give the same fight, and every step must add up.
func TestFightIsFairAndEnds(t *testing.T) {
	rng := rand.New(rand.NewPCG(1, 1))
	for range 20000 {
		var a [2][]Dragon
		for s := range 2 {
			for i := range rng.IntN(4) {
				a[s] = append(a[s], d(i, rng.IntN(6), 1+rng.IntN(3)))
			}
		}
		x, w, long := Default().Fight(a)
		y, v, long2 := Default().Fight([2][]Dragon{a[1], a[0]})
		if len(x) != len(y) || long != long2 || w >= 0 && v != 1-w || w < 0 && v != w {
			t.Fatal("sides differ", a)
		}
		if len(x) > 60 {
			t.Fatal("too long", len(x), a)
		}
		for i, s := range x {
			for k := range 2 {
				if s.HP[k] > 0 && s.HP[k] > s.From[k]-s.Hit[1-k]+s.Heal[k] || s.HP[k] != y[i].HP[1-k] {
					t.Fatal("sums", s)
				}
			}
		}
	}
}

func TestWholeGames(t *testing.T) {
	for n := 2; n <= 6; n++ {
		rng := rand.New(rand.NewPCG(uint64(n), 1))
		for range 30 {
			g := New([]int{0, 1, 2, 3, 4, 5}[:n], Default(), rng)
			met := make([]map[int]bool, n)
			for i := range met {
				met[i] = map[int]bool{}
			}
			for g.Phase != "over" {
				want := n + 2
				if g.Round == 1 {
					want = 2*n + 2
				}
				if len(g.Offers) != want {
					t.Fatal("offers", len(g.Offers))
				}
				for i, f := range g.Foe {
					if f == i {
						t.Fatal("meets itself")
					}
					met[i][f] = true
				}
				for g.Phase == "pick" {
					i := g.Turn()
					if g.Pick((i+1)%n, 0) == nil {
						t.Fatal("picked out of turn")
					}
					if g.Pick(i, Bot{}.Pick(g, rng)) != nil {
						t.Fatal("bot pick")
					}
				}
				for i := range n {
					if g.Arrange(i, Bot{}.Plan(g, i, rng)) != nil {
						t.Fatal("bot plan")
					}
				}
				before := 0
				for _, p := range g.Players {
					before += p.Stars
				}
				g.Clash()
				after := 0
				for i, p := range g.Players {
					after += p.Stars
					if len(p.Team) > Keep {
						t.Fatal("kept too many", i)
					}
				}
				if after == before {
					t.Fatal("no stars given")
				}
				g.Next()
			}
			for i := range met {
				if len(met[i]) != n-1 {
					t.Fatal(n, "did not meet everyone", met[i])
				}
			}
			if g.Round != Rounds || len(g.Winners()) == 0 {
				t.Fatal("end")
			}
		}
	}
}

func TestArrange(t *testing.T) {
	g := New([]int{0, 1}, Default(), rand.New(rand.NewPCG(1, 1)))
	g.Phase = "plan"
	g.Players[0].Team = []Dragon{d(1, 0, 1), d(2, 1, 1), d(3, 2, 1), d(4, 3, 1), d(5, 4, 1)}
	for _, bad := range [][]int{{1, 2}, {1, 1, 2, 3, 4}, {1, 2, 3, 4, 9}} {
		if g.Arrange(0, bad) == nil {
			t.Fatal("accepted", bad)
		}
	}
	if g.Arrange(0, []int{5, 4, 3, 2, 1}) != nil {
		t.Fatal("refused")
	}
	g.Clash()
	if want := []Dragon{d(5, 4, 1), d(4, 3, 1), d(3, 2, 1), d(2, 1, 1)}; !reflect.DeepEqual(g.Players[0].Team, want) {
		t.Fatal(g.Players[0].Team)
	}
}
