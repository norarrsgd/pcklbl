package engine

import (
	"math"
	"strings"
	"testing"
)

// newGame starts a deterministic game: the only randomness in start is Opp,
// which is overwritten here.
func newGame(t *testing.T, mode int, practice bool, career *[2]Record) *Game {
	t.Helper()
	g := &Game{}
	g.Step(Input{Start: true, Mode: mode, Practice: practice, Career: career})
	g.Opp = g.Career[g.Mode].R
	if g.Phase != "ready" {
		t.Fatalf("phase after start = %q, want ready", g.Phase)
	}
	return g
}

func serverX(g *Game) float64 {
	for _, p := range g.Players {
		if p.I == g.Server {
			return p.X
		}
	}
	return math.NaN()
}

func TestServeFormation(t *testing.T) {
	for mode := range 2 {
		g := newGame(t, mode, true, nil)
		for team := range 2 {
			g.Team = team
			g.ready()
			for i := range g.Players {
				p := &g.Players[i]
				if p.Team != team && p.I != g.Receiver {
					if y := math.Abs(p.Y); y <= 7 || y > 9 {
						t.Errorf("receiver's partner at y=%v", p.Y)
					}
				} else if math.Abs(p.Y) <= 22.4 {
					t.Errorf("mode %d serving team %d: player %d starts at y=%v", mode, team, p.I, p.Y)
				}
			}
			g.Ball = Ball{Shots: 1, Last: g.Server, Chaser: g.Receiver, age: .5}
			for i := range g.Players {
				p := &g.Players[i]
				if p.Team == team {
					g.footwork(p, Input{}, .5)
					if math.Abs(p.Y) <= 22.4 {
						t.Errorf("mode %d: player %d stepped in before the return at y=%v", mode, p.I, p.Y)
					}
				}
			}
		}
	}
}

func TestSinglesRotation(t *testing.T) {
	g := newGame(t, 0, true, nil)
	if len(g.Players) != 2 || g.Server != 0 || g.Receiver != 2 || serverX(g) != 5 {
		t.Fatalf("start: players=%d server=%d receiver=%d x=%v", len(g.Players), g.Server, g.Receiver, serverX(g))
	}
	g.finish(2, "test") // opponent faults: point to team 0
	g.ready()
	if g.Score != [2]int{1, 0} || g.Server != 0 || serverX(g) != -5 {
		t.Fatalf("odd score: score=%v server=%d x=%v", g.Score, g.Server, serverX(g))
	}
	if got := g.award(1); got != "Side out" {
		t.Fatalf("singles loss = %q, want Side out", got)
	}
	g.ready()
	// Team 1 has 0 points so serves from its right (positive X from its view).
	if g.Team != 1 || g.Server != 2 || g.Receiver != 0 || serverX(g) != -5 {
		t.Fatalf("after side out: team=%d server=%d receiver=%d x=%v", g.Team, g.Server, g.Receiver, serverX(g))
	}
}

func TestDoublesRotation(t *testing.T) {
	g := newGame(t, 1, true, nil)
	if len(g.Players) != 4 || g.Server != 0 || !g.second {
		t.Fatalf("start: players=%d server=%d second=%v", len(g.Players), g.Server, g.second)
	}
	x := serverX(g)
	if got := g.award(0); got != "Point" {
		t.Fatalf("serving win = %q", got)
	}
	g.ready()
	if g.Server != 0 || serverX(g) != -x {
		t.Fatalf("server should switch sides: server=%d x=%v want %v", g.Server, serverX(g), -x)
	}
	// Start-of-game exception: first loss is an immediate side out.
	if got := g.award(1); got != "Side out" {
		t.Fatalf("first-server loss = %q, want Side out", got)
	}
	g.ready()
	first := g.Server
	if g.Team != 1 || first/2 != 1 {
		t.Fatalf("team=%d server=%d", g.Team, first)
	}
	if got := g.award(0); got != "Second server" {
		t.Fatalf("got %q, want Second server", got)
	}
	g.ready()
	if g.Server == first || g.Server/2 != 1 || g.Team != 1 {
		t.Fatalf("second server=%d first=%d team=%d", g.Server, first, g.Team)
	}
	if got := g.award(0); got != "Side out" {
		t.Fatalf("got %q, want Side out", got)
	}
	g.ready()
	if g.Team != 0 || g.second || !strings.HasPrefix(g.Message, "1–0–1") {
		t.Fatalf("team=%d second=%v message=%q", g.Team, g.second, g.Message)
	}
}

