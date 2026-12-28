// Package game holds the rules of Dragon Clash: draft dragons, line them up, let them fight.
package game

const (
	Fire = iota
	Water
	Earth
	Wind
	Light
	Dark
)

// Heroes are the six faces a player can pick; they have no effect on play.
var Heroes = []string{"Ember", "Marin", "Sylvan", "Zephyr", "Sol", "Nyx"}

const (
	Field  = 3 // dragons that fight
	Keep   = 4 // the fighters and one in reserve
	Rounds = 8
	Baby   = 1
	Teen   = 2
	Adult  = 3
)

// Rules are the numbers the simulator tunes. Lists by age start with the baby.
type Rules struct {
	HP, Power [3]int
	Blaze     [3]int      // fire: extra on its first blow
	Damp      [3]int      // water: the first rival it meets blows this much weaker
	Gift      [3]int      // light: health for the next dragon when it falls
	Gust      [3]int      // wind: extra on the blow that goes first
	Scratch   [3]int      // earth: the most the first blow on it can do
	Drain     [3]int      // dark: health back with every blow
	Teens     [Rounds]int // chance in 100 that a dragon on offer is a teen
}

func Default() *Rules {
	return &Rules{
		HP: [3]int{5, 10, 18}, Power: [3]int{2, 4, 7},
		Blaze: [3]int{2, 3, 5}, Damp: [3]int{1, 1, 2}, Gust: [3]int{1, 2, 3}, Scratch: [3]int{1, 2, 3}, Gift: [3]int{3, 5, 9}, Drain: [3]int{1, 2, 3},
		Teens: [Rounds]int{0, 0, 0, 20, 25, 30, 35, 40},
	}
}

// Prize is how many stars a win is worth in a round, counted from 1. A draw is worth 1 to both.
func Prize(round int) int {
	switch {
	case round >= Rounds:
		return 3
	case round >= 4:
		return 2
	}
	return 1
}

// Beats tells whether element a blows harder at b.
func Beats(a, b int) bool {
	switch a {
	case Fire:
		return b == Wind
	case Wind:
		return b == Earth
	case Earth:
		return b == Water
	case Water:
		return b == Fire
	case Light:
		return b == Dark
	}
	return b == Light
}
