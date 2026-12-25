package engine

import (
	"math"
	"testing"
)

func TestSinglesShotSelection(t *testing.T) {
	g := newGame(t, 0, true, nil)
	g.Ball = Ball{Point: Point{4, -17}, Shots: 4, Z: 2}
	q := &g.Players[0]
	q.Point = Point{5, 8}
	for _, tc := range []struct {
		change float64
		kind   string
		y      float64
	}{
		{.1, "Lob", 19.5},
		{.4, "Drop", 5},
		{.75, "Drive", 12},
	} {
		dest, kind := g.singlesShot(1, .7, tc.change, 0, 0)
		if kind != tc.kind || dest.Y != tc.y || dest.X >= -7 {
			t.Fatalf("roll %v: %s to %v", tc.change, kind, dest)
		}
	}
	g.Ball.Y = -8
	q.Y = 20
	if _, kind := g.singlesShot(1, .7, .25, 0, 0); kind != "Dink" {
		t.Fatal("missed short angle against a deep player")
	}
	g.Ball.Shots = 1
	q.X, q.velocity.X = 1, -20
	for _, skill := range []float64{0, 1} {
		dest, kind := g.singlesShot(skill, .25, .1, 0, 0)
		if kind != "Drive" || dest.Y < 16 || (dest.X > 0) != (skill == 1) {
			t.Fatalf("skill %v: return %s to %v", skill, kind, dest)
		}
	}
	dest, _ := g.singlesShot(1, .25, .1, 1, 0)
	if dest.X <= 10 {
		t.Fatal("even an elite player should risk missing wide")
	}
}

func TestSinglesServeAndRecovery(t *testing.T) {
	g := newGame(t, 0, true, nil)
	p := &g.Players[1]
	for _, side := range []float64{-1, 1} {
		g.Side = side
		for _, offset := range []float64{-1, 1} {
			dest, kind := g.singlesShot(0, 0, 0, offset, offset)
			if kind != "Drive" || dest.X*side >= 0 || math.Abs(dest.X) > 10 || dest.Y <= 7 || dest.Y > 22 {
				t.Fatalf("serve to %v on side %v", dest, side)
			}
		}
	}
	b := Ball{Shots: 1, Tx: 8}
	p.singlesRecovery(&b, 1, 2)
	if p.X <= 0 || p.Y > -20 {
		t.Fatalf("serve recovery %v", p.Point)
	}
	b.Shots, b.Tx, p.advance = 3, -8, true
	p.singlesRecovery(&b, 1, 2)
	if p.X >= 0 || p.Y < -10 || p.Y > -8 {
		t.Fatalf("approach recovery %v", p.Point)
	}
}

func TestSinglesApproachAfterDeepReturn(t *testing.T) {
	g := newGame(t, 0, false, nil)
	p := &g.Players[1]
	g.Ball = Ball{Shots: 2, Tx: 8, Ty: 19, age: .3}
	for _, rating := range []float64{2, 8} {
		g.Opp = rating
		p.Point = Point{0, -17}
		g.footwork(p, Input{}, .05)
		if (p.Y > -17) != (rating == 8) {
			t.Fatalf("rating %v: recovery %v", rating, p.Point)
		}
	}
}
