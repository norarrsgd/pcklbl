package engine

import "testing"

func TestRoadToPro(t *testing.T) {
	var s Story
	if s.Choose("kit") || s.Choose("Mika") || s.Complete(1, 0, [2]int{11, 1}, 0) {
		t.Fatal("skipped progression")
	}
	for i, stage := range Stages {
		if i == 2 {
			if s.Complete(i, 1, [2]int{11, 0}, 10) || !s.Choose("Mika") || s.Choose("Tess") {
				t.Fatal("recruitment")
			}
		}
		var g Game
		g.Step(Input{Start: true, Story: &s})
		if g.Story == nil || g.Ranked || g.Opp != stage.Rating || g.Names[2] != stage.Rival {
			t.Fatal("wrong matchup", i)
		}
		if !s.Complete(i, g.Mode, [2]int{0, 11}, 5) || s.Chapter != i {
			t.Fatal("loss advanced chapter")
		}
		if !s.Complete(i, g.Mode, [2]int{11, 0}, 6+2*i) {
			t.Fatal(i)
		}
		if i == 0 && (!s.Choose("shoes") || s.Choose("shoes") || s.Coins != 50) {
			t.Fatal("purchase")
		}
		g.Step(Input{Start: true})
		if g.Story != nil || !g.Ranked {
			t.Fatal("story leaked into ranked")
		}
	}
	if s.Bonuses != 7 || s.Losses != 7 || s.Coins != 950 || s.Complete(7, 0, [2]int{11, 1}, 20) {
		t.Fatal(s)
	}
}
