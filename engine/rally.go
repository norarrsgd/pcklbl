package engine

import (
	"fmt"
	"math"
	"math/rand/v2"
	"pcklbl/rules"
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
			kind = "Dink"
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
	if kind == "Dink" {
		if math.Abs(g.Ball.X) > 3 && math.Abs(g.Ball.Y) < 11 && rand.Float64() < .25+skill*.4 {
			return Point{-math.Copysign(9.4+noise()*.5, g.Ball.X), -p.Sign * (4 + noise())}, kind
		}
		y = 5
	}
	return Point{x + noise()*spread, -p.Sign * max(.4, y+noise()*spread*1.8)}, kind
}
func (b Ball) overhead() bool { return b.Z >= 5.5 && b.Z <= 9 }

// A wide dink can be volleyed before it has time to kick past the post.
// Only defer auto contact if the outgoing drive will clear the post in reach.
func (g *Game) waitForATP(p *Player, in Input) bool {
	b := g.Ball
	if in.Shot != "Drive" || b.Shots < 3 || math.Abs(p.X) <= 10 || p.X*b.Tx <= 0 ||
		math.Abs(b.Tx) < 8 || b.Ty > 7 || b.vx*b.Tx <= 0 {
		return false
	}
	side := math.Copysign(1, b.Tx)
	dest := g.Target
	if in.Aim == nil {
		dest = Point{9 * side, -19}
	}
	if dest.X*side < 7 || dest.X*side > 10 || dest.Y > -10 || dest.Y < -22 {
		return false
	}
	x, y, vx, vy, vz := b.X*side, b.Y, b.vx*side, b.vy, b.vz
	if !b.Bounced {
		x, y = math.Abs(b.Tx), b.Ty
		vx, vy, vz = vx*.57, vy*.57, .65*math.Sqrt(vz*vz+64*b.Z)
	}
	// The line from the target through the post bounds the ATP window.
	slope := (11.6 - dest.X*side) / -dest.Y
	if vx <= slope*vy {
		return false
	}
	wait := max(0, (11.6+slope*y-x)/(vx-slope*vy))
	height := vz*wait - 16*wait*wait
	if b.Bounced {
		height += b.Z
	}
	if height < .24 || height > 6.7 || math.Hypot(x+vx*wait-p.X*side, y+vy*wait-p.Y) > 3.35 {
		return false
	}
	g.Target = dest
	return !b.Bounced || wait > 0
}

