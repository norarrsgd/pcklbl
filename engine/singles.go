package engine

import "math"

// The singles opponent plays from negative Y. Read the runner's momentum
// before choosing a side, but sometimes hit behind a recovering player.
func (g *Game) singlesShot(skill, read, change, lateral, depth float64) (Point, string) {
	b := &g.Ball
	spread := 2.7 - 1.6*skill
	if b.Shots == 0 {
		return Point{-5*g.Side + lateral*spread, 17 + depth*spread*1.5}, "Drive"
	}

	q := &g.Players[0]
	x := -math.Copysign(7.5+1.5*skill, q.X+q.velocity.X*.12*skill)
	if read > .55+.37*skill {
		x = -x
	}
	y, kind := 17.5+2*skill, "Drive"
	if b.Shots > 1 && !b.overhead() {
		switch {
		case q.Y < 11 && change < .1+.12*skill:
			kind = "Lob"
		case b.Z < 3.3 && change < .28+.38*skill || q.Y > 16 && change < .18+.24*skill:
			// Buy time when stretched, or pull a deep opponent forward.
			kind, y = "Drop", 5
			if b.Y > -11 {
				kind = "Dink"
			}
			x *= .9
		case q.Y < 11 || change > .8:
			// Pass outside the paddle before the player can close the angle.
			y = 12
		}
	}
	return Point{x + lateral*spread, y + depth*spread*1.5}, kind
}

// Shade toward the line after a wide shot. Stay back on serve until
// the return bounces. Close behind a drop or a deep drive.
func (p *Player) singlesRecovery(b *Ball, skill, dt float64) {
	y := 17.
	if b.Shots == 1 {
		y = 21
	} else if p.advance || b.Ty > 20-skill*3 {
		y = 8.4
	}
	p.move(b.Tx*.28*skill, -y, 13+6*skill, dt)
}
