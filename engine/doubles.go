package engine

import "math"

// Look for space at the defenders' feet, not just at the eventual bounce.
// A deep crosscourt drive may pass right through a waiting volleyer.
func (g *Game) doublesTarget(p *Player, roll, variation float64) (Point, string) {
	b := &g.Ball
	i := 2 * (1 - p.Team)
	a, c := &g.Players[i], &g.Players[i+1]
	skill := g.skill(p)
	bothUp := max(math.Abs(a.Y), math.Abs(c.Y)) < 11
	reset := .32 + .46*skill
	if p.I == 1 && g.Story != nil {
		if g.Story.Partner == "Tess" {
			reset = .85
		} else {
			reset = .15
		}
	}
	kind, depth := "Drive", 18.5
	if b.Shots > 1 {
		switch {
		case b.overhead():
			depth = 17
		case bothUp && b.Z < 3.4 && roll > .87:
			kind, depth = "Lob", 20
		case b.Z < 3.4 && roll < reset:
			kind, depth = "Dink", 3.2
		case bothUp && b.Z >= 3.4:
			depth = 13
		case b.Z >= 3.4:
			depth = 20 + skill
		}
	}
	y := -p.Sign * depth
	wide := 7.8 + 1.4*skill
	seam := clamp((a.X+c.X)/2, -6, 6)
	best, score := Point{}, math.Inf(-1)
	for _, x := range [...]float64{-wide, seam, wide} {
		space := math.Inf(1)
		for _, q := range [...]*Player{a, c} {
			f := clamp((q.Y-b.Y)/(y-b.Y), 0, 1)
			space = min(space, math.Hypot(q.X-(b.X+f*(x-b.X)), q.Y-(b.Y+f*(y-b.Y))))
		}
		// Less experienced players are less consistent at reading the gap.
		space += variation * x / wide * (3 - 1.5*skill)
		if space > score {
			best, score = Point{x, y}, space
		}
	}
	return best, kind
}

// Compare runs to the passing lane for a volley, or behind the bounce when
// the two-bounce rule or a lob takes the volley away.
func (g *Game) doublesChaser() int {
	b := &g.Ball
	first := 2 * (1 - b.Last/2)
	best, distance := first, math.Inf(1)
	for i := first; i < first+2; i++ {
		p := &g.Players[i]
		x, y := b.Tx+b.vx*.07, math.Abs(b.Ty)+2
		if b.Shots > 2 && !b.lob && p.Clear && math.Abs(p.Y) < math.Abs(b.Ty) {
			y = max(8, math.Abs(p.Y))
			x = b.X + (p.Sign*y-b.Y)*b.vx/b.vy
		}
		d := math.Hypot(x-p.X, y-math.Abs(p.Y))
		if i == 0 && d <= reach {
			return i
		}
		if d < distance {
			best, distance = i, d
		}
	}
	return best
}

func (g *Game) doublesCover(p *Player) Point {
	mate := &g.Players[p.I^1]
	left := p.X < mate.X || p.X == mate.X && p.I < mate.I
	// Shift together towards the ball, keeping the other half covered.
	x := clamp(g.Ball.X*.25, -2, 2)
	if left {
		x = max(-8, min(x-4.5, mate.X-5))
	} else {
		x = min(8, max(x+4.5, mate.X+5))
	}
	y := serveDepth
	if p.advance || g.Ball.Shots >= 3 {
		y = 8.3
	}
	return Point{x, p.Sign * y}
}
