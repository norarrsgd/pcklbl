package engine

import (
	"math"
	"pcklbl/rules"
	"reflect"
	"slices"
	"strings"
	"testing"
)

var frameRates = []float64{20, 30, 60, 120, 144, 240}

func near(a, b Ball, tolerance float64) bool {
	return math.Abs(a.X-b.X) <= tolerance && math.Abs(a.Y-b.Y) <= tolerance && math.Abs(a.Z-b.Z) <= tolerance
}

func TestBounceIndependentOfStep(t *testing.T) {
	start := Ball{Point: Point{3, 2}, Z: 4, vx: 20, vy: 60, vz: -12}
	flight := func(steps int) Ball {
		b := start
		for range steps {
			if b.fly(.4 / float64(steps)) {
				b.bounce()
			}
		}
		return b
	}
	want := flight(4000)
	for _, steps := range []int{7, 12, 24, 96} {
		if got := flight(steps); !got.Bounced || !near(got, want, 1e-6) {
			t.Errorf("%d steps: %+v, want %+v", steps, got, want)
		}
	}
}

// The same ball must fly, clip the tape, bounce and die alike at any frame rate.
func TestFlightAcrossFrameRates(t *testing.T) {
	for name, ball := range map[string]Ball{
		"net":    {Point: Point{0, -6}, Z: 2, vy: 80, vz: 1, Ty: 15},
		"tape":   {Point: Point{0, -6}, Z: rules.NetHeight(0) + .06 + 16*.075*.075, vy: 80, Ty: 15},
		"bounce": {Point: Point{0, 4}, Z: 5, vy: 40, vz: -30, Ty: 10},
		"out":    {Point: Point{0, 14}, Z: 3, vy: 70, vz: -8, Ty: 31},
	} {
		var want Ball
		var message string
		for i, fps := range frameRates {
			g := live(t, 0)
			player(g, 0).Point = Point{-9, 24}
			ball.Shots, ball.Last = 4, 2
			g.Ball = ball
			for range int(fps / 2) { // a whole number of frames at every rate
				g.Step(Input{Manual: true, Dt: 1 / fps})
			}
			if i == 0 {
				want, message = g.Ball, g.Message
			}
			tolerance := 1e-6
			if name == "net" {
				tolerance = .05 // the dead ball starts to drop at the end of the step
			}
			if !near(g.Ball, want, tolerance) || g.Message != message {
				t.Errorf("%s at %v fps: %q %+v, want %q %+v", name, fps, g.Message, g.Ball, message, want)
			}
		}
	}
}

func TestContactAcrossFrameRates(t *testing.T) {
	for _, in := range []Input{{AutoHit: true}, {Hit: true}} {
		lo, hi := math.Inf(1), math.Inf(-1)
		for _, fps := range frameRates {
			g := live(t, 0)
			p := player(g, 0)
			p.Point = Point{0, 16}
			g.Ball = Ball{Point: Point{0, -6}, Z: 5, Last: 2, Shots: 4, vy: 85, vz: -1, Ty: 20}
			press := in
			press.Manual, press.Shot, press.Dt = true, "Drive", 1/fps
			for i := 0; i < int(fps) && g.Ball.Last == 2 && g.Phase == "live"; i++ {
				g.Step(press)
				press.Hit = false
			}
			if g.Ball.Last != 0 {
				t.Fatalf("%v fps: no contact: %s", fps, g.Message)
			}
			lo, hi = min(lo, p.HitY), max(hi, p.HitY)
		}
		if hi-lo > 85*maxTick+1e-9 {
			t.Errorf("auto=%v: contact depth varies by %.2f ft", in.AutoHit, hi-lo)
		}
	}
}

// The cue promises that a press on this frame hits legally, whatever comes first:
// the net, the bounce, the kitchen line or the end of the swing.
func TestCueMatchesPress(t *testing.T) {
	const window = swingWindow - 4*maxTick
	cued, dark := 0, 0
	for _, mode := range []int{0, 1} {
		for _, manual := range []bool{false, true} {
			for _, shots := range []int{1, 2, 4} {
				for _, py := range []float64{1.4, 6, 8, 14, 21} {
					for _, y := range []float64{-9, -2, .3, 5, 12} {
						for _, vy := range []float64{14, 40, 80} {
							for _, vz := range []float64{-14, 0, 12} {
								for _, bounced := range []bool{false, true} {
									if bounced && y < 0 {
										continue
									}
									g := live(t, mode)
									p := player(g, 0)
									p.Point = Point{-4, py}
									p.stance(0)
									g.Receiver = 0
									b := Ball{Point: Point{-3, y}, Z: 4, Last: 2, Shots: shots, Bounced: bounced, vy: vy, vz: vz}
									fall := (vz + math.Sqrt(vz*vz+64*b.Z)) / 32
									b.Tx, b.Ty = b.X, b.Y+vy*fall
									g.Ball = b
									in := Input{Manual: manual, Shot: "Drive"}
									g.Step(in)
									cue := g.CanHit
									// Step exactly as the rehearsal does.
									in.Hit, in.Dt = true, maxTick/.77
									age := 0.
									for g.Phase == "live" && g.Ball.Last == 2 && age < swingWindow {
										g.Step(in)
										in.Hit = false
										age += maxTick
									}
									hit := g.Ball.Last == 0 && g.Phase == "live"
									if cue {
										cued++
									} else {
										dark++
									}
									// A press in the last moments may land without a cue.
									if cue != hit && (cue || age < window-maxTick) {
										t.Errorf("mode %d manual %v player %v ball %+v: cue %v, hit %v after %.3f: %s", mode, manual, py, b, cue, hit, age, g.Message)
									}
								}
							}
						}
					}
				}
			}
		}
	}
	if cued < 100 || dark < 100 {
		t.Fatalf("grid is one-sided: %d cued, %d dark", cued, dark)
	}
}