func TestLineCalls(t *testing.T) {
	cases := []struct {
		x, y  float64
		shots int
		want  string
	}{
		{10, -22, 2, ""},
		{10.01, -15, 2, "Out"},
		{0, -22.01, 2, "Out"},
		{-5, -3, 3, ""}, // kitchen is fine after the serve
		{-5, -7, 1, "Short serve"},
		{-5, -7.01, 1, ""},
		{5, -15, 1, "Wrong service box"},
		{0, -15, 1, ""},
	}
	for _, c := range cases {
		b := Ball{Tx: c.x, Ty: c.y, Shots: c.shots}
		if got := b.landing(1); got != c.want {
			t.Errorf("landing(%v,%v,shots=%d) = %q, want %q", c.x, c.y, c.shots, got, c.want)
		}
	}
}

func live(t *testing.T, mode int) *Game {
	g := newGame(t, mode, true, nil)
	g.Phase = "live"
	return g
}

func player(g *Game, i int) *Player {
	for k := range g.Players {
		if g.Players[k].I == i {
			return &g.Players[k]
		}
	}
	return nil
}

func TestTwoBounceRule(t *testing.T) {
	g := live(t, 0)
	g.Ball = Ball{Shots: 1}
	g.strike(player(g, 2), "Drive")
	if g.Score != [2]int{1, 0} || !strings.HasPrefix(g.Message, "Two-bounce fault") {
		t.Fatalf("return volley: score=%v message=%q", g.Score, g.Message)
	}

	g = live(t, 0)
	g.Ball = Ball{Shots: 2}
	g.strike(player(g, 0), "Drive")
	if g.Team != 1 || g.Faults != 1 || !strings.HasPrefix(g.Message, "Two-bounce fault") {
		t.Fatalf("third-shot volley: team=%d faults=%d message=%q", g.Team, g.Faults, g.Message)
	}

	g = live(t, 1)
	g.Ball = Ball{Shots: 1, Bounced: true}
	wrong := 2 + 3 - g.Receiver // the receiver's partner
	g.strike(player(g, wrong), "Drive")
	if !strings.HasPrefix(g.Message, "Wrong receiver") {
		t.Fatalf("wrong receiver: message=%q", g.Message)
	}

	g = live(t, 0)
	g.Ball = Ball{Shots: 2, Bounced: true, Point: Point{0, 10}, Z: 2}
	g.strike(player(g, 0), "Drive")
	if g.Phase != "live" || g.Ball.Shots != 3 || g.Ball.Last != 0 {
		t.Fatalf("legal third shot: phase=%q ball=%+v", g.Phase, g.Ball)
	}
}

func TestKitchen(t *testing.T) {
	g := live(t, 0)
	p := player(g, 0)
	p.Clear = false
	g.Ball = Ball{Shots: 3}
	g.strike(p, "Drive")
	if !strings.HasPrefix(g.Message, "Kitchen volley") || g.Team != 1 {
		t.Fatalf("kitchen volley: team=%d message=%q", g.Team, g.Message)
	}

	g = live(t, 0)
	p = player(g, 0)
	p.Y, p.Clear = 8, true
	p.velocity.Y = -12
	g.Ball = Ball{Shots: 3, Point: Point{0, 8}, Z: 2}
	g.strike(p, "Drive")
	if g.Phase != "live" || !p.momentum {
		t.Fatalf("clear volley: phase=%q momentum=%v", g.Phase, p.momentum)
	}
	// Momentum carries the volleyer into the kitchen on the next tick.
	p.Y = 5
	g.Ball = Ball{Point: Point{0, -15}, Z: 20, Last: 0, Shots: 4, Chaser: 2}
	g.tick(1.0/120, Input{})
	if g.Phase != "between" || !strings.HasPrefix(g.Message, "Momentum into kitchen") {
		t.Fatalf("momentum: phase=%q message=%q", g.Phase, g.Message)
	}
}

