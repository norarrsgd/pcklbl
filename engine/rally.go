package engine

import (
	"fmt"
	"math"
	"math/rand/v2"
)

func (g *Game) skill(p *Player) float64 {
	r := g.Opp
	if p.I == 1 {
		r = g.Before
	}
	return (r - 2) / 6
}
func (g *Game) cpu(p *Player) (Point, string) {
	skill := g.skill(p)
	spread := (1-skill)*2.6 + .4
	kind := "Drive"
	x := -5 * g.Side
	if g.Ball.Shots > 0 {
		if g.Ball.Shots > 1 && g.Ball.Z < 3.3 && rand.Float64() < .25+skill*.55 {
			kind = "Soft"
		}
		near := true
		for _, q := range g.Players {
			if q.Team != p.Team && math.Abs(q.Y) >= 10 {
				near = false
			}
		}
		if near && rand.Float64() < .14 {
			kind = "Lob"
		}
		x = 5 + skill*3
		if g.Players[(1-p.Team)*(1+g.Mode)].X > 0 {
			x = -x
		}
		if rand.Float64() > .5+skill*.4 {
			x = -x
		}
	}
	y := 17.0
	if kind == "Soft" {
		y = 5
	}
	return Point{x + noise()*spread, -p.Sign * (y + noise()*spread*1.8)}, kind
}
func (g *Game) strike(p *Player, kind string) {
	b := &g.Ball
	serve := b.Shots == 0
	if !serve {
		if b.Shots == 1 && p.I != g.Receiver {
			g.finish(p.I, "Wrong receiver")
			return
		}
		if !b.Bounced {
			if b.Shots < 3 {
				g.finish(p.I, "Two-bounce fault")
				return
			}
			if !p.Clear {
				g.finish(p.I, "Kitchen volley")
				return
			}
			p.momentum = .38
		}
	}
	dest := g.Target
	if p.I != 0 {
		dest, kind = g.cpu(p)
	}
	dx, dy := dest.X-b.X, dest.Y-b.Y
	fraction := -b.Y / dy
	clearance := 3.65
	if kind == "Lob" {
		clearance = 13
	} else if kind == "Soft" {
		clearance = 4.1
	}
	if p.I != 0 {
		clearance += noise() * (1 - g.skill(p)) * 1.05
	}
	// Solve the ballistic arc in feet with gravity 32 ft/s².
	t := max(math.Hypot(dx, dy)/62, .32, math.Sqrt(max(0, (clearance-b.Z*(1-fraction))/(16*fraction*(1-fraction)))))
	*b = Ball{Point: b.Point, Z: b.Z, vx: dx / t, vy: dy / t, vz: 16*t - b.Z/t, Tx: dest.X, Ty: dest.Y, Last: p.I, Shots: b.Shots + 1}
	b.Chaser = g.Receiver
	if b.Shots > 1 {
		best := math.Inf(1)
		for _, q := range g.Players {
			if q.Team != p.Team {
				if d := math.Hypot(q.X-dest.X, q.Y-dest.Y); d < best {
					best = d
					b.Chaser = q.I
				}
			}
		}
	}
	p.Swing = .25
	p.advance = !serve && (g.Mode == 1 || kind == "Soft" || math.Abs(p.Y) < 13)
	g.swing = 0
	g.Message = "Let it bounce · Serve"
	if b.Shots == 2 {
		g.Message = "Let it bounce · Return"
	} else if b.Shots > 2 {
		g.Message = fmt.Sprintf("Open rally · %d shots", b.Shots)
	}
}
func (b Ball) landing(side float64) string {
	if math.Abs(b.Tx) > 10 || math.Abs(b.Ty) > 22 {
		return "Out"
	}
	if b.Shots == 1 {
		if math.Abs(b.Ty) <= 7 {
			return "Short serve"
		}
		if b.Tx*side > 0 {
			return "Wrong service box"
		}
	}
	return ""
}
func (p *Player) move(x, y, speed, dt float64) {
	k := min(1, speed*dt/math.Hypot(x-p.X, y-p.Y))
	p.X = clamp(p.X+(x-p.X)*k, -15, 15)
	p.Y = p.Sign * clamp((p.Y+(y-p.Y)*k)*p.Sign, .45, 27)
}
func (g *Game) footwork(p *Player, in Input, dt float64) {
	b := &g.Ball
	if p.I == 0 && (in.Manual || in.DX != 0 || in.DY != 0) {
		p.move(p.X+in.DX, p.Y+in.DY, 23, dt)
		return
	}
	if p.I != b.Chaser {
		if b.age > .14 {
			x, y := 0., 20.
			if g.Mode == 1 {
				x = math.Copysign(4, p.X)
			}
			if p.advance {
				y = 8.3
			}
			p.move(x, p.Sign*y, 15, dt)
		}
		return
	}
	delay, speed := .26-.22*g.skill(p), 12+13*g.skill(p)
	if p.I == 0 {
		delay = .06
		speed = 23
	}
	if b.age <= delay {
		return
	}
	x, y := b.Tx+b.vx*.07, math.Abs(b.Ty)+2
	if b.Bounced && p.I == 0 {
		x = b.X
		y = max(1, b.Y*p.Sign+1)
	} else if b.Shots > 2 && !b.Bounced && math.Abs(p.Y) < min(math.Abs(b.Ty), 15) {
		y = max(8, math.Abs(p.Y))
		x = b.X + (p.Sign*y-b.Y)*b.vx/b.vy
	}
	p.move(x, p.Sign*y, speed, dt)
}
func (g *Game) tick(dt float64, in Input) {
	b := &g.Ball
	b.age += dt
	g.swing -= dt
	old := b.Y
	b.X += b.vx * dt
	b.Y += b.vy * dt
	b.Z += b.vz*dt - 16*dt*dt
	b.vz -= 32 * dt
	if old*b.Y <= 0 && math.Abs(b.X) <= 11 && b.Z < 2.83+math.Abs(b.X)*.017 {
		g.finish(b.Last, "Net")
		return
	}
	if b.Z <= 0 {
		if b.Bounced {
			g.finish(b.Chaser, "Double bounce")
			return
		}
		if fault := b.landing(g.Side); fault != "" {
			g.finish(b.Last, fault)
			return
		}
		b.Bounced = true
		b.Z = 0
		b.vz *= -.65
		b.vx *= .57
		b.vy *= .57
	}
	for i := range g.Players {
		p := &g.Players[i]
		p.Swing = max(0, p.Swing-dt)
		g.footwork(p, in, dt)
		p.Clear = math.Abs(p.Y) > 7.4 || math.Abs(p.X) > 10.4
		if !p.Clear && p.momentum > 0 {
			g.finish(p.I, "Momentum into kitchen")
			return
		}
		p.momentum -= dt
		if p.Team == b.Last/2 || b.Y*p.Sign <= .12 {
			continue
		}
		reach := math.Hypot(p.X-b.X, p.Y-b.Y)
		if reach < .52 && (in.Manual || in.DX != 0 || in.DY != 0) && b.Z < 5.5 && b.Z > 1.2 && p.I == 0 && g.swing <= 0 {
			g.finish(0, "Body hit")
			return
		}
		if reach > 3.35 || b.Z > 6.7 || b.Z < .24 {
			continue
		}
		if p.I != 0 {
			if p.I != b.Chaser || (!b.Bounced && (b.Shots < 3 || !p.Clear || b.landing(g.Side) != "")) || b.age < .14 || b.Bounced && b.Z < 1 && b.vz > 0 {
				continue
			}
		} else if g.swing <= 0 || !b.Bounced && b.Shots < 3 && !in.Manual {
			continue
		}
		g.strike(p, in.Shot)
		return
	}
}
