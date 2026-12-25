package engine

import (
	"math"
	"pcklbl/rules"
	"strings"
	"testing"
)

func TestServePosition(t *testing.T) {
	for _, sign := range []float64{-1, 1} {
		for _, side := range []float64{-1, 1} {
			good := rules.Foot{X: 5 * side, Y: 23 * sign, Down: true}
			for _, tc := range []struct {
				x, y float64
				want string
			}{
				{1, 23, ""}, {0, 23, "Centerline"}, {10, 23, "Sideline"}, {4, 22.4, "Baseline"}, {-4, 23, "Centerline"},
			} {
				f := rules.Foot{X: tc.x * side, Y: tc.y * sign, Down: true}
				if got := rules.ServeFeet([2]rules.Foot{good, f}, side, sign); strings.Split(got, " ")[0] != tc.want {
					t.Errorf("%v: %q", tc, got)
				}
			}
			if rules.ServeFeet([2]rules.Foot{good, {}}, side, sign) != "" || rules.ServeFeet([2]rules.Foot{}, side, sign) == "" {
				t.Fatal("grounded foot")
			}
		}
	}
	g := newGame(t, 0, true, nil)
	for range 6 {
		g.Step(Input{Manual: true, DY: -1, Dt: .05})
	}
	for range 12 {
		g.Step(Input{Manual: true, Hit: true, AutoHit: true, Dt: .05})
		if g.Phase == "between" {
			break
		}
	}
	if !strings.HasPrefix(g.Message, "Baseline") {
		t.Fatal(g.Message)
	}
}

func TestManualServeTiming(t *testing.T) {
	for _, tc := range []struct {
		drops  bool
		frames int
		want   string
	}{
		{false, 2, "Serve must swing upward"}, {false, 6, "Serve above waist"}, {false, 8, "Paddle above wrist"}, {false, 9, "Let it bounce"}, {true, 5, "Drop serve must bounce"}, {true, 16, "Let it bounce"}, {true, 30, "Let it bounce"},
	} {
		g := newGame(t, 0, true, nil)
		g.Step(Input{Hit: true, DropServe: tc.drops})
		if !g.Released || g.DropServe != tc.drops {
			t.Fatal("release")
		}
		for range tc.frames {
			g.Step(Input{Dt: .05})
		}
		g.Step(Input{Hit: true})
		if !strings.HasPrefix(g.Message, tc.want) {
			t.Errorf("%+v: %s", tc, g.Message)
		}
		if g.Phase == "live" && (g.Ball.Shots != 1 || g.Ball.Bounced) {
			t.Fatal("release bounce counted as rally bounce")
		}
	}
}

func TestKitchenReplant(t *testing.T) {
	p := Player{Point: Point{0, 7.4}}
	p.stance(0)
	if p.Clear {
		t.Fatal("kitchen line")
	}
	p.Y = 9
	p.air = jumpTime
	p.stance(0)
	if p.Clear {
		t.Fatal("jumped out without replanting")
	}
	p.Feet[0].Down = true
	p.plant()
	if p.Clear {
		t.Fatal("only one foot outside")
	}
	p.Feet[0].Down, p.Feet[1].Down = false, true
	p.plant()
	if !p.Clear {
		t.Fatal("both feet have planted")
	}
}

func TestErneLandingBeforeScoring(t *testing.T) {
	for _, legal := range []bool{false, true} {
		g := newGame(t, 0, false, nil)
		g.Phase = "live"
		g.Score = [2]int{10, 0}
		p := &g.Players[0]
		p.Point = Point{7.5, 8.5}
		p.stance(0)
		dx := 0.
		if legal {
			dx = 1
		}
		p.leap(Input{DX: dx, DY: -1})
		p.glide(.18)
		p.stance(0)
		g.Ball = Ball{Point: p.Point, Z: 4, Last: 2, Shots: 4}
		g.strike(p, "Drive")
		if legal && !strings.HasPrefix(g.Message, "Erne") {
			t.Fatal(g.Message)
		}
		g.finish(2, "Double bounce")
		if g.Phase != "settling" || g.Score[0] != 10 || g.Career[0].N != 0 {
			t.Fatal("scored before landing")
		}
		for range 30 {
			if g.Phase != "settling" {
				break
			}
			g.Step(Input{Dt: .025})
		}
		if g.Rallies != 1 {
			t.Fatal("unsettled rally")
		}
		if legal {
			if g.Phase != "over" || g.Career[0].W != 1 {
				t.Fatal(g.Message)
			}
		} else if g.Team != 1 || g.Score[0] != 10 || g.Career[0].N != 0 || !strings.HasPrefix(g.Message, "Momentum") {
			t.Fatal(g.Message)
		}
	}
}

