package engine

// Story is independent of both ranked records. Chapter counts completed matches won.
type Story struct {
	Chapter, Losses, Coins, Bonuses int
	Partner                         string
	Shoes, Paddle, Reflexes, Kit    bool
}

type Stage struct {
	Rival, Second string
	Rating        float64
}

var Stages = [...]Stage{
	{"Coach Sol", "", 2},
	{"Mika", "", 2.5},
	{"Inez", "Rafa", 3},
	{"Vega", "", 3.6},
	{"Jules", "Remy", 4},
	{"Vega", "Kai", 4.6},
	{"Vega", "", 5.2},
}

func (s Story) Stage() (Stage, bool) {
	if s.Chapter < 0 || s.Chapter >= len(Stages) {
		return Stage{}, false
	}
	return Stages[s.Chapter], true
}

func (s *Story) Choose(action string) bool {
	if s.Chapter == 2 && s.Partner == "" && (action == "Mika" || action == "Tess") {
		s.Partner = action
		return true
	}
	var item *bool
	switch action {
	case "shoes":
		item = &s.Shoes
	case "paddle":
		item = &s.Paddle
	case "reflexes":
		item = &s.Reflexes
	case "kit":
		item = &s.Kit
	default:
		return false
	}
	if *item || s.Coins < 100 || s.Chapter >= len(Stages) {
		return false
	}
	*item = true
	s.Coins -= 100
	return true
}

func (s *Story) Complete(chapter, mode int, score [2]int, best int) bool {
	stage, ok := s.Stage()
	if !ok || chapter != s.Chapter || mode < 0 || mode > 1 || (stage.Second != "") != (mode == 1) || mode == 1 && s.Partner == "" {
		return false
	}
	if score[0] < score[1] {
		s.Losses++
		return true
	}
	s.Coins += 100
	if best >= 6+s.Chapter*2 {
		s.Coins += 50
		s.Bonuses++
	}
	s.Chapter++
	return true
}

func (g *Game) startStory(s Story) {
	stage, ok := s.Stage()
	if !ok {
		return
	}
	g.Story = &s
	g.Ranked = false
	g.Mode = 0
	if stage.Second != "" {
		g.Mode = 1
	}
	g.second = g.Mode == 1
	g.Names = [4]string{"You", s.Partner, stage.Rival, stage.Second}
	g.Opp = stage.Rating
	g.Before = 3 + float64(s.Chapter)*.3
}