func TestWinByTwo(t *testing.T) {
	cases := []struct {
		score [2]int
		want  string
	}{
		{[2]int{9, 3}, "Point"},
		{[2]int{10, 3}, "Game"},
		{[2]int{10, 9}, "Game"},
		{[2]int{10, 10}, "Point"},
		{[2]int{11, 11}, "Point"},
		{[2]int{12, 11}, "Game"},
	}
	for _, c := range cases {
		g := newGame(t, 0, true, nil)
		g.Score = c.score
		if got := g.award(0); got != c.want {
			t.Errorf("award at %v = %q, want %q", c.score, got, c.want)
		}
	}
}

func TestCareerUpdate(t *testing.T) {
	in := [2]Record{{R: 4, N: 2, W: 1, Best: 3}, {R: 5, N: 10, W: 6, Best: 9}}
	g := newGame(t, 0, false, &in)
	if !g.Ranked || g.Before != 4 {
		t.Fatalf("ranked=%v before=%v", g.Ranked, g.Before)
	}
	g.Score = [2]int{10, 5}
	g.Ball.Shots = 7
	g.Phase = "live"
	g.finish(2, "test")
	if g.Phase != "over" {
		t.Fatalf("phase=%q", g.Phase)
	}
	want := 4 + 2.4*(11.0/16-.5) // k=2.4 for provisional (N<5), expected=.5
	r := g.Career[0]
	if math.Abs(r.R-want) > 1e-9 || r.N != 3 || r.W != 2 || r.Best != 7 {
		t.Fatalf("career = %+v, want R=%v N=3 W=2 Best=7", r, want)
	}
	if g.Career[1] != in[1] {
		t.Fatalf("doubles record changed: %+v", g.Career[1])
	}
	if in[0].N != 2 {
		t.Fatalf("input career mutated: %+v", in[0])
	}

	// Established player losing: k=.65, no win credit, rating clamped.
	g = newGame(t, 1, false, &in)
	g.Opp = 8
	g.Team = 1
	g.Score = [2]int{0, 10}
	g.finish(0, "test")
	r = g.Career[1]
	exp := 1 / (1 + math.Pow(10, (8-5.0)/3))
	if want := 5 + .65*(0-exp); math.Abs(r.R-want) > 1e-9 || r.N != 11 || r.W != 6 {
		t.Fatalf("doubles career = %+v, want R=%v N=11 W=6", r, want)
	}

	// Invalid records are reset on start.
	bad := [2]Record{{R: 9}, {R: 4, N: 1, W: 2}}
	g = newGame(t, 0, false, &bad)
	if g.Career != [2]Record{{R: 3}, {R: 3}} {
		t.Fatalf("invalid career not reset: %+v", g.Career)
	}
}

func TestPracticeIsolation(t *testing.T) {
	in := [2]Record{{R: 4, N: 2, W: 1, Best: 3}, {R: 5, N: 10, W: 6, Best: 9}}
	g := newGame(t, 0, true, &in)
	if g.Ranked {
		t.Fatal("practice game is ranked")
	}
	g.Score = [2]int{10, 0}
	g.Ball.Shots = 20
	g.finish(2, "test")
	if g.Phase != "over" || g.Career != in {
		t.Fatalf("practice changed career: phase=%q career=%+v", g.Phase, g.Career)
	}
	if g.Best != 20 || g.Rallies != 1 {
		t.Fatalf("session stats: best=%d rallies=%d", g.Best, g.Rallies)
	}
}

