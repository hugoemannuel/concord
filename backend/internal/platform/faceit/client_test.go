package faceit

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

const testKey = "chave-secreta-de-teste"

// fakeFaceit responde cada caminho com o handler dado e guarda o que
// recebeu. Os corpos seguem os schemas do swagger oficial
// (https://open.faceit.com/data/v4/docs/swagger.json: Player,
// MatchHistoryList, MatchHistory, MatchResult, HistoryFaction); a
// documentação não traz exemplo de resposta.
type fakeFaceit struct {
	mu      sync.Mutex
	srv     *httptest.Server
	routes  map[string]http.HandlerFunc
	auth    []string
	queries []string
}

func newFake(t *testing.T) *fakeFaceit {
	f := &fakeFaceit{routes: map[string]http.HandlerFunc{}}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.mu.Lock()
		f.auth = append(f.auth, r.Header.Get("Authorization"))
		f.queries = append(f.queries, r.URL.RawQuery)
		h, ok := f.routes[r.URL.EscapedPath()]
		f.mu.Unlock()
		if !ok {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		h(w, r)
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeFaceit) client() *Client {
	return NewWithBase(f.srv.URL+"/data/v4", testKey, f.srv.Client())
}

func reply(status int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		w.Write([]byte(body))
	}
}

func TestPlayerByNickname(t *testing.T) {
	f := newFake(t)
	f.routes["/data/v4/players"] = reply(200, `{"player_id":"p-1","nickname":"s1mple","games":{"cs2":{"game_player_id":"76561198034202275","skill_level":10}}}`)
	p, err := f.client().PlayerByNickname(context.Background(), "s1mple")
	if err != nil || p != (Player{ID: "p-1", Nickname: "s1mple"}) {
		t.Fatalf("jogador = %+v, %v", p, err)
	}
	if f.auth[0] != "Bearer "+testKey || f.queries[0] != "nickname=s1mple" {
		t.Fatalf("pedido = %q %q", f.auth[0], f.queries[0])
	}
	f.routes["/data/v4/players"] = reply(200, `{"nickname":"x"}`)
	if _, err := f.client().PlayerByNickname(context.Background(), "x"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("sem player_id: %v", err)
	}
	delete(f.routes, "/data/v4/players")
	if _, err := f.client().PlayerByNickname(context.Background(), "a&b=c"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("404: %v", err)
	}
	if f.queries[2] != "nickname=a%26b%3Dc" {
		t.Fatalf("nickname escapado = %q", f.queries[2])
	}
}

const historyBody = `{"items":[
 {"match_id":"1-b","status":"FINISHED","started_at":1797130000,"finished_at":1797132400,"game_id":"cs2",
  "results":{"winner":"faction2","score":{"faction1":0,"faction2":1}},
  "teams":{"faction1":{"team_id":"t1","players":[{"player_id":"p-1","nickname":"s1mple"}]},
           "faction2":{"team_id":"t2","players":[{"player_id":"p-9","nickname":"outro"}]}}},
 {"match_id":"1-a","status":"FINISHED","started_at":1797120000000,"finished_at":1797122400000,
  "results":{"winner":"faction1"},
  "teams":{"faction1":{"players":[{"player_id":"p-1"}]},"faction2":{"players":[{"player_id":"p-9"}]}}}
],"start":0,"end":2,"from":1797110000,"to":1797140000}`

func TestHistory(t *testing.T) {
	f := newFake(t)
	f.routes["/data/v4/players/p-1/history"] = reply(200, historyBody)
	from := time.Unix(1797110000, 0)
	got, err := f.client().History(context.Background(), "p-1", from)
	if err != nil || len(got) != 2 {
		t.Fatalf("histórico = %+v, %v", got, err)
	}
	if f.queries[0] != "from=1797110000&game=cs2&limit=100" {
		t.Fatalf("query = %q", f.queries[0])
	}
	m := got[0]
	if m.ID != "1-b" || m.Status != "FINISHED" || m.Winner != "faction2" || !m.StartedAt.Equal(time.Unix(1797130000, 0)) ||
		!m.FinishedAt.Equal(time.Unix(1797132400, 0)) || m.Teams["faction1"][0] != "p-1" || m.Teams["faction2"][0] != "p-9" {
		t.Fatalf("1ª = %+v", m)
	}
	// Horário em milissegundos (a unidade não está documentada): o mesmo instante.
	if !got[1].StartedAt.Equal(time.Unix(1797120000, 0)) || !got[1].FinishedAt.Equal(time.Unix(1797122400, 0)) {
		t.Fatalf("2ª = %+v", got[1])
	}
}

func TestUnixOf(t *testing.T) {
	if !unixOf(0).IsZero() || !unixOf(-1).IsZero() {
		t.Fatal("zero")
	}
	if !unixOf(1797130000).Equal(unixOf(1797130000000)) {
		t.Fatal("segundos e milissegundos")
	}
}

func TestErrosSemAChave(t *testing.T) {
	f := newFake(t)
	f.routes["/data/v4/players/a/history"] = reply(503, `oops`)
	f.routes["/data/v4/players/b/history"] = reply(401, `{}`)
	f.routes["/data/v4/players/c/history"] = reply(200, `{nada`)
	f.routes["/data/v4/players/d/history"] = reply(400, ``)
	c := f.client()
	cases := map[string]error{"a": ErrUnavailable, "b": ErrUnauthorized, "c": nil, "d": nil}
	for id, want := range cases {
		_, err := c.History(context.Background(), id, time.Now())
		if err == nil || (want != nil && !errors.Is(err, want)) || strings.Contains(err.Error(), testKey) {
			t.Fatalf("%s: %v", id, err)
		}
	}
	dead := NewWithBase("http://127.0.0.1:1", testKey, &http.Client{Timeout: time.Second})
	if _, err := dead.History(context.Background(), "a", time.Now()); !errors.Is(err, ErrUnavailable) || strings.Contains(err.Error(), testKey) {
		t.Fatalf("rede: %v", err)
	}
}

func TestLimiteDeTaxa(t *testing.T) {
	f := newFake(t)
	f.routes["/data/v4/players/a/history"] = func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Retry-After", "9")
		w.WriteHeader(http.StatusTooManyRequests)
	}
	f.routes["/data/v4/players/b/history"] = reply(429, ``)
	now := time.Date(2026, 12, 15, 12, 0, 0, 0, time.UTC)
	c := f.client()
	c.lim.WithClock(func() time.Time { return now }, nil)
	_, err := c.History(context.Background(), "a", now)
	if !errors.Is(err, ErrRateLimited) || RetryAfter(err) != 9*time.Second || !strings.Contains(err.Error(), "espere") {
		t.Fatalf("429: %v", err)
	}
	if _, err := c.History(context.Background(), "a", now); RetryAfter(err) != 9*time.Second || len(f.auth) != 1 {
		t.Fatalf("durante a espera: %v", err)
	}
	now = now.Add(9 * time.Second)
	if _, err := c.History(context.Background(), "b", now); RetryAfter(err) != time.Minute {
		t.Fatalf("sem Retry-After: %v", err)
	}
	if RetryAfter(errors.New("x")) != 0 {
		t.Fatal("erro comum")
	}
	if New("k").base != DefaultBase {
		t.Fatal("base")
	}
}
