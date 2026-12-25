package engine

import "testing"

func TestRoadToPro(t *testing.T) {
	if len(Stages) != 30 {
		t.Fatal("expected 30 chapters")
	}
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
		if g.Story == nil || g.Ranked || g.Before > 8 || g.Opp > 8 || g.Opp != stage.Rating || g.Names[2] != stage.Rival {
			t.Fatal("wrong matchup", i)
		}
		if !s.Complete(i, g.Mode, [2]int{0, 11}, 5) || s.Chapter != i {
			t.Fatal("loss advanced chapter")
		}
		if !s.Complete(i, g.Mode, [2]int{11, 0}, min(20, 6+2*i)) {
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
	if s.Bonuses != 30 || s.Losses != 30 || s.Coins != 4400 || s.Complete(30, 0, [2]int{11, 1}, 20) {
		t.Fatal(s)
	}
}

func TestStoryManualMovement(t *testing.T) {
	firstStep := func(trained bool) float64 {
		var g Game
		g.Step(Input{Start: true, Story: &Story{Reflexes: trained}})
		g.Ball.Chaser, g.Ball.age = 0, 1
		start := g.Players[0].Point
		g.advancePlayers(.008, Input{}, false)
		if g.Players[0].Point != start {
			t.Fatal("auto footwork moved the story player")
		}
		g.advancePlayers(.008, Input{DX: 1}, false)
		return g.Players[0].X - start.X
	}
	if normal, trained := firstStep(false), firstStep(true); normal <= 0 || trained <= normal {
		t.Fatalf("first step normal=%v trained=%v", normal, trained)
	}
}
