// Command server serves the park and its household profiles on one origin.
package main

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"pcklbl/engine"
	"pcklbl/rating"
)

type profile struct {
	Story    engine.Story     `json:"story"`
	ID       int64            `json:"id"`
	Name     string           `json:"name"`
	Revision int              `json:"revision"`
	Career   [2]rating.Record `json:"career"`
}

type result struct {
	Chapter  int
	Choice   string
	Revision int
	Mode     int
	Score    []int
	Opp      float64
	Best     int
}

func (r result) valid() bool {
	if len(r.Score) != 2 || r.Mode < 0 || r.Mode > 1 || r.Opp < 2 || r.Opp > 8 || r.Best < 0 || r.Best > 1000000 {
		return false
	}
	a, b := max(r.Score[0], r.Score[1]), min(r.Score[0], r.Score[1])
	return b >= 0 && a <= 1000000 && a == max(11, b+2)
}

//go:embed sqlite.mjs
var sqlite string

type database string

// Bound process usage even when several devices reconnect at once.
var sqliteLock sync.Mutex

func (db database) query(out any, sql string, args ...any) error {
	sqliteLock.Lock()
	defer sqliteLock.Unlock()
	input, err := json.Marshal(map[string]any{"sql": sql, "args": args})
	if err != nil {
		return err
	}
	cmd := exec.Command("node", "--input-type=module", "-e", sqlite, string(db))
	cmd.Stdin = bytes.NewReader(input)
	cmd.Stderr = os.Stderr
	output, err := cmd.Output()
	if err != nil {
		return err
	}
	if out != nil {
		return json.Unmarshal(output, out)
	}
	return nil
}

func openDB(path string) (database, error) {
	db := database(path)
	return db, db.query(nil, "CREATE TABLE IF NOT EXISTS profiles(id INTEGER PRIMARY KEY, name_key TEXT UNIQUE NOT NULL, state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, last_request TEXT NOT NULL DEFAULT '')")
}

func main() {
	dir := os.Getenv("DATA_DIR")
	if dir == "" {
		dir = "data"
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		log.Fatal(err)
	}
	db, err := openDB(filepath.Join(dir, "pcklbl.db"))
	if err != nil {
		log.Fatal(err)
	}
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = ":8080"
	}
	log.Println("Serving PCKLBL on", addr)
	server := http.Server{Addr: addr, Handler: routes(db), ReadTimeout: 10 * time.Second, WriteTimeout: 30 * time.Second}
	log.Fatal(server.ListenAndServe())
}

type saved struct {
	profile
	Last string
}

func (db database) load(w http.ResponseWriter, id string) []saved {
	sql := "SELECT id,state,revision,last_request AS last FROM profiles"
	args := []any{}
	if id != "" {
		sql += " WHERE id=?"
		args = append(args, id)
	}
	var rows []struct {
		ID       int64
		State    string
		Revision int
		Last     string
	}
	if err := db.query(&rows, sql+" ORDER BY id", args...); err != nil {
		fail(w, err)
		return nil
	}
	games := make([]saved, len(rows))
	for i, row := range rows {
		if err := json.Unmarshal([]byte(row.State), &games[i].profile); err != nil {
			fail(w, err)
			return nil
		}
		games[i].ID = row.ID
		games[i].Revision = row.Revision
		games[i].Last = row.Last
	}
	if id != "" && len(games) == 0 {
		http.Error(w, "Player not found.", 404)
		return nil
	}
	return games
}

func routes(db database) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("GET /", http.FileServer(http.Dir("dist")))
	mux.HandleFunc("GET /api/profiles", func(w http.ResponseWriter, r *http.Request) {
		games := db.load(w, "")
		if games == nil {
			return
		}
		players := make([]profile, len(games))
		for i, g := range games {
			players[i] = g.profile
		}
		send(w, players)
	})
	mux.HandleFunc("POST /api/profiles", func(w http.ResponseWriter, r *http.Request) {
		var body struct{ Name string }
		if !decode(w, r, &body) {
			return
		}
		name := strings.Join(strings.Fields(body.Name), " ")
		if name == "" || utf8.RuneCountInString(name) > 24 || strings.IndexFunc(name, unicode.IsControl) >= 0 {
			http.Error(w, "Enter a name with 1–24 characters.", 400)
			return
		}
		p := profile{Name: name, Career: [2]rating.Record{{R: 3}, {R: 3}}}
		data, _ := json.Marshal(p)
		if err := db.query(&p, "create", name, string(data)); err != nil {
			fail(w, err)
			return
		}
		if p.ID == 0 {
			http.Error(w, "That player already exists.", 409)
			return
		}
		send(w, p)
	})
	mux.HandleFunc("GET /api/profiles/{id}", func(w http.ResponseWriter, r *http.Request) {
		if games := db.load(w, r.PathValue("id")); games != nil {
			send(w, games[0].profile)
		}
	})
	for _, action := range []string{"matches", "ratings/reset", "story"} {
		mux.HandleFunc("POST /api/profiles/{id}/"+action, func(w http.ResponseWriter, r *http.Request) {
			var body result
			body.Revision = -1
			body.Mode = -1
			body.Chapter = -1
			if !decode(w, r, &body) {
				return
			}
			if body.Revision < 0 || action == "matches" && !body.valid() {
				http.Error(w, "Invalid result.", 400)
				return
			}
			games := db.load(w, r.PathValue("id"))
			if games == nil {
				return
			}
			p, last := games[0].profile, games[0].Last
			// The same submission after a lost reply must not award a second result.
			payload, _ := json.Marshal(body)
			request := action + string(payload)
			if last == request {
				send(w, p)
				return
			}
			if p.Revision != body.Revision {
				http.Error(w, "Profile changed on another device. Reload to get the latest save.", 409)
				return
			}
			switch action {
			case "story":
				valid := false
				if body.Choice != "" {
					valid = p.Story.Choose(body.Choice)
				} else if stage, ok := p.Story.Stage(); ok && stage.Rating == body.Opp && body.valid() {
					valid = p.Story.Complete(body.Chapter, body.Mode, [2]int(body.Score), body.Best)
				}
				if !valid {
					http.Error(w, "Invalid story action.", 400)
					return
				}
			case "matches":
				p.Career[body.Mode].Complete(body.Opp, [2]int(body.Score), body.Best)
			case "ratings/reset":
				for i := range p.Career {
					p.Career[i].R = 3
					p.Career[i].ResetAt = p.Career[i].N
				}
			}
			data, _ := json.Marshal(p)
			var updated []struct{ Revision int }
			if err := db.query(&updated, "UPDATE profiles SET state=?, revision=revision+1,last_request=? WHERE id=? AND revision=? RETURNING revision", string(data), request, p.ID, p.Revision); err != nil {
				fail(w, err)
				return
			}
			if len(updated) == 0 {
				http.Error(w, "Concurrent save. Retry or reload.", 409)
				return
			}
			p.Revision = updated[0].Revision
			send(w, p)
		})
	}
	return http.NewCrossOriginProtection().Handler(mux)
}

func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096))
	d.DisallowUnknownFields()
	if r.Header.Get("Content-Type") != "application/json" || d.Decode(v) != nil || d.Decode(new(any)) != io.EOF {
		http.Error(w, "Expected JSON.", 400)
		return false
	}
	return true
}

func send(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Print(err)
	}
}

func fail(w http.ResponseWriter, err error) {
	log.Print(err)
	http.Error(w, "Could not access saved games.", 500)
}
