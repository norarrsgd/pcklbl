// Package rules evaluates court contacts in feet from the center of the net.
package rules

import "math"

func Landing(x, y, side float64, serve bool) string {
	if math.Abs(x) > 10 || math.Abs(y) > 22 {
		return "Out"
	}
	if serve {
		if math.Abs(y) <= 7 {
			return "Short serve"
		}
		if x*side > 0 {
			return "Wrong service box"
		}
	}
	return ""
}
func Contact(shots, player, receiver int, bounced, clear bool) string {
	if shots == 1 && player != receiver {
		return "Wrong receiver"
	}
	if !bounced {
		if shots < 3 {
			return "Two-bounce fault"
		}
		if !clear {
			return "Kitchen volley"
		}
	}
	return ""
}

// Foot coordinates are the center of each shoe in court feet.
type Foot struct {
	X, Y float64
	Down bool
}

const (
	HalfWidth  = .18
	HalfLength = .4
	BallRadius = .12
)

func (f Foot) Kitchen() bool {
	return f.Down && math.Abs(f.X) <= 10+HalfWidth && math.Abs(f.Y) <= 7+HalfLength
}

func ServeFeet(feet [2]Foot, side, sign float64) string {
	grounded := false
	for _, f := range feet {
		if !f.Down {
			continue
		}
		grounded = true
		if f.Y*sign <= 22+HalfLength {
			return "Baseline foot fault"
		}
		x := f.X * side
		if x < HalfWidth {
			return "Centerline foot fault"
		}
		if x > 10-HalfWidth {
			return "Sideline foot fault"
		}
	}
	if !grounded {
		return "Airborne serve"
	}
	return ""
}

func VolleyServe(height, waist, head, wrist, rise float64) string {
	switch {
	case rise <= 0:
		return "Serve must swing upward"
	case height > waist:
		return "Serve above waist"
	case head > wrist:
		return "Paddle above wrist"
	}
	return ""
}

func NetHeight(x float64) float64 { return (34 + 2*math.Min(1, math.Abs(x)/10)) / 12 }
