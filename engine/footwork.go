package engine

import (
	"math"
	"pcklbl/rules"
)

const (
	jumpTime = .42
	braking  = 85 // feet per second squared
)

// After a kitchen touch, each shoe must plant outside before another volley.
func (p *Player) plant() {
	p.inKitchen = false
	for _, foot := range p.Feet {
		if foot.Kitchen() {
			p.inKitchen = true
			p.planted = [2]bool{}
			p.Clear = false
			return
		}
	}
	for i, foot := range p.Feet {
		if foot.Down {
			p.planted[i] = true
		}
	}
	p.Clear = p.planted[0] && p.planted[1]
}

func (p *Player) stance(distance float64) {
	p.stride += distance * 1.3
	for i, side := range []float64{-1, 1} {
		step := 0.
		if distance > 0 {
			step = math.Sin(p.stride) * side
		}
		p.Feet[i] = rules.Foot{X: p.X + side*.52, Y: p.Y + .34*step, Down: p.air == 0 && step <= .3}
	}
	p.plant()
}

func (p *Player) leap(in Input) {
	speed := math.Hypot(in.DX, in.DY)
	if p.air > 0 {
		return
	}
	if speed == 0 {
		// Touch users can jump toward the nearer sideline without a keyboard.
		in.DX, in.DY = math.Copysign(1, p.X), -1
		speed = math.Sqrt2
	}
	p.velocity = Point{in.DX * 16 / speed, in.DY * 16 / speed}
	p.air = jumpTime
	p.stance(0)
}

func (p *Player) glide(dt float64) {
	if p.air > 0 {
		p.air = max(0, p.air-dt)
		p.Lift = 16 * p.air * (jumpTime - p.air)
	} else {
		speed := math.Hypot(p.velocity.X, p.velocity.Y)
		if speed == 0 {
			return
		}
		factor := max(0, 1-braking*dt/speed)
		p.velocity.X *= factor
		p.velocity.Y *= factor
	}
	p.X = clamp(p.X+p.velocity.X*dt, -15, 15)
	p.Y = p.Sign * clamp(p.Y*p.Sign+p.velocity.Y*p.Sign*dt, .45, 27)
}

func (p *Player) towardKitchen() bool {
	return math.Abs(p.Y) > 7 && p.Y*p.velocity.Y < 0 || math.Abs(p.X) > 10 && p.X*p.velocity.X < 0
}

func (g *Game) touchingKitchen(p *Player) bool {
	if p.inKitchen {
		return true
	}
	for i := range g.Players {
		q := &g.Players[i]
		if q.Team == p.Team && q.I != p.I && q.inKitchen && math.Hypot(q.X-p.X, q.Y-p.Y) <= 1.3 {
			return true
		}
	}
	return false
}

func (g *Game) advancePlayers(dt float64, in Input, dead bool) int {
	if g.Story != nil {
		in.Manual = true
	}
	for i := range g.Players {
		p := &g.Players[i]
		if !dead {
			p.Swing = max(0, p.Swing-dt)
		}
		if p.Swing == 0 {
			p.ServeWrist = 0
		}
		before := p.Point
		steering := p.I == 0 && (in.DX != 0 || in.DY != 0)
		if p.air > 0 || p.momentum && (dead || !steering) {
			p.glide(dt)
		} else if !dead {
			if steering && g.Story != nil && g.Story.Reflexes {
				p.ramp = max(.5, p.ramp)
			}
			g.footwork(p, in, dt)
			p.velocity = Point{(p.X - before.X) / dt, (p.Y - before.Y) / dt}
		}
		p.stance(math.Hypot(p.X-before.X, p.Y-before.Y))
	}
	for i := range g.Players {
		p := &g.Players[i]
		if p.momentum {
			if g.touchingKitchen(p) {
				return p.I
			}
			if p.air == 0 && !p.towardKitchen() {
				p.momentum = false
			}
		}
	}
	return -1
}

// Keep the rally provisional while a volleyer is still landing or braking.
func (g *Game) settle(dt float64) {
	g.coast(dt)
	if who := g.advancePlayers(dt, Input{}, true); who >= 0 {
		g.score(who, "Momentum into kitchen")
		return
	}
	for _, p := range g.Players {
		if p.momentum {
			return
		}
	}
	g.score(g.pendingLoser, g.pendingReason)
}
