package engine

import (
	"math"
	"pcklbl/rules"
)

// The volley swing starts on the backswing, then rises with the head below
// the wrist. The release and stroke share the simulation clock.
func (g *Game) serviceFault(p *Player) string {
	if fault := rules.ServeFeet(p.Feet, g.Side, p.Sign); fault != "" {
		return fault
	}
	b := g.Ball
	if g.DropServe {
		if !b.Bounced {
			return "Drop serve must bounce"
		}
		return ""
	}
	rise := b.age - .24
	return rules.VolleyServe(b.Z, 3.2, b.Z+.35, p.ServeWrist, rise)
}

func (g *Game) serve(in Input) {
	p := &g.Players[0]
	for i := range g.Players {
		if g.Players[i].I == g.Server {
			p = &g.Players[i]
			break
		}
	}
	dt := clamp(in.Dt, 0, .05)
	b := &g.Ball
	if !g.Released {
		if g.Server == 0 {
			p.X = clamp(p.X+in.DX*dt*7, -12, 12)
			p.Y = clamp(p.Y+in.DY*dt*7, 20, 26)
			if !in.Manual {
				p.X = g.Side * clamp(p.X*g.Side, .75, 9.25)
				p.Y = max(p.Y, 22.5)
			}
			p.stance(0)
			b.Point = p.Point
		}
		g.DropServe = g.Server == 0 && in.DropServe
		if !in.Hit {
			return
		}
		g.Released = true
		b.Z, b.vz = 3.6, 4.5
		if g.DropServe {
			b.Z, b.vz = 5.2, 0
		}
		b.X -= 1.15 * p.Sign
		g.serveTarget = g.Target
		in.Hit = false
	}
	if in.Aim != nil {
		g.serveTarget = g.Target
	}
	g.Target = g.serveTarget
	b.age += dt
	if b.fly(dt) {
		if !g.DropServe || math.Abs(b.vz) < 2 {
			g.finish(p.I, "Missed serve")
			return
		}
		b.bounce()
		g.Sounds = append(g.Sounds, "bounce")
	}
	p.ServeWrist = 2.65 + 2*(b.age-.24)
	if g.DropServe {
		p.ServeWrist = 2.7
	}
	fault := g.serviceFault(p)
	g.ServeReady = fault == "" && b.Z >= .24
	auto := g.Server != 0 || in.AutoHit
	switch {
	case g.Server != 0:
		g.Message = g.Names[g.Server] + " serves"
	case g.DropServe && !b.Bounced:
		g.Message = "Drop serve · Wait for the bounce"
	case g.ServeReady && !auto:
		g.Message = "Serve now"
	case auto:
		g.Message = "Serving…"
	default:
		g.Message = "Wait for the green cue"
	}
	if auto {
		if (g.DropServe && (!b.Bounced || b.Z < 1.6 && b.vz > 0)) || (!g.DropServe && b.age < .46) {
			return
		}
	} else if !in.Hit {
		return
	}
	if fault != "" {
		g.finish(p.I, fault)
		return
	}
	if b.Z < .24 {
		g.finish(p.I, "Missed serve")
		return
	}
	g.Released, g.ServeReady = false, false
	g.Phase = "live"
	g.strike(p, in.Shot)
}