func TestVolleyBalance(t *testing.T) {
	g := live(t, 0)
	p := &g.Players[0]
	p.Y = 19
	p.velocity.Y = -10
	g.Ball = Ball{Point: p.Point, Z: 4, Last: 2, Shots: 4}
	g.strike(p, "Drive")
	for range 100 {
		if g.advancePlayers(.01, Input{Manual: true, DY: -1}, false) == 0 {
			return
		}
	}
	t.Fatal("continuous movement into kitchen escaped fault")
}

func TestNetContact(t *testing.T) {
	for _, tc := range []struct {
		y, z float64
		want string
	}{
		{-.2, 4, "Reached across net"}, {.05, 4, "Reached across net"}, {.25, 2, "Paddle touched net"}, {.25, 4, "Open rally"},
	} {
		g := live(t, 0)
		p := &g.Players[0]
		p.Y = 2
		g.Ball = Ball{Point: Point{p.X, tc.y}, Z: tc.z, Shots: 4, Last: 2, Bounced: true}
		g.strike(p, "Drive")
		if !strings.HasPrefix(g.Message, tc.want) {
			t.Errorf("%v: %s", tc, g.Message)
		}
	}
	g := live(t, 0)
	g.Players[0].Y = .5
	g.Ball = Ball{Point: Point{2, 10}, Z: 4, Last: 2, Shots: 4}
	g.tick(.005, Input{Manual: true})
	if !strings.HasPrefix(g.Message, "Player touched net") {
		t.Error(g.Message)
	}
}

func TestTapeChangesLanding(t *testing.T) {
	for _, last := range []int{0, 2} {
		g := live(t, 0)
		sign := float64(1 - last)
		g.Ball = Ball{Point: Point{0, .01 * sign}, Z: rules.NetHeight(0) + .06, vy: -40 * sign, Ty: -18 * sign, Shots: 1, Last: last, Chaser: 2 - last}
		g.tick(.005, Input{Manual: true})
		if g.Phase != "live" || math.Abs(g.Ball.vy) >= 40 || g.Ball.Ty*sign >= 0 || math.Abs(g.Ball.Ty) >= 18 {
			t.Fatalf("%s %+v", g.Message, g.Ball)
		}
	}
}

func TestPartnerContactAndRegainedBalance(t *testing.T) {
	g := live(t, 1)
	p, q := &g.Players[0], &g.Players[1]
	p.Point, q.Point = Point{2, 8}, Point{2, 7}
	p.stance(0)
	q.stance(0)
	g.Ball = Ball{Point: p.Point, Z: 4, Last: 2, Shots: 4}
	g.strike(p, "Drive")
	if !strings.HasPrefix(g.Message, "Kitchen volley") {
		t.Fatal(g.Message)
	}

	g = live(t, 0)
	p = &g.Players[0]
	p.Y = 10
	p.velocity.Y = -6
	g.Ball = Ball{Point: p.Point, Z: 4, Last: 2, Shots: 4}
	g.strike(p, "Drive")
	for range 20 {
		g.advancePlayers(.01, Input{Manual: true}, false)
	}
	if p.momentum {
		t.Fatal("never regained balance")
	}
	for range 20 {
		if g.advancePlayers(.01, Input{Manual: true, DY: -1}, false) >= 0 {
			t.Fatal("new step after braking penalized")
		}
	}
	if !p.inKitchen {
		t.Fatal("never entered kitchen")
	}
}

func TestAutoServe(t *testing.T) {
	for _, drop := range []bool{false, true} {
		for _, fps := range []float64{30, 60, 120} {
			g := newGame(t, 1, true, nil)
			for range int(3 * fps) {
				g.Step(Input{Dt: 1 / fps, AutoHit: true, DropServe: drop, DX: -1, DY: -1})
				if g.Phase != "ready" {
					break
				}
			}
			if g.Phase != "live" || g.Ball.Shots != 1 || g.Ball.Bounced || g.DropServe != drop {
				t.Fatalf("drop=%v fps=%v %s", drop, fps, g.Message)
			}
		}
	}
}

func TestTapeServeMustStillClearKitchen(t *testing.T) {
	g := live(t, 0)
	g.Ball = Ball{Point: Point{-4, .02}, Z: rules.NetHeight(-4) + .05, vy: -12, Ty: -15, Tx: -4, Shots: 1, Last: 0, Chaser: 2}
	for range 100 {
		g.tick(.008, Input{Manual: true})
		if g.Phase != "live" {
			break
		}
	}
	if !strings.HasPrefix(g.Message, "Short serve") {
		t.Fatal(g.Message)
	}
}
