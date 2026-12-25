package engine

import (
	"fmt"
	"math"
	"math/rand/v2"
	"pcklbl/rules"
	"slices"
)

const (
	reach       = 3.35 // paddle reach over the ground, feet
	swingWindow = .48  // how long a pressed swing stays live

	// maxTick caps a simulation step: the fastest smash moves under half a foot.
	maxTick = 1.0 / 240
)

// fly advances the exact ballistic arc and reports whether it reached the court.
// A negative dt rewinds it.
func (b *Ball) fly(dt float64) (landed bool) {
	b.X += b.vx * dt
	b.Y += b.vy * dt
	b.Z += b.vz*dt - 16*dt*dt
	b.vz -= 32 * dt
	return b.Z <= 0
}

// bounce reflects a ball that fly carried to or below the court. It rewinds to
// the moment of impact and replays the rest of the step, so the rebound does
// not depend on where the step ended.
func (b *Ball) bounce() {
	past := max(0, (-b.vz-math.Sqrt(max(0, b.vz*b.vz+64*b.Z)))/32)
	b.fly(-past)
	b.Bounced = true
	b.Z = 0
	b.vz *= -.65
	b.vx *= .57
	b.vy *= .57
	b.fly(past)
	b.Z = max(0, b.Z)
}

// reachable predicts whether a swing pressed now would legally meet the ball.
// It rehearses the rally with the real simulation, then restores it.
func (g *Game) reachable(in Input) bool {
	if g.Ball.Last < 2 {
		return false
	}
	// Keep the sound buffer, so rehearsed bounces do not allocate every frame.
	g.Sounds = slices.Grow(g.Sounds, 4)
	saved := *g
	var players [4]Player
	n := copy(players[:], g.Players)
	legal := g.rehearse(in)
	*g = saved
	copy(g.Players, players[:n])
	return legal
}

func (g *Game) rehearse(in Input) bool {
	g.rehearsing = true
	// Steering can change at any moment, so do not count on running further.
	in.Manual = in.Manual || in.DX != 0 || in.DY != 0
	in.DX, in.DY = 0, 0
	g.Press = swingWindow
	// Stop just short, so a press on the first cued frame cannot expire on contact.
	for g.Phase == "live" && g.Press > 4*maxTick {
		for i := range g.Players {
			p := &g.Players[i]
			if p.Team != 0 {
				continue
			}
			hit, fault := g.contact(p, in)
			if hit {
				return p.I == 0 && g.strikeFault(p) == ""
			}
			if fault != "" {
				return false
			}
		}
		g.advance(maxTick, in)
	}
	return false
}

// coast lets the dead ball and unfinished swings settle between rallies.
func (g *Game) coast(dt float64) {
	if dt <= 0 {
		return
	}
	g.Press = max(0, g.Press-dt)
	for i := range g.Players {
		g.Players[i].Swing = max(0, g.Players[i].Swing-dt)
	}
	b := &g.Ball
	if b.Z <= 0 && b.vz <= 0 {
		return
	}
	if b.fly(dt) {
		b.bounce()
		if b.vz < 4 {
			b.Z, b.vx, b.vy, b.vz = 0, 0, 0, 0
		}
	}
}

// dropPoint is where to meet a lob: behind the bounce, where the ball falls
// back to waist height.
func (b Ball) dropPoint() (x, y float64) {
	if !b.Bounced {
		fall := (b.vz + math.Sqrt(b.vz*b.vz+64*b.Z)) / 32
		b.fly(fall)
		b.bounce()
	}
	t := max(0, (b.vz+math.Sqrt(max(0, b.vz*b.vz+64*(b.Z-3))))/32)
	return b.X + b.vx*t, b.Y + b.vy*t
}

