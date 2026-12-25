package engine

import (
	"fmt"
	"math"
	"math/rand/v2"
	"pcklbl/rating"
	"pcklbl/rules"
)

type Record = rating.Record
type Point struct{ X, Y float64 }
type Player struct {
	Point
	I, Team     int
	Sign, Swing float64
	Clear       bool
	// Contact point of the latest swing, relative to the player, for the renderer.
	HitX, HitY, HitZ    float64
	advance             bool
	Feet                [2]rules.Foot
	Lift, ServeWrist    float64
	velocity            Point
	stride, air         float64
	inKitchen, momentum bool
	planted             [2]bool
	reach               float64
	ramp                float64
}
type Ball struct {
	Point
	Smash               bool
	Z, Tx, Ty           float64
	Last, Shots, Chaser int
	Bounced             bool
	lob                 bool
	vx, vy, vz, age     float64
}
type Game struct {
	Story                           *Story `json:",omitempty"`
	CanSmash                        bool
	Released, DropServe, ServeReady bool
	serveTarget                     Point
	pendingLoser                    int
	pendingReason                   string
	// CanHit: a swing pressed now would reach the ball. Press: seconds left on that swing.
	CanHit                 bool
	Press                  float64
	Career                 [2]Record
	Mode                   int
	Ranked                 bool
	Opp, Before            float64
	Names                  [4]string
	Phase, Message         string
	Sounds                 []string `json:",omitempty"`
	Score                  [2]int
	Team, Server, Receiver int
	Side                   float64
	right                  [2]int
	second                 bool
	box                    int
	Players                []Player
	Ball                   Ball
	Target                 Point
	Best, Rallies, Faults  int
	wait                   float64
	rehearsing             bool // simulating ahead for CanHit: nothing is scored
}
type Input struct {
	Story                        *Story
	Start                        bool
	Mode                         int
	Practice                     bool
	Career                       *[2]Record
	ResetRatings                 bool
	Hit, Manual, DropServe, Jump bool
	AutoHit, Run                 bool
	Shot                         string
	Aim                          *Point
	DX, DY, Dt                   float64
}

