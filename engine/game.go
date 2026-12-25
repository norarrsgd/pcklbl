package engine

import (
	"fmt"
	"math"
	"math/rand/v2"
)

type Record struct {
	R          float64
	N, W, Best int
}
type Point struct{ X, Y float64 }
type Player struct {
	Point
	I, Team     int
	Sign, Swing float64
	Clear       bool
	advance     bool
	momentum    float64
}
type Ball struct {
	Point
	Z, Tx, Ty           float64
	Last, Shots, Chaser int
	Bounced             bool
	vx, vy, vz, age     float64
}
type Game struct {
	Career                 [2]Record
	Mode                   int
	Ranked                 bool
	Opp, Before            float64
	Rival, Phase, Message  string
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
	swing                  float64
}
type Input struct {
	Start       bool
	Mode        int
	Practice    bool
	Career      *[2]Record
	Hit, Manual bool
	Shot        string
	Aim         *Point
	DX, DY, Dt  float64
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
	}
	mode := in.Mode & 1
	rank := career[mode]
	names := [...]string{"Mika", "Rafa", "Jules", "Kai", "Inez", "Ari", "Remy", "Tess"}
	*g = Game{Career: career, Mode: mode, Ranked: !in.Practice, second: mode == 1, Before: rank.R, Opp: clamp(rank.R+noise()*.24, 2, 8), Rival: names[rank.N%len(names)]}
	g.ready()
}
func (g *Game) ready() {
	g.Phase = "ready"
	g.swing = 0
	t := g.Team
	if g.Mode == 0 {
		g.box = g.Score[t] % 2
	}
	g.Side = float64((1 - 2*g.box) * (1 - 2*t))
	g.Server = 2*t + (g.right[t] ^ g.box)
	g.Receiver = 2*(1-t) + (g.right[1-t] ^ g.box)
	g.Message = fmt.Sprintf("%d–%d", g.Score[t], g.Score[1-t])
	if g.Mode == 1 {
		if g.second {
			g.Message += "–2"
		} else {
			g.Message += "–1"
		}
	}
	g.Message += " · " + []string{"You serve", "Partner serves", g.Rival + " serves", "Opponent serves"}[g.Server]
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
	win := 1 - who/2
	result := g.award(win)
	g.Rallies++
	g.Best = max(g.Best, g.Ball.Shots)
	if who == 0 {
		g.Faults++
	}
	g.Phase = "between"
	g.Message = reason + " · " + result + " · " + []string{"Your rally", "Opponent’s rally"}[win]
	if result != "Game" {
		return
	}
	g.Phase = "over"
	if !g.Ranked {
		return
	}
	r := &g.Career[g.Mode]
	expected := 1 / (1 + math.Pow(10, (g.Opp-r.R)/3))
	k := .65
	if r.N < 5 {
		k = 2.4
	}
	r.R = clamp(r.R+k*(float64(g.Score[0])/float64(g.Score[0]+g.Score[1])-expected), 2, 8)
	r.N++
	r.W += 1 - win
	r.Best = max(r.Best, g.Best)
}
func (g *Game) Step(in Input) {
	if in.Start || g.Phase == "" {
		g.start(in)
		in.Aim = nil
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
		if in.Shot == "Soft" {
			g.Target.Y = -5
		}
	}
	if in.Aim != nil && in.Aim.Y <= -.4 && in.Aim.Y >= -25 && math.Abs(in.Aim.X) <= 20 {
		g.Target = *in.Aim
	}
	if in.Hit {
		switch g.Phase {
		case "ready":
			g.Phase = "live"
			for i, p := range g.Players {
				if p.I == g.Server {
					g.strike(&g.Players[i], in.Shot)
					break
				}
			}
		case "live":
			g.swing = .48
		}
	}
	for left := min(in.Dt, .05) * .77; left > 0 && g.Phase == "live"; left -= 1.0 / 120 {
		g.tick(min(left, 1.0/120), in)
	}
}
