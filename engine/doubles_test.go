package engine

import (
	"math"
	"testing"
)

func TestDoublesPlacement(t *testing.T) {
	g := live(t, 1)
	g.Opp = 8
	g.Ball = Ball{Point: Point{0, -8}, Z: 4, Shots: 4}
	for _, tc := range []struct{ a, b, want float64 }{
		{-8, 8, 0}, {-8, -2, 1}, {2, 8, -1}, {8, 2, -1},
	} {
		g.Players[0].Point, g.Players[1].Point = Point{tc.a, 8}, Point{tc.b, 8}
		dest, kind := g.doublesTarget(&g.Players[2], .2, 0)
		if kind != "Drive" || dest.Y != 13 || tc.want != 0 && dest.X*tc.want < 8 || tc.want == 0 && dest.X != 0 {
			t.Errorf("defenders %+v: %s to %v", tc, kind, dest)
		}
	}
}

func TestDoublesPartnerChoices(t *testing.T) {
	g := live(t, 1)
	g.Ball = Ball{Point: Point{0, 8}, Z: 2, Shots: 3}
	g.Players[2].Y, g.Players[3].Y = -8, -8
	p := &g.Players[1]
	for _, tc := range []struct {
		partner, want string
		z, roll       float64
	}{
		{"Mika", "Drive", 2, .5}, {"Tess", "Dink", 2, .5},
		{"Tess", "Drive", 4, .5}, {"Tess", "Lob", 2, .98},
	} {
		g.Story = &Story{Partner: tc.partner}
		g.Ball.Z = tc.z
		dest, kind := g.doublesTarget(p, tc.roll, 0)
		if kind != tc.want || dest.Y >= 0 || (kind == "Dink") != (dest.Y > -7) {
			t.Errorf("%+v: %s to %v", tc, kind, dest)
		}
	}
}

func TestDoublesInterception(t *testing.T) {
	g := live(t, 1)
	g.Players[0].Point, g.Players[1].Point = Point{1, 8}, Point{9, 20}
	g.Ball = Ball{Point: Point{-9, -8}, Last: 2, Tx: 9, Ty: 20, vx: 18, vy: 28, Shots: 4}
	if got := g.doublesChaser(); got != 0 {
		t.Errorf("volley in user's reach assigned to %d", got)
	}
	g.Ball.Shots = 2
	if got := g.doublesChaser(); got != 1 {
		t.Errorf("mandatory bounce assigned to %d", got)
	}
	g.Ball.Shots = 4
	g.Players[1].Point = Point{2, 8}
	dest := g.doublesCover(&g.Players[1])
	if dest.X-g.Players[0].X < 5 || math.Abs(dest.Y) < 8 {
		t.Errorf("crowded recovery to %v", dest)
	}
}
