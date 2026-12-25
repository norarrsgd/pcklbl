// Package rating estimates local playing strength from expected point share.
package rating

import "math"

type Record struct {
	R          float64
	N, W, Best int
	ResetAt    int
}

func (r *Record) Complete(opponent float64, score [2]int, best int) {
	expected := 1 / (1 + math.Pow(10, (opponent-r.R)/3))
	k := .65
	if r.N-r.ResetAt < 5 {
		k = 2.4
	}
	actual := float64(score[0]) / float64(score[0]+score[1])
	r.R = min(8, max(2, r.R+k*(actual-expected)))
	r.N++
	if score[0] > score[1] {
		r.W++
	}
	r.Best = max(r.Best, best)
}