func TestShortLobCannotHangAboveCourt(t *testing.T) {
	g := newGame(t, 0, true, nil)
	g.Step(Input{Hit: true, AutoHit: true, Shot: "Lob", Aim: &Point{X: -5, Y: -.41}})
	for g.Phase == "ready" && g.Ball.age < 1 {
		g.Step(Input{AutoHit: true, Dt: .05, Shot: "Lob"})
	}
	if g.Ball.Shots != 1 {
		t.Fatal("lob serve never launched")
	}
	for range 60 {
		g.Step(Input{Dt: .05})
		if g.Phase == "between" {
			return
		}
	}
	t.Fatalf("short lob still live: %+v", g.Ball)
}

func TestSmashWindow(t *testing.T) {
	for _, tc := range []struct {
		height     float64
		shot       string
		hit, smash bool
	}{
		{8, "Smash", true, true}, {8, "Drive", false, false}, {9.5, "Smash", false, false}, {3, "Smash", true, false},
	} {
		g := live(t, 0)
		p := player(g, 0)
		p.Y = 10
		g.Ball = Ball{Point: p.Point, Z: tc.height, Shots: 4, Last: 2, Chaser: 0, vy: 15}
		g.Step(Input{})
		if g.CanSmash != (tc.height == 8) {
			t.Fatalf("cue at %v: %v", tc.height, g.CanSmash)
		}
		g.Step(Input{Dt: .01, Shot: tc.shot, Manual: true, Hit: true})
		if (g.Ball.Last == 0) != tc.hit || g.Ball.Smash != tc.smash {
			t.Fatalf("%+v: %+v", tc, g.Ball)
		}
		if tc.smash && (g.Ball.vz >= 0 || math.Hypot(g.Ball.vx, g.Ball.vy) < 85) {
			t.Fatalf("weak overhead %+v", g.Ball)
		}
	}
}
func TestSmashRespectsFaults(t *testing.T) {
	for _, tc := range []struct {
		shots int
		clear bool
		fault string
	}{
		{2, true, "Two-bounce fault"}, {4, false, "Kitchen volley"},
	} {
		g := live(t, 0)
		p := player(g, 0)
		p.Clear = tc.clear
		g.Ball = Ball{Point: p.Point, Z: 8, Shots: tc.shots, Last: 2}
		g.Step(Input{})
		if g.CanSmash {
			t.Fatal("illegal overhead cue")
		}
		g.strike(p, "Smash")
		if !strings.HasPrefix(g.Message, tc.fault) {
			t.Fatal(g.Message)
		}
	}
}

func TestAdvancedPlacement(t *testing.T) {
	for _, tc := range []struct {
		kind     string
		from, to Point
		shots    int
		bounced  bool
		want     string
	}{
		{"Dink", Point{6, 8}, Point{-8, -4}, 4, true, "Crosscourt dink"},
		{"Dink", Point{6, 8}, Point{8, -4}, 4, true, "Dink"},
		{"Dink", Point{6, 19}, Point{-8, -4}, 2, true, "Third-shot drop"},
		{"Drive", Point{11, 4}, Point{2, -14}, 4, false, "Erne"},
		{"Drive", Point{11, 4}, Point{2, -14}, 4, true, "Open rally"},
		{"Drive", Point{12, 6}, Point{-9, -16}, 4, true, "Open rally"},
	} {
		g := live(t, 0)
		p := player(g, 0)
		p.Point = tc.from
		g.Ball = Ball{Point: tc.from, Z: 2, Shots: tc.shots, Last: 2, Bounced: tc.bounced}
		g.Target = tc.to
		g.strike(p, tc.kind)
		if !strings.HasPrefix(g.Message, tc.want) || g.Ball.Tx != tc.to.X || g.Ball.Ty != tc.to.Y {
			t.Fatalf("%+v: %s", tc, g.Message)
		}
	}
}