func noise() float64                { return rand.Float64()*2 - 1 }
func clamp(v, l, h float64) float64 { return max(l, min(v, h)) }
func (g *Game) start(in Input) {
	career := g.Career
	if in.Career != nil {
		career = *in.Career
	}
	for i, r := range career {
		if r.R < 2 || r.R > 8 || r.N < 0 || r.W < 0 || r.W > r.N || r.Best < 0 {
			career[i] = Record{R: 3}
		}
		if in.ResetRatings {
			career[i].R = 3
			career[i].ResetAt = career[i].N
		} else if r.ResetAt < 0 || r.ResetAt > r.N {
			career[i].ResetAt = 0
		}
	}
	mode := in.Mode & 1
	rank := career[mode]
	names := [...]string{"Mika", "Rafa", "Jules", "Kai", "Inez", "Ari", "Remy", "Tess"}
	i := rank.N % len(names)
	*g = Game{Career: career, Mode: mode, Ranked: !in.Practice, second: mode == 1, Before: rank.R, Opp: clamp(rank.R+noise()*.24, 2, 8),
		Names: [4]string{"You", names[(i+2)%len(names)], names[i], names[(i+1)%len(names)]}}
	if in.Story != nil {
		g.startStory(*in.Story)
	}
	g.ready()
}
func (g *Game) ready() {
	g.Phase = "ready"
	g.Released, g.ServeReady, g.DropServe = false, false, false
	g.Press = 0
	t := g.Team
	if g.Mode == 0 {
		g.box = g.Score[t] % 2
	}
	g.Side = float64((1 - 2*g.box) * (1 - 2*t))
	g.Server = 2*t + g.Mode*(g.right[t]^g.box)
	g.Receiver = 2*(1-t) + g.Mode*(g.right[1-t]^g.box)
	g.Message = fmt.Sprintf("%d–%d", g.Score[t], g.Score[1-t])
	if g.Mode == 1 {
		if g.second {
			g.Message += "–2"
		} else {
			g.Message += "–1"
		}
	}
	g.Message += " · " + g.Names[g.Server] + " serve"
	if g.Server != 0 {
		g.Message += "s"
	}
	g.Players = nil
	for i := 0; i < 4; i++ {
		if g.Mode == 0 && i%2 == 1 {
			continue
		}
		team := i / 2
		p := Player{I: i, Team: team, Sign: float64(1 - 2*team), Clear: true}
		p.X = g.Side * 5
		if team != t {
			p.X *= -1
		}
		if i != g.Server && i != g.Receiver {
			p.X *= -1
		}
		switch {
		case i == g.Server:
			p.Y = 23.5
		case i == g.Receiver:
			p.Y = 21
		case team == t:
			p.Y = 22
		default:
			p.Y = 8.4
			p.advance = true
		}
		p.Y *= p.Sign
		p.stance(0)
		if i == g.Server {
			g.Ball = Ball{Point: p.Point, Z: 2.1}
		}
		g.Players = append(g.Players, p)
	}
}
func (g *Game) award(win int) string {
	if g.Team == win {
		g.Score[win]++
		if g.Mode == 1 {
			g.right[win] ^= 1
			g.box ^= 1
		}
		if g.Score[win] >= 11 && g.Score[win]-g.Score[1-win] >= 2 {
			return "Game"
		}
		return "Point"
	}
	if g.Mode == 1 && !g.second {
		g.second = true
		g.box ^= 1
		return "Second server"
	}
	g.Team = win
	g.box = 0
	g.second = false
	return "Side out"
}
func (g *Game) finish(who int, reason string) {
	for _, p := range g.Players {
		if p.momentum && p.Team != who/2 {
			g.pendingLoser, g.pendingReason = who, reason
			g.CanHit, g.CanSmash = false, false
			g.Phase, g.Message = "settling", "Checking volley momentum…"
			return
		}
	}
	g.score(who, reason)
}
func (g *Game) score(who int, reason string) {
	if g.rehearsing {
		g.Phase = "between"
		return
	}
	win := 1 - who/2
	result := g.award(win)
	g.Rallies++
	g.Best = max(g.Best, g.Ball.Shots)
	if who == 0 {
		g.Faults++
	}
	g.Phase = "between"
	g.CanHit, g.CanSmash = false, false
	g.Released, g.ServeReady = false, false
	g.Message = reason + " · " + result + " · " + []string{"Your rally", "Opponent’s rally"}[win]
	if result != "Game" {
		return
	}
	g.Phase = "over"
	if !g.Ranked {
		return
	}
	g.Career[g.Mode].Complete(g.Opp, g.Score, g.Best)
}
func (g *Game) Step(in Input) {
	g.Sounds = g.Sounds[:0]
	if in.Start || g.Phase == "" {
		g.start(in)
		in.Aim = nil
	}
	if g.Phase == "settling" {
		for left := clamp(in.Dt, 0, .05) * .77; left > 0 && g.Phase == "settling"; left -= 1.0 / 120 {
			g.settle(min(left, 1.0/120))
		}
		return
	}
	if !g.Released && in.AutoHit && !in.Hit && (g.Phase == "between" || g.Phase == "ready") {
		g.wait += clamp(in.Dt, 0, .05)
		if g.wait >= 1 {
			in.Hit = true
		}
	}
	if !in.AutoHit || in.Hit {
		g.wait = 0
	}
	if in.Hit && g.Phase == "between" {
		g.ready()
		in.Hit = false
		in.Aim = nil
	}
	g.Target = Point{-5 * g.Side, -16}
	if g.Ball.Shots > 0 {
		g.Target.X = 6
		if g.Players[1+g.Mode].X > 0 {
			g.Target.X = -6
		}
		if in.Shot == "Dink" {
			g.Target.Y = -5
		}
	}
	if in.Aim != nil && in.Aim.Y <= -.4 && in.Aim.Y >= -25 && math.Abs(in.Aim.X) <= 20 {
		g.Target = *in.Aim
	}
	if in.Shot == "Drop" && g.Ball.Shots > 0 {
		g.Target.Y = -4.5
		if in.Aim != nil {
			g.Target.Y = clamp(in.Aim.Y, -6.8, -2)
		}
	}
	if g.Phase == "ready" {
		g.serve(in)
	} else if g.Phase == "live" {
		if in.Jump {
			g.Players[0].leap(in)
		}
		if in.Hit {
			// Judge the press against the ball the player saw, before it moves on.
			g.Press = swingWindow
			g.meet(&g.Players[0], in)
		}
	}
	// Equal steps keep contact timing alike at every frame rate.
	left := clamp(in.Dt, 0, .05) * .77
	for steps := math.Ceil(left/maxTick - 1e-9); steps > 0 && g.Phase == "live"; steps-- {
		dt := left / steps
		g.tick(dt, in)
		left -= dt
	}
	if g.Phase == "between" || g.Phase == "over" {
		g.coast(left)
	}
	b := g.Ball
	p := g.Players[0]
	g.CanSmash = g.Phase == "live" && b.Last >= 2 && b.paddleFault(&p) == "" && b.overhead() &&
		math.Hypot(p.X-b.X, p.Y-b.Y) <= reach && rules.Contact(b.Shots, 0, g.Receiver, b.Bounced, p.Clear && !g.touchingKitchen(&p)) == ""
	g.CanHit = g.Phase == "live" && g.reachable(in)
}
