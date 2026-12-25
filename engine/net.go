package engine

import (
	"math"
	"pcklbl/rules"
)

// A ball that bounced on our side and spun entirely back is the exception
// to the normal contact plane (USA Pickleball 13.I.2).
func (b Ball) crossed(sign float64) bool {
	return b.Y*sign >= rules.BallRadius || b.Bounced && b.Y*sign <= -rules.BallRadius && b.vy*sign < 0
}

func (b Ball) paddleFault(p *Player) string {
	if !b.crossed(p.Sign) {
		return "Reached across net"
	}
	// A forward stroke sweeps past contact. Above the tape that is legal.
	if math.Abs(b.X) <= 11 && b.Y*p.Sign <= .5 && b.Z-.35 <= rules.NetHeight(b.X) {
		return "Paddle touched net"
	}
	return ""
}

func (g *Game) netContact(p *Player) string {
	if math.Abs(p.Y) <= .56 {
		if math.Abs(p.X) <= 11.5 {
			return "Player touched net"
		}
		if p.Swing == 0 {
			return "Crossed net plane"
		}
	}
	// A missed stroke still sweeps in front of the player.
	if p.I == 0 && g.Press > 0 && g.Press <= swingWindow-.12 && p.Y < 1.55 && p.Swing == 0 {
		if math.Abs(p.X) <= 11 && g.Ball.Z < 3.5 {
			return "Paddle touched net"
		}
		return "Crossed net plane"
	}
	return ""
}

func (g *Game) crossNet() {
	b := &g.Ball
	back := b.Y / b.vy
	x := b.X - b.vx*back
	z := b.Z - b.vz*back - 16*back*back
	height := rules.NetHeight(x)
	post := math.Abs(math.Abs(x)-11) <= rules.BallRadius+.08 && z <= 3.1
	if !post && (math.Abs(x) > 11 || z > height+rules.BallRadius) {
		return
	}
	g.Sounds = append(g.Sounds, "net")
	if !post && z >= height {
		// A tape clip dissipates speed and changes the predicted landing.
		b.Point = Point{x, 0}
		b.Z = height + rules.BallRadius
		b.vx *= .65
		b.vy *= .65
		b.vz = math.Max(1, (b.vz+32*back)*.6)
		fall := (b.vz + math.Sqrt(b.vz*b.vz+64*b.Z)) / 32
		b.Tx, b.Ty = x+b.vx*fall, b.vy*fall
		b.fly(back)
		return
	}
	b.Y, b.Z = math.Copysign(.3, -b.vy), max(0, z)
	b.vx, b.vy, b.vz = b.vx*.1, 0, 0
	g.finish(b.Last, "Net")
}