func TestWideBounceToATP(t *testing.T) {
	for _, side := range []float64{-1, 1} {
		g := live(t, 0)
		// Crosscourt ball lands just inside the line and kicks out past the post.
		g.Ball = Ball{Point: Point{-8 * side, -8}, Z: 2.4, Shots: 4, Last: 2, vx: 17.8 * side, vy: 12, vz: 13.6, Tx: 9.8 * side, Ty: 4}
		player(g, 0).Point = Point{8 * side, 7.5}
		for i := 0; i < 154 && g.Phase == "live"; i++ {
			move := 0.
			if i >= 130 {
				move = side
			}
			g.tick(1.0/120, Input{Manual: true, DX: move})
		}
		if g.Phase != "live" || !g.Ball.Bounced || math.Abs(player(g, 0).X) <= 11 {
			t.Fatalf("setup failed: %+v", g.Ball)
		}
		g.Step(Input{Manual: true, Hit: true, Dt: .01, Shot: "Drive", Aim: &Point{9 * side, -19}})
		if !strings.HasPrefix(g.Message, "ATP") {
			t.Fatal(g.Message)
		}
		for i := 0; i < 60 && g.Ball.Y > 0; i++ {
			g.tick(1.0/120, Input{Manual: true})
		}
		if g.Phase != "live" || g.Ball.Y > 0 || math.Abs(g.Ball.X) <= 11 || g.Ball.Z >= 2.83 {
			t.Fatalf("expected low outside pass: %s %+v", g.Message, g.Ball)
		}
	}
}

func TestAutoHitAndDrop(t *testing.T) {
	g := live(t, 0)
	p := player(g, 0)
	p.Y = 18
	g.Ball = Ball{Point: Point{p.X, 17}, Z: 2, Shots: 2, Last: 2, age: .6, vy: 10, Ty: 19}
	in := Input{AutoHit: true, Manual: true, Dt: .01, Shot: "Drop", Aim: &Point{3, -18}}
	g.Step(in)
	if g.Ball.Shots != 2 || g.Phase != "live" {
		t.Fatal("auto hit volleyed the return")
	}
	g.Ball.Bounced = true
	g.Step(in)
	if g.Ball.Shots != 3 || g.Ball.Tx != 3 || g.Ball.Ty < -7 || g.Ball.Ty >= 0 || !strings.HasPrefix(g.Message, "Third-shot drop") || !p.advance {
		t.Fatalf("drop failed: %s %+v", g.Message, g.Ball)
	}
}
func TestRunAndAutoHitDefaults(t *testing.T) {
	g := newGame(t, 0, true, nil)
	for range 25 {
		g.Step(Input{Dt: .05})
	}
	if g.Phase != "ready" {
		t.Fatal("unexpected automatic serve")
	}
	p := player(g, 0)
	x := p.X
	g.footwork(p, Input{DX: 1}, .01)
	walk := p.X - x
	x = p.X
	g.footwork(p, Input{DX: 1, Run: true}, .01)
	if p.X-x <= walk {
		t.Fatal("run must be faster than walking")
	}
}

func TestAutoHitWideDink(t *testing.T) {
	for _, side := range []float64{-1, 1} {
		g := live(t, 0)
		g.Ball = Ball{Point: Point{-8 * side, -8}, Z: 2.4, Shots: 4, Last: 2, vx: 17.8 * side, vy: 12, vz: 13.6, Tx: 9.8 * side, Ty: 4}
		player(g, 0).Point = Point{8 * side, 6.5}
		in := Input{Manual: true, Run: true, AutoHit: true, Shot: "Drive", Dt: 1.0 / 60}
		for i := 0; i < 180 && g.Phase == "live" && g.Ball.Last == 2; i++ {
			if i >= 69 && math.Abs(player(g, 0).X) < 12 {
				in.DX = side
			} else {
				in.DX = 0
			}
			g.Step(in)
		}
		if !strings.HasPrefix(g.Message, "ATP") {
			t.Fatalf("expected ATP, got %s at %+v", g.Message, g.Ball)
		}
		for g.Ball.Y > 0 && g.Phase == "live" {
			g.Step(in)
		}
		if g.Phase != "live" || math.Abs(g.Ball.X) <= 11 || g.Ball.Z >= 2.83 {
			t.Fatalf("missed outside path: %+v", g.Ball)
		}
	}
}

