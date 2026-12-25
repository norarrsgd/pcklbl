package main

import (
	"encoding/json"
	"pcklbl/engine"
	"syscall/js"
)

func main() {
	var game engine.Game
	js.Global().Set("parkStep", js.FuncOf(func(_ js.Value, args []js.Value) any {
		var in engine.Input
		if err := json.Unmarshal([]byte(args[0].String()), &in); err != nil {
			return nil
		}
		game.Step(in)
		data, err := json.Marshal(game)
		if err != nil {
			return nil
		}
		return string(data)
	}))
	select {}
}