func TestCueRespectsNetAndFaults(t *testing.T) {
	for name, tc := range map[string]struct {
		y    float64
		ball Ball
		cue  bool
	}{
		"clears the net": {5, Ball{Point: Point{-5, -4}, Z: 4, vy: 30, Shots: 4, Ty: 12}, false}, // from the kitchen
		"over the line":  {9, Ball{Point: Point{-5, -4}, Z: 4, vy: 30, Shots: 4, Ty: 12}, true},
		"into the net":   {9, Ball{Point: Point{-5, -4}, Z: 2, vy: 30, Shots: 4, Ty: 6}, false},
		"return volley":  {9, Ball{Point: Point{-5, 3}, Z: 3, vy: 20, Shots: 2, Ty: 12}, false},
	} {
		g := live(t, 0)
		p := player(g, 0)
		p.Point = Point{-5, tc.y}
		p.stance(0)
		tc.ball.Last = 2
		g.Ball = tc.ball
		g.Step(Input{Manual: true, Shot: "Drive"})
		if g.CanHit != tc.cue {
			t.Errorf("%s: cue %v, want %v", name, g.CanHit, tc.cue)
		}
	}
}

// A press while the ball is in reach counts even if it leaves during the frame.
func TestPressMeetsVisibleBall(t *testing.T) {
	for _, ball := range []Ball{
		{Point: Point{0, 15}, Z: .3, vz: -15, vy: 5, Bounced: true},  // about to bounce twice
		{Point: Point{0, 18.2}, Z: 3, vy: 60, Bounced: true, Ty: 12}, // passing out of reach
	} {
		g := live(t, 0)
		p := player(g, 0)
		p.Point = Point{0, 15}
		ball.Shots, ball.Last = 4, 2
		g.Ball = ball
		in := Input{Manual: true, Shot: "Drive"}
		g.Step(in)
		if !g.CanHit {
			t.Fatalf("no cue: %+v", ball)
		}
		in.Hit, in.Dt = true, .05
		g.Step(in)
		if g.Phase != "live" || g.Ball.Last != 0 {
			t.Errorf("late press missed: %s %+v", g.Message, g.Ball)
		}
	}
}

func TestBufferedPressWaitsForBall(t *testing.T) {
	for _, fps := range frameRates {
		g := live(t, 0)
		player(g, 0).Point = Point{0, 18}
		g.Ball = Ball{Point: Point{0, 4}, Z: 4, Last: 2, Shots: 4, vy: 32, vz: 2, Ty: 21}
		in := Input{Manual: true, Hit: true, Shot: "Drive", Dt: 1 / fps}
		g.Step(in)
		if g.Ball.Last != 2 || g.Press <= 0 {
			t.Fatalf("%v fps: early press was not buffered", fps)
		}
		in.Hit = false
		for range int(fps) {
			if g.Ball.Last == 0 {
				break
			}
			g.Step(in)
		}
		if g.Ball.Last != 0 || g.Press != 0 {
			t.Errorf("%v fps: buffered press missed: %s", fps, g.Message)
		}
	}
}

func TestRehearsalLeavesGameAlone(t *testing.T) {
	for _, ball := range []Ball{
		{Point: Point{0, -3}, Z: 1, vy: 30},                 // into the net
		{Point: Point{8, 12}, Z: 1, vy: 10, Tx: 12, Ty: 14}, // lands out
		{Point: Point{0, 12}, Z: 3, vy: 10, Ty: 16},
	} {
		g := live(t, 1)
		g.Ranked = true
		g.Score = [2]int{10, 10}
		ball.Shots, ball.Last = 4, 2
		g.Ball = ball
		in := Input{Manual: true, DX: 1, Shot: "Drive"}
		g.reachable(in) // sizes the sound buffer
		before := *g
		before.Players = slices.Clone(g.Players)
		if allocs := testing.AllocsPerRun(20, func() { g.reachable(in) }); allocs != 0 {
			t.Errorf("rehearsal allocates %v times", allocs)
		}
		if !reflect.DeepEqual(*g, before) {
			t.Errorf("rehearsal changed the game:\n%+v\n%+v", *g, before)
		}
		if strings.Contains(g.Message, "Net") || len(g.Sounds) != 0 {
			t.Errorf("rehearsal leaked %q %v", g.Message, g.Sounds)
		}
	}
}