func (g *Game) skill(p *Player) float64 {
	r := g.Opp
	if p.I == 1 {
		r = g.Before
	}
	return (r - 2) / 6
}
func (g *Game) cpu(p *Player) (Point, string) {
	skill := g.skill(p)
	if g.Mode == 0 {
		return g.singlesShot(skill, rand.Float64(), rand.Float64(), noise(), noise())
	}
	spread := (1-skill)*2.6 + .4
	kind := "Drive"
	x := -5 * g.Side
	if g.Ball.Shots > 0 {
		dinkChance := .25 + skill*.55
		if p.I == 1 && g.Story != nil {
			if g.Story.Partner == "Tess" {
				dinkChance = .85
			} else {
				dinkChance = .15
			}
		}
		if g.Ball.Shots > 1 && g.Ball.Z < 3.3 && rand.Float64() < dinkChance {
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
		// Doubles partners cover the middle. Attack the sideline at the risk of missing wide.
		if kind == "Drive" {
			x = 7.3 + skill*2.3
		}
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
	if height < .24 || height > 6.7 || math.Hypot(x+vx*wait-p.X*side, y+vy*wait-p.Y) > reach {
		return false
	}
	g.Target = dest
	return !b.Bounced || wait > 0
}

// strikeFault is the fault, if any, for hitting the rally ball right now.
func (g *Game) strikeFault(p *Player) string {
	b := &g.Ball
	if fault := rules.Contact(b.Shots, p.I, g.Receiver, b.Bounced, p.Clear); fault != "" {
		return fault
	}
	if !b.Bounced && g.touchingKitchen(p) {
		return "Kitchen volley"
	}
	return b.paddleFault(p)
}

func (g *Game) strike(p *Player, kind string) {
	b := &g.Ball
	serve := b.Shots == 0
	if !serve {
		if fault := g.strikeFault(p); fault != "" {
			g.finish(p.I, fault)
			return
		}
		if !b.Bounced {
			p.momentum = p.air > 0 || p.towardKitchen()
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
	fraction := clamp(-b.Y/dy, .001, .999)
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
	case !b.Bounced && (math.Abs(p.X) > 10.4 || p.air > 0 && math.Abs(p.X+p.velocity.X*p.air) > 10.7) && math.Abs(p.Y) <= 7:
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
		power := 86.0
		if p.I == 0 && g.Story != nil && g.Story.Paddle {
			power = 96
		}
		t = max(.18, math.Hypot(dx, dy)/power)
	} else if shot == "ATP" {
		// A shot outside the post need not climb to net height.
		t = max(.22, math.Hypot(dx, dy)/52)
	}
	*b = Ball{Point: b.Point, Z: b.Z, vx: dx / t, vy: dy / t, vz: 16*t - b.Z/t, Tx: dest.X, Ty: dest.Y, Last: p.I, Shots: b.Shots + 1}
	b.Smash = smash
	b.lob = !smash && kind == "Lob"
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
	if p.I == 0 && g.Story != nil && g.Story.Shoes {
		pace += 3
	}
	if p.I == 0 && (in.Manual || in.DX != 0 || in.DY != 0) {
		// A short push-off instead of instant top speed; stopping stays immediate.
		if in.DX == 0 && in.DY == 0 {
			p.ramp = 0
			return
		}
		p.ramp = min(1, p.ramp+dt/.08)
		p.move(p.X+in.DX, p.Y+in.DY, pace*(.4+.6*p.ramp), dt)
		return
	}
	if p.I != b.Chaser {
		if b.age > .14 {
			if g.Mode == 0 && p.I != 0 {
				p.singlesRecovery(b, g.skill(p), dt)
				return
			}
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
		if !b.lob && math.Abs(p.Y) < 14 {
			// Assisted footwork leaves room to brake and reset before reaching the line.
			speed = min(.6*pace, braking*max(0, b.age-delay))
		}
	}
	if b.age <= delay {
		return
	}
	x, y := b.Tx+b.vx*.07, math.Abs(b.Ty)+2
	smashing := p.I != 0 || in.Shot == "Smash"
	if p.I == 0 && b.lob && !(smashing && !b.Bounced) {
		// Turn and get behind the bounce instead of chasing the ball from in front.
		dx, dy := b.dropPoint()
		x, y = dx, dy*p.Sign+1
	} else if b.Bounced && p.I == 0 {
		x = b.X
		y = max(1, b.Y*p.Sign+1)
	} else if b.Shots > 2 && !b.Bounced && smashing && (b.Z > 9 || p.I == 0 && b.lob && b.Z > 6) {
		// Move under a descending lob before it reaches paddle height.
		until := max(0, (b.vz+math.Sqrt(max(0, b.vz*b.vz+64*(b.Z-8))))/32)
		x, y = b.X+b.vx*until, max(8, (b.Y+b.vy*until)*p.Sign)
	} else if b.Shots > 2 && !b.Bounced && math.Abs(p.Y) < min(math.Abs(b.Ty), 15) {
		y = max(8, math.Abs(p.Y))
		x = b.X + (p.Sign*y-b.Y)*b.vx/b.vy
	}
	if !b.Bounced && b.Shots >= 3 && math.Abs(p.Y) >= 8 && math.Abs(b.Ty)+reach >= 8 {
		// Brake outside the kitchen until the bounce releases the volley restriction.
		y = max(y, 8)
		if y < math.Abs(p.Y) {
			speed = min(speed, math.Sqrt(2*braking*(math.Abs(p.Y)-7.8)))
		}
	}
	p.move(x, p.Sign*y, speed, dt)
}

// tick simulates one step of a live rally and any contact at the end of it.
func (g *Game) tick(dt float64, in Input) {
	g.advance(dt, in)
	for i := range g.Players {
		if g.Phase != "live" || g.meet(&g.Players[i], in) {
			return
		}
	}
}

// meet resolves the player's contact with the ball and reports whether there was one.
func (g *Game) meet(p *Player, in Input) bool {
	hit, fault := g.contact(p, in)
	if fault != "" {
		g.finish(p.I, fault)
	} else if hit {
		g.strike(p, in.Shot)
	}
	return hit || fault != ""
}

// advance moves the ball and players, ending the rally on a fault.
func (g *Game) advance(dt float64, in Input) {
	b := &g.Ball
	b.age += dt
	g.Press = max(0, g.Press-dt)
	old := b.Y
	landed := b.fly(dt)
	if old*b.Y < 0 || b.Y == 0 && old != 0 {
		g.crossNet()
		if g.Phase != "live" {
			return
		}
		landed = b.Z <= 0
	}
	if landed {
		g.Sounds = append(g.Sounds, "bounce")
		// Bounce first so a dead ball keeps falling and rolling.
		second := b.Bounced
		b.bounce()
		if second {
			g.finish(b.Chaser, "Double bounce")
			return
		}
		if fault := b.landing(g.Side); fault != "" {
			g.finish(b.Last, fault)
			return
		}
	}
	if who := g.advancePlayers(dt, in, false); who >= 0 {
		g.score(who, "Momentum into kitchen")
		return
	}
	for i := range g.Players {
		p := &g.Players[i]
		if fault := g.netContact(p); fault != "" {
			g.finish(p.I, fault)
			return
		}
	}
}

// contact decides whether the player's swing meets the ball now, or commits a fault.
func (g *Game) contact(p *Player, in Input) (hit bool, fault string) {
	b := &g.Ball
	dist := math.Hypot(p.X-b.X, p.Y-b.Y)
	receding := dist > p.reach
	p.reach = dist
	if p.Team == b.Last/2 {
		return false, ""
	}
	if !b.crossed(p.Sign) {
		if p.I == 0 && g.Press > 0 && dist <= reach && b.Z >= .24 && b.Z <= 6.7 && b.Y < rules.BallRadius {
			return false, "Reached across net"
		}
		return false, ""
	}
	auto := p.I != 0 || in.AutoHit && g.Press <= 0
	canAuto := auto && b.paddleFault(p) == "" && p.I == b.Chaser && b.age >= .14 &&
		(b.Bounced || b.Shots >= 3 && p.Clear && !g.touchingKitchen(p) && b.landing(g.Side) == "") &&
		!(b.Bounced && b.Z < 1 && b.vz > 0)
	if dist < .52 && (in.Manual || in.DX != 0 || in.DY != 0) && b.Z < 5.5 && b.Z > 1.2 && p.I == 0 && g.Press <= 0 && !canAuto {
		return false, "Body hit"
	}
	overhead := b.overhead() && (p.I != 0 || in.Shot == "Smash")
	if dist > reach || (b.Z > 6.7 && !overhead) || b.Z < .24 {
		return false, ""
	}
	manualSwing := !auto && g.Press > 0 && (b.Bounced || b.Shots >= 3 || in.Manual)
	if !canAuto && !manualSwing {
		return false, ""
	}
	// Your auto swing waits until the ball is not behind you, unless this is the last chance:
	// a second bounce, a smash dropping out of the window, or the ball getting away.
	lastChance := b.Bounced && b.vz < 0 && b.Z < 1.5 || overhead && b.vz < 0 && b.Z < 6.5 ||
		receding && dist > 3
	behind := (b.Y-p.Y)*p.Sign > 1
	if p.I == 0 && canAuto && (!lastChance && behind || g.waitForATP(p, in)) {
		return false, ""
	}
	return true, ""
}
