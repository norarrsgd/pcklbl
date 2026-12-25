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
