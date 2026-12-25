package main

import (
	"encoding/json"
	"pcklbl/engine"
	"syscall/js"
)

// Serialize browser commands on one simulation goroutine so a snapshot
// always describes a complete frame.
func main() {
	commands := make(chan engine.Input)
	frames := make(chan string)
	go func() {
		var game engine.Game
		for input := range commands {
			game.Step(input)
			data, err := json.Marshal(game)
			if err != nil {
				frames <- ""
				continue
			}
			frames <- string(data)
		}
	}()
	js.Global().Set("parkStep", js.FuncOf(func(_ js.Value, args []js.Value) any {
		var in engine.Input
		if len(args) != 1 || json.Unmarshal([]byte(args[0].String()), &in) != nil {
			return nil
		}
		commands <- in
		return <-frames
	}))
	select {}
}
