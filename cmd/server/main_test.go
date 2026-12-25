package main

import (
	"encoding/json"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
)

func TestHousehold(t *testing.T) {
	path := filepath.Join(t.TempDir(), "pcklbl.db")
	db, err := openDB(path)
	if err != nil {
		t.Fatal(err)
	}
	handler := routes(db)
	call := func(url, body string, status int) profile {
		t.Helper()
		method := "GET"
		if body != "" {
			method = "POST"
		}
		req := httptest.NewRequest(method, "/api/profiles"+url, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		if w.Code != status {
			t.Fatalf("%s: %d %s", url, w.Code, w.Body)
		}
		var p profile
		if status == 200 {
			if err := json.Unmarshal(w.Body.Bytes(), &p); err != nil {
				t.Fatal(err)
			}
		}
		return p
	}
	call("", `{"name":"  Ace  "}`, 200)
	call("", `{"name":"ＡＣＥ"}`, 409)
	sam := call("", `{"name":"Sam"}`, 200)
	call("/3", "", 404)
	call("/1/matches", `{"revision":0,"mode":1,"opp":3,"score":[11,10]}`, 400)
	body := `{"revision":0,"mode":1,"opp":3,"score":[12,10],"best":8}`
	ace := call("/1/matches", body, 200)
	if r := ace.Career[1]; r.W != 1 || r.N != 1 || r.R <= 3 || r.Best != 8 || ace.Career[0].N != 0 {
		t.Fatal(ace)
	}
	if call("/1/matches", body, 200) != ace {
		t.Fatal("duplicate result")
	}
	call("/1/ratings/reset", `{"revision":0}`, 409)
	reset := call("/1/ratings/reset", `{"revision":1}`, 200)
	if r := reset.Career[1]; r.R != 3 || r.ResetAt != 1 || r.W != 1 || r.Best != 8 {
		t.Fatal(reset)
	}
	db, err = openDB(path)
	if err != nil {
		t.Fatal(err)
	}
	handler = routes(db)
	if call("/1", "", 200) != reset || call("/2", "", 200) != sam {
		t.Fatal("persistence or profile isolation")
	}
}