func TestAutoATPRespectsPlacementAndReach(t *testing.T) {
	g := live(t, 0)
	p := player(g, 0)
	p.Point = Point{12, 6}
	g.Ball = Ball{Point: Point{10, 4}, Tx: 9.8, Ty: 4, Shots: 4, Bounced: true, Z: 1.2, vx: 10, vy: 6, vz: 7}
	g.Target = Point{-8, -18}
	if g.waitForATP(p, Input{Shot: "Drive", Aim: &g.Target}) || g.Target.X != -8 {
		t.Fatal("overrode crosscourt aim")
	}
	if g.waitForATP(p, Input{Shot: "Dink"}) {
		t.Fatal("overrode dink")
	}
	p.Y = 12
	if g.waitForATP(p, Input{Shot: "Drive"}) {
		t.Fatal("waited for an unreachable ball")
	}
	p.Y = 6
	g.Ball.vz = -9
	if g.waitForATP(p, Input{Shot: "Drive"}) {
		t.Fatal("waited beyond second bounce")
	}
}

func TestContactSounds(t *testing.T) {
	for _, tc := range []struct {
		ball Ball
		want string
	}{
		{Ball{Point: Point{0, -.01}, Z: 1, vy: 20, Shots: 3, Last: 2}, "net"},
		{Ball{Point: Point{0, 5}, Z: .01, vz: -10, Ty: 5, Shots: 3, Last: 2}, "bounce"},
	} {
		g := live(t, 0)
		g.Ball = tc.ball
		g.Step(Input{Dt: .005})
		if len(g.Sounds) != 1 || g.Sounds[0] != tc.want {
			t.Fatalf("expected %s, got %v", tc.want, g.Sounds)
		}
		g.Step(Input{Dt: .005})
		if len(g.Sounds) != 0 {
			t.Fatalf("replayed contact: %v", g.Sounds)
		}
	}
}

// A lob over a player at the kitchen line must be taken in front of them, not
// swung at from behind while chasing it.
func TestLobOverKitchenPlayer(t *testing.T) {
	for _, who := range []int{0, 2} {
		for _, ty := range []float64{13, 15, 17, 19, 21} {
			for _, tx := range []float64{-7, 0, 7} {
				g := live(t, 0)
				p := player(g, who)
				p.Point = Point{2, 8 * p.Sign}
				from, dest := Point{-2, -8 * p.Sign}, Point{tx, ty * p.Sign}
				dx, dy := dest.X-from.X, dest.Y-from.Y
				f := -from.Y / dy
				d := math.Min(1.85, math.Sqrt((13-2*(1-f))/(16*f*(1-f))))
				g.Ball = Ball{Point: from, Z: 2, vx: dx / d, vy: dy / d, vz: 16*d - 2/d, Tx: dest.X, Ty: dest.Y, Last: 2 - who, Shots: 4, Chaser: who, lob: true}
				behind := 0.
				for i := 0; i < 600 && g.Phase == "live" && g.Ball.Last != who; i++ {
					behind = (g.Ball.Y - p.Y) * p.Sign
					g.tick(1.0/120, Input{AutoHit: true, Run: true, Shot: "Drive"})
				}
				if g.Ball.Last != who || behind > 1.1 {
					t.Errorf("p%d lob(%v,%v): returned=%v behind=%.1f %s", who, tx, ty, g.Ball.Last == who, behind, g.Message)
				}
			}
		}
	}
}