func (g *Game) strike(p *Player, kind string) {
	b := &g.Ball
	serve := b.Shots == 0
	if !serve {
		if fault := rules.Contact(b.Shots, p.I, g.Receiver, b.Bounced, p.Clear); fault != "" {
			g.finish(p.I, fault)
			return
		}
		if !b.Bounced {
			p.momentum = .38
		}
	}
	dest := g.Target
	if p.I != 0 {
		dest, kind = g.cpu(p)
		if b.overhead() {
			kind = "Smash"
		}
	}
	smash := !serve && kind == "Smash" && b.overhead()
	dx, dy := dest.X-b.X, dest.Y-b.Y
	fraction := -b.Y / dy
	crossing := math.Abs(b.X + fraction*dx)
	shot := "Open rally"
	clearance := 3.65
	switch {
	case smash:
		shot = "Overhead smash"
	case kind == "Lob":
		clearance = 13
	case kind == "Drop" && !serve:
		clearance = 4.6
		shot = "Drop"
		if b.Shots == 2 {
			shot = "Third-shot drop"
		}
	case kind == "Dink":
		clearance = 4.1
		if math.Abs(dest.Y) <= 7 && math.Abs(dest.X) <= 10 {
			switch {
			case b.Shots == 2:
				shot = "Third-shot drop"
			case math.Abs(b.Y) > 11:
				shot = "Drop"
			case b.X*dest.X < 0 && math.Abs(dx) >= 6:
				shot = "Crosscourt dink"
				clearance = 3.7
			default:
				shot = "Dink"
			}
		}
	case !serve && crossing > 11 && math.Abs(dest.X) <= 10 && math.Abs(dest.Y) <= 22:
		shot = "ATP"
	case !b.Bounced && math.Abs(p.X) > 10.4 && math.Abs(p.Y) <= 7:
		shot = "Erne"
	}
	if p.I != 0 {
		clearance += noise() * (1 - g.skill(p)) * 1.05
	}
	// Solve the ballistic arc in feet with gravity 32 ft/s².
	t := max(math.Hypot(dx, dy)/62, .32, math.Sqrt(max(0, (clearance-b.Z*(1-fraction))/(16*fraction*(1-fraction)))))
	// Very short targets cannot produce a high lob. Let those shots hit the net.
	t = min(t, 1.85)
	if smash {
		// A flat overhead aimed too short can hit the net.
		t = max(.18, math.Hypot(dx, dy)/86)
	} else if shot == "ATP" {
		// A shot outside the post need not climb to net height.
		t = max(.22, math.Hypot(dx, dy)/52)
	}
	*b = Ball{Point: b.Point, Z: b.Z, vx: dx / t, vy: dy / t, vz: 16*t - b.Z/t, Tx: dest.X, Ty: dest.Y, Last: p.I, Shots: b.Shots + 1}
	b.Smash = smash
	p.HitX, p.HitY, p.HitZ = b.X-p.X, b.Y-p.Y, b.Z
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
	sound := "hit"
	if smash {
		sound = "smash"
	} else if !serve && (kind == "Dink" || kind == "Drop") {
		sound = "dink"
	}
	g.Sounds = append(g.Sounds, sound)
	p.advance = !serve && (g.Mode == 1 || kind == "Dink" || kind == "Drop" || math.Abs(p.Y) < 13)
	g.Press = 0
	g.Message = "Let it bounce · Serve"
	if b.Shots == 2 {
		g.Message = "Let it bounce · Return"
	} else if b.Shots > 2 {
		g.Message = fmt.Sprintf("%s · %d shots", shot, b.Shots)
	}
}
func (b Ball) landing(side float64) string { return rules.Landing(b.Tx, b.Ty, side, b.Shots == 1) }
func (p *Player) move(x, y, speed, dt float64) {
	k := min(1, speed*dt/math.Hypot(x-p.X, y-p.Y))
	p.X = clamp(p.X+(x-p.X)*k, -15, 15)
	p.Y = p.Sign * clamp((p.Y+(y-p.Y)*k)*p.Sign, .45, 27)
}
func (g *Game) footwork(p *Player, in Input, dt float64) {
	b := &g.Ball
	pace := 23.0
	if p.I == 0 && in.Run {
		pace = 30
	}
	if p.I == 0 && (in.Manual || in.DX != 0 || in.DY != 0) {
		p.move(p.X+in.DX, p.Y+in.DY, pace, dt)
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
			speed := 15.0
			if p.I == 0 && in.Run {
				speed = pace
			}
			p.move(x, p.Sign*y, speed, dt)
		}
		return
	}
	delay, speed := .26-.22*g.skill(p), 12+13*g.skill(p)
	if p.I == 0 {
		delay = .06
		speed = pace
	}
	if b.age <= delay {
		return
	}
	x, y := b.Tx+b.vx*.07, math.Abs(b.Ty)+2
	if b.Bounced && p.I == 0 {
		x = b.X
		y = max(1, b.Y*p.Sign+1)
	} else if b.Shots > 2 && !b.Bounced && b.Z > 9 && (p.I != 0 || in.Shot == "Smash") {
		// Move under a descending lob before it reaches paddle height.
		until := (b.vz + math.Sqrt(b.vz*b.vz+64*(b.Z-8))) / 32
		x, y = b.X+b.vx*until, max(8, (b.Y+b.vy*until)*p.Sign)
	} else if b.Shots > 2 && !b.Bounced && math.Abs(p.Y) < min(math.Abs(b.Ty), 15) {
		y = max(8, math.Abs(p.Y))
		x = b.X + (p.Sign*y-b.Y)*b.vx/b.vy
	}
	p.move(x, p.Sign*y, speed, dt)
}
func (g *Game) tick(dt float64, in Input) {
	b := &g.Ball
	b.age += dt
	g.Press = max(0, g.Press-dt)
	old := b.Y
	b.X += b.vx * dt
	b.Y += b.vy * dt
	b.Z += b.vz*dt - 16*dt*dt
	b.vz -= 32 * dt
	if old*b.Y < 0 || b.Y == 0 && old != 0 {
		// Check the exact crossing, including shots passing close to a post.
		back := b.Y / b.vy
		x := math.Abs(b.X - b.vx*back)
		z := b.Z - b.vz*back - 16*back*back
		if x <= 11 && z < 2.83+x*.017 {
			g.Sounds = append(g.Sounds, "net")
			g.finish(b.Last, "Net")
			return
		}
	}
	if b.Z <= 0 {
		g.Sounds = append(g.Sounds, "bounce")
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
		auto := p.I != 0 || in.AutoHit && g.Press <= 0
		canAuto := auto && p.I == b.Chaser && b.age >= .14 &&
			(b.Bounced || b.Shots >= 3 && p.Clear && b.landing(g.Side) == "") &&
			!(b.Bounced && b.Z < 1 && b.vz > 0)
		if reach < .52 && (in.Manual || in.DX != 0 || in.DY != 0) && b.Z < 5.5 && b.Z > 1.2 && p.I == 0 && g.Press <= 0 && !canAuto {
			g.finish(0, "Body hit")
			return
		}
		overhead := b.overhead() && (p.I != 0 || in.Shot == "Smash")
		if reach > 3.35 || (b.Z > 6.7 && !overhead) || b.Z < .24 {
			continue
		}
		manualSwing := !auto && g.Press > 0 && (b.Bounced || b.Shots >= 3 || in.Manual)
		if !canAuto && !manualSwing {
			continue
		}
		if p.I == 0 && canAuto && g.waitForATP(p, in) {
			continue
		}
		g.strike(p, in.Shot)
		return
	}
}
