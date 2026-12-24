package linkpreview

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestFetchJSON(t *testing.T) {
	mux := http.NewServeMux()
	serve := func(path, contentType, cache, body string) {
		mux.HandleFunc(path, func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Type", contentType)
			w.Header().Set("Cache-Control", cache)
			_, _ = w.Write([]byte(body))
		})
	}
	serve("/ok", "application/json; charset=utf-8", "public, max-age=600", `{"a":1}`)
	serve("/ld", "application/ld+json", "max-age=600, no-store", `{}`)
	serve("/html", "text/html", "", `{}`)
	serve("/grande", "application/json", "", `"`+strings.Repeat("a", 200)+`"`)
	mux.HandleFunc("/vai", func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, "/ok", http.StatusFound) })
	srv := httptest.NewServer(mux)
	defer srv.Close()
	client := clientFor(t, srv)

	body, age, err := client.FetchJSON(context.Background(), srv.URL+"/ok", 100)
	if err != nil || string(body) != `{"a":1}` || age != 10*time.Minute {
		t.Errorf("ok = %s, %s, %v", body, age, err)
	}
	if _, age, err := client.FetchJSON(context.Background(), srv.URL+"/ld", 100); err != nil || age != 0 {
		t.Errorf("ld = %s, %v", age, err)
	}
	for path, want := range map[string]error{"/html": ErrNotJSON, "/grande": ErrTooLarge, "/vai": ErrBadStatus, "/nada": ErrBadStatus} {
		if _, _, err := client.FetchJSON(context.Background(), srv.URL+path, 100); !errors.Is(err, want) {
			t.Errorf("%s: %v; quer %v", path, err, want)
		}
	}
	// O cliente de produção recusa a rede interna aqui também.
	if _, _, err := NewSafeClient().FetchJSON(context.Background(), "http://127.0.0.1/x", 100); !errors.Is(err, ErrBlocked) {
		t.Errorf("rede interna: %v", err)
	}
}