func TestSwingCueAndWhiff(t *testing.T) {
	g := live(t, 0)
	p := player(g, 0)
	p.Y = 18
	g.Ball = Ball{Point: Point{p.X, 12}, Z: 3, Shots: 4, Last: 2, Chaser: 0, vy: 15}
	g.Step(Input{Manual: true})
	if !g.CanHit {
		t.Fatal("no cue for a ball arriving within the swing window")
	}
	g.Ball.X += 8 // passes well outside reach
	g.Step(Input{Manual: true, Hit: true, Dt: .01})
	if g.CanHit || g.Press <= 0 || g.Ball.Last != 2 {
		t.Fatalf("whiff: cue=%v press=%v ball=%+v", g.CanHit, g.Press, g.Ball)
	}
}

func TestDeadBallSettles(t *testing.T) {
	g := live(t, 0)
	g.Ball = Ball{Point: Point{0, -.01}, Z: 1, vy: 20, Shots: 3, Last: 2}
	g.Step(Input{Dt: .005})
	if g.Phase != "between" || g.Ball.Y >= 0 {
		t.Fatalf("net: phase=%q ball=%+v", g.Phase, g.Ball)
	}
	for range 100 {
		g.Step(Input{Dt: .05})
	}
	if g.Ball.Z > 0 || g.Ball.Y < -2 {
		t.Fatalf("ball did not drop at the net: %+v", g.Ball)
	}
}

// Manual movement is the default: the auto swing must not let a ball drift
// further behind a player who is not closing on it.
func TestManualLobContact(t *testing.T) {
	for _, delay := range []int{-1, 0, 60, 120} { // -1: never move
		for _, ty := range []float64{13, 15, 17, 19} {
			g := live(t, 0)
			p := player(g, 0)
			p.Point = Point{2, 8}
			from, dest := Point{-2, -8}, Point{0, ty}
			dx, dy := dest.X-from.X, dest.Y-from.Y
			f := -from.Y / dy
			d := math.Min(1.85, math.Sqrt((13-2*(1-f))/(16*f*(1-f))))
			g.Ball = Ball{Point: from, Z: 2, vx: dx / d, vy: dy / d, vz: 16*d - 2/d, Tx: dest.X, Ty: dest.Y, Last: 2, Shots: 4, Chaser: 0, lob: true}
			behind := 0.
			for i := 0; i < 600 && g.Phase == "live" && g.Ball.Last == 2; i++ {
				in := Input{AutoHit: true, Run: true, Manual: true, Shot: "Drive"}
				if delay >= 0 && i >= delay && g.Ball.Y > p.Y {
					in.DY = 1
				}
				behind = g.Ball.Y - p.Y
				g.tick(1.0/120, in)
			}
			t.Logf("delay=%d lob=%v returned=%v behind=%.1f", delay, ty, g.Ball.Last == 0, behind)
			if g.Ball.Last == 0 && behind > 2 {
				t.Errorf("delay=%d lob=%v: swung %.1f ft behind", delay, ty, behind)
			}
		}
	}
}

func TestDeadBallKeepsFalling(t *testing.T) {
	for _, tc := range []struct {
		ball Ball
		want string
	}{
		{Ball{Point: Point{0, 10}, Z: .01, vz: -10, vy: 8, Bounced: true, Shots: 3, Last: 2}, "Double bounce"},
		{Ball{Point: Point{14, 10}, Z: .01, vz: -20, vy: 8, Tx: 14, Ty: 10, Shots: 3, Last: 2}, "Out"},
	} {
		g := live(t, 0)
		player(g, 0).Point = Point{-9, 24}
		g.Ball = tc.ball
		g.Step(Input{Manual: true, Dt: .005})
		at := g.Ball.Y
		g.Step(Input{Manual: true, Dt: .05})
		if !strings.HasPrefix(g.Message, tc.want) || g.Ball.Y <= at || g.Ball.Z <= 0 {
			t.Fatalf("%s: message=%q ball froze: %+v", tc.want, g.Message, g.Ball)
		}
	}
}
