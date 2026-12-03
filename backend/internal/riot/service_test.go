package riot

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/riotapi"
)

type fakeStore struct {
	mu       sync.Mutex
	accounts map[string]Account
	err      error
}

func newFakeStore() *fakeStore { return &fakeStore{accounts: map[string]Account{}} }

func (f *fakeStore) Get(_ context.Context, userID string) (Account, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a, ok := f.accounts[userID]
	return a, ok, f.err
}

func (f *fakeStore) Save(_ context.Context, a Account) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.accounts[a.UserID] = a
	return f.err
}

func (f *fakeStore) Linked(_ context.Context, userIDs []string) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for _, id := range userIDs {
		if _, ok := f.accounts[id]; ok {
			out = append(out, id)
		}
	}
	return out, f.err
}

func (f *fakeStore) Delete(_ context.Context, userID string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.accounts, userID)
	return f.err
}

// fakeRiot: servidor falso da Riot. A base de cada rota é <srv>/<rota>.
type fakeRiot struct {
	mu     sync.Mutex
	srv    *httptest.Server
	routes map[string]func(w http.ResponseWriter)
	seen   []string
}

func newFakeRiot(t *testing.T) *fakeRiot {
	f := &fakeRiot{routes: map[string]func(w http.ResponseWriter){}}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.mu.Lock()
		f.seen = append(f.seen, r.URL.EscapedPath())
		h, ok := f.routes[r.URL.EscapedPath()]
		f.mu.Unlock()
		if !ok {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		h(w)
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeRiot) on(path string, status int, body string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.routes[path] = func(w http.ResponseWriter) {
		if status == http.StatusTooManyRequests {
			w.Header().Set("Retry-After", "3")
		}
		w.WriteHeader(status)
		w.Write([]byte(body))
	}
}

var testNow = time.Date(2026, 12, 3, 20, 0, 0, 0, time.UTC)

func newTestService(t *testing.T) (*Service, *fakeStore, *fakeRiot) {
	f := newFakeRiot(t)
	api := riotapi.NewWithBase("RGAPI-teste", func(route string) string { return f.srv.URL + "/" + route }, f.srv.Client())
	st := newFakeStore()
	return NewService(st, api, func() time.Time { return testNow }), st, f
}

func TestParseRiotID(t *testing.T) {
	ok := map[string][2]string{
		"Mugis#BR1":          {"Mugis", "BR1"},
		" Hide on bush#KR1 ": {"Hide on bush", "KR1"},
		"Ãé ç#BR12":          {"Ãé ç", "BR12"},
	}
	for raw, want := range ok {
		name, tag, err := ParseRiotID(raw)
		if err != nil || name != want[0] || tag != want[1] {
			t.Errorf("%q = %q %q %v", raw, name, tag, err)
		}
	}
	for _, raw := range []string{"", "Mugis", "Mu#BR1", "Mugis#B1", "Mugis#BR1234", strings.Repeat("a", 17) + "#BR1", "Mu\ngis#BR1", "Mugis#B R1", "Mugis#BR#1", "#BR1"} {
		if _, _, err := ParseRiotID(raw); !errors.Is(err, ErrInvalidRiotID) {
			t.Errorf("%q: %v", raw, err)
		}
	}
}

func TestLinkViewUnlink(t *testing.T) {
	s, st, f := newTestService(t)
	ctx := context.Background()
	f.on("/americas/riot/account/v1/accounts/by-riot-id/mugis/br1", 200, `{"puuid":"p-1","gameName":"Mugis","tagLine":"BR1"}`)
	v, err := s.View(ctx, "u1")
	if err != nil || !v.Enabled || v.Linked || v.Platform != "br1" || len(v.Platforms) != 11 {
		t.Fatalf("antes = %+v, %v", v, err)
	}
	v, err = s.Link(ctx, "u1", LinkInput{RiotID: "mugis#br1"})
	if err != nil || !v.Linked || v.RiotID != "Mugis#BR1" || v.Platform != "br1" {
		t.Fatalf("vinculou = %+v, %v", v, err)
	}
	if a := st.accounts["u1"]; a.PUUID != "p-1" || a.Platform != "br1" {
		t.Fatalf("gravado = %+v", a)
	}
	v, err = s.Unlink(ctx, "u1")
	if err != nil || v.Linked || st.accounts["u1"].PUUID != "" {
		t.Fatalf("desvinculou = %+v, %v", v, err)
	}
}

func TestLinkRegiaoDaPlataformaEErros(t *testing.T) {
	s, _, f := newTestService(t)
	ctx := context.Background()
	f.on("/europe/riot/account/v1/accounts/by-riot-id/Fulano/EUW", 200, `{"puuid":"p-2","gameName":"Fulano","tagLine":"EUW"}`)
	if v, err := s.Link(ctx, "u1", LinkInput{RiotID: "Fulano#EUW", Platform: "EUW1"}); err != nil || v.Platform != "euw1" {
		t.Fatalf("euw1 = %+v, %v", v, err)
	}
	f.on("/americas/riot/account/v1/accounts/by-riot-id/Lento/BR1", 429, `{}`)
	// Em ordem: depois do 429 o cliente segura a rota até o Retry-After.
	cases := []struct {
		name string
		in   LinkInput
		want error
	}{
		{"plataforma desconhecida", LinkInput{RiotID: "Mugis#BR1", Platform: "xx9"}, ErrInvalidRiotID},
		{"sem tag", LinkInput{RiotID: "Mugis"}, ErrInvalidRiotID},
		{"não existe", LinkInput{RiotID: "Ninguem#BR1"}, ErrRiotNotFound},
		{"429", LinkInput{RiotID: "Lento#BR1"}, ErrRateLimited},
	}
	for _, c := range cases {
		if _, err := s.Link(ctx, "u2", c.in); !errors.Is(err, c.want) {
			t.Errorf("%s: %v", c.name, err)
		}
	}
	off := NewService(newFakeStore(), nil, nil)
	if _, err := off.Link(ctx, "u1", LinkInput{RiotID: "Mugis#BR1"}); !errors.Is(err, ErrDisabled) {
		t.Fatalf("desligado: %v", err)
	}
	if v, err := off.View(ctx, "u1"); err != nil || v.Enabled {
		t.Fatalf("view desligado = %+v, %v", v, err)
	}
}

func TestFind(t *testing.T) {
	s, st, f := newTestService(t)
	ctx := context.Background()
	st.accounts["u1"] = Account{UserID: "u1", RiotID: "Mugis#BR1", PUUID: "p-1", Platform: "br1"}
	st.accounts["u2"] = Account{UserID: "u2", RiotID: "Outro#BR1", PUUID: "p-2", Platform: "br1"}
	f.on("/br1/lol/spectator/v5/active-games/by-summoner/p-1", 200, `{"gameId":42,"platformId":"BR1","gameType":"MATCHED_GAME","gameQueueConfigId":420,"gameStartTime":1764790000000,"gameLength":61}`)
	f.on("/br1/lol/spectator/v5/active-games/by-summoner/p-2", 200, `{"gameId":43,"platformId":"","gameType":"MATCHED_GAME","gameQueueConfigId":450,"gameStartTime":0,"gameLength":30}`)

	acc, ok, err := s.Account(ctx, "u1")
	if err != nil || !ok || acc != (palpite.GameAccount{Label: "Mugis#BR1", PUUID: "p-1", Platform: "br1"}) {
		t.Fatalf("conta = %+v %v %v", acc, ok, err)
	}
	if _, ok, err := s.Account(ctx, "ninguem"); err != nil || ok {
		t.Fatalf("sem conta = %v %v", ok, err)
	}
	m, found, err := s.Find(ctx, acc)
	if err != nil || !found || m.Ref != "BR1_42" || m.LengthSeconds != 61 || !m.StartedAt.Equal(time.UnixMilli(1764790000000)) ||
		m.Queue != 420 || m.GameType != "MATCHED_GAME" || m.Unsupported {
		t.Fatalf("partida = %+v %v %v", m, found, err)
	}
	m, found, err = s.Find(ctx, palpite.GameAccount{PUUID: "p-2", Platform: "br1"})
	if err != nil || !found || m.Ref != "BR1_43" || !m.StartedAt.Equal(testNow.Add(-30*time.Second)) || m.Unsupported {
		t.Fatalf("carregando = %+v %v %v", m, found, err)
	}
	if _, found, err := s.Find(ctx, palpite.GameAccount{PUUID: "p-3", Platform: "br1"}); err != nil || found {
		t.Fatalf("sem partida = %v %v", found, err)
	}
	if _, found, err := s.Find(ctx, palpite.GameAccount{}); err != nil || found {
		t.Fatalf("sem conta = %v %v", found, err)
	}
}

// Só as filas cujo resultado sai no match-v5 servem para o modo
// automático: a fila 3100 (vista no teste de ponta a ponta) e a partida
// personalizada não aparecem lá, e o palpite ficaria preso 3 h.
func TestFindFilaSemResultadoNoMatchV5(t *testing.T) {
	s, _, f := newTestService(t)
	ctx := context.Background()
	game := func(queue int, gameType string) string {
		return fmt.Sprintf(`{"gameId":7,"platformId":"BR1","gameType":%q,"gameQueueConfigId":%d,"gameStartTime":1764790000000,"gameLength":10}`, gameType, queue)
	}
	cases := []struct {
		queue       int
		gameType    string
		unsupported bool
	}{
		{420, "MATCHED_GAME", false}, // ranqueada solo/duo
		{440, "MATCHED_GAME", false}, // ranqueada flex
		{400, "MATCHED_GAME", false}, // escolha alternada
		{430, "MATCHED_GAME", false}, // às cegas
		{490, "MATCHED_GAME", false}, // partida rápida
		{450, "MATCHED_GAME", false}, // ARAM
		{700, "MATCHED_GAME", false}, // Clash
		{3100, "MATCHED_GAME", true},
		{0, "CUSTOM_GAME", true},
		{420, "CUSTOM_GAME", true},
		{1700, "MATCHED_GAME", true}, // Arena (outro mapa)
	}
	for i, c := range cases {
		puuid := fmt.Sprintf("q-%d", i)
		f.on("/br1/lol/spectator/v5/active-games/by-summoner/"+puuid, 200, game(c.queue, c.gameType))
		m, found, err := s.Find(ctx, palpite.GameAccount{PUUID: puuid, Platform: "br1"})
		if err != nil || !found || m.Queue != c.queue || m.GameType != c.gameType || m.Unsupported != c.unsupported {
			t.Errorf("fila %d %s = %+v %v %v", c.queue, c.gameType, m, found, err)
		}
	}
}

func TestResult(t *testing.T) {
	s, _, f := newTestService(t)
	ctx := context.Background()
	acc := palpite.GameAccount{PUUID: "p-1", Platform: "br1"}
	match := func(win, surrender bool, duration string) string {
		w, sur := "false", "false"
		if win {
			w = "true"
		}
		if surrender {
			sur = "true"
		}
		return `{"info":{"gameDuration":` + duration + `,"participants":[{"puuid":"p-9","win":true},{"puuid":"p-1","win":` + w + `,"gameEndedInEarlySurrender":` + sur + `}]}}`
	}
	f.on("/americas/lol/match/v5/matches/BR1_1", 200, match(true, false, "1800"))
	f.on("/americas/lol/match/v5/matches/BR1_2", 200, match(false, false, "1800"))
	f.on("/americas/lol/match/v5/matches/BR1_3", 200, match(false, true, "200"))
	f.on("/americas/lol/match/v5/matches/BR1_4", 200, match(false, true, "1200"))
	f.on("/americas/lol/match/v5/matches/BR1_5", 200, `{"info":{"gameDuration":1800,"participants":[{"puuid":"p-9","win":true}]}}`)
	cases := map[string]palpite.Outcome{
		"BR1_1": palpite.OutcomeWin,
		"BR1_2": palpite.OutcomeLoss,
		"BR1_3": palpite.OutcomeVoid, // remake
		"BR1_4": palpite.OutcomeLoss, // rendição normal
		"BR1_5": palpite.OutcomeVoid, // a conta não está na partida
		"BR1_6": palpite.OutcomePending,
	}
	for ref, want := range cases {
		if got, err := s.Result(ctx, acc, ref); err != nil || got != want {
			t.Errorf("%s = %v, %v", ref, got, err)
		}
	}
	if got, err := s.Result(ctx, palpite.GameAccount{}, "BR1_1"); err != nil || got != palpite.OutcomeVoid {
		t.Fatalf("sem conta = %v, %v", got, err)
	}
}

// Review Focus 4: 429 da Riot é pendente com erro (o palpite adia), nunca
// um resultado.
func TestResultComRiotLimitadaFicaPendente(t *testing.T) {
	s, st, f := newTestService(t)
	ctx := context.Background()
	acc := palpite.GameAccount{PUUID: "p-1", Platform: "kr"}
	f.on("/asia/lol/match/v5/matches/KR_1", 429, `{}`)
	got, err := s.Result(ctx, acc, "KR_1")
	var rl *palpite.RateLimitedError
	if got != palpite.OutcomePending || !errors.Is(err, riotapi.ErrRateLimited) || !errors.As(err, &rl) || rl.RetryAfter != 3*time.Second {
		t.Fatalf("429 = %v, %v", got, err)
	}
	// Achar a partida também diz quanto esperar (o cliente ainda segura o
	// que sobrou dos 3 s).
	f.on("/kr/lol/spectator/v5/active-games/by-summoner/p-1", 429, `{}`)
	if _, _, err := s.Find(ctx, acc); !errors.As(err, &rl) || rl.RetryAfter <= 0 || rl.RetryAfter > 3*time.Second {
		t.Fatalf("find 429 = %v", err)
	}
	// Outro erro (o cliente novo não está segurando pelo 429) volta como veio.
	s2, _, f2 := newTestService(t)
	f2.on("/kr/lol/spectator/v5/active-games/by-summoner/p-1", 500, `{}`)
	if _, _, err := s2.Find(ctx, acc); err == nil || errors.As(err, &rl) {
		t.Fatalf("find 500 = %v", err)
	}
	off := NewService(st, nil, nil)
	if _, _, err := off.Find(ctx, acc); !errors.Is(err, ErrDisabled) {
		t.Fatalf("desligado: %v", err)
	}
	if got, err := off.Result(ctx, acc, "KR_1"); got != palpite.OutcomePending || !errors.Is(err, ErrDisabled) {
		t.Fatalf("desligado = %v, %v", got, err)
	}
}

// Chave recusada (401/403) ou Riot com 5xx na procura e no resultado: erro
// com a partida não achada e o resultado pendente (o palpite adia), nunca
// anulado.
func TestFindEResultComChaveRecusadaOuRiotForaFicamPendentes(t *testing.T) {
	ctx := context.Background()
	acc := palpite.GameAccount{PUUID: "p-1", Platform: "br1"}
	for _, status := range []int{401, 403, 500, 503} {
		s, _, f := newTestService(t)
		f.on("/br1/lol/spectator/v5/active-games/by-summoner/p-1", status, `{}`)
		f.on("/americas/lol/match/v5/matches/BR1_1", status, `{}`)
		if _, found, err := s.Find(ctx, acc); err == nil || found {
			t.Errorf("find %d = %v %v", status, found, err)
		}
		if got, err := s.Result(ctx, acc, "BR1_1"); err == nil || got != palpite.OutcomePending {
			t.Errorf("result %d = %v %v", status, got, err)
		}
	}
}

// A conta fica fixa no palpite: revincular com outra conta da mesma
// partida (o adversário de rota) ou desvincular não muda o resultado.
func TestResultSegueAContaFixada(t *testing.T) {
	s, st, f := newTestService(t)
	ctx := context.Background()
	st.accounts["u1"] = Account{UserID: "u1", RiotID: "Mugis#BR1", PUUID: "p-1", Platform: "br1"}
	pinned, _, _ := s.Account(ctx, "u1")
	f.on("/americas/lol/match/v5/matches/BR1_1", 200,
		`{"info":{"gameDuration":1800,"participants":[{"puuid":"p-1","win":false},{"puuid":"p-9","win":true}]}}`)
	st.accounts["u1"] = Account{UserID: "u1", RiotID: "Rival#BR1", PUUID: "p-9", Platform: "br1"}
	if got, err := s.Result(ctx, pinned, "BR1_1"); err != nil || got != palpite.OutcomeLoss {
		t.Fatalf("revinculou = %v, %v", got, err)
	}
	delete(st.accounts, "u1")
	if got, err := s.Result(ctx, pinned, "BR1_1"); err != nil || got != palpite.OutcomeLoss {
		t.Fatalf("desvinculou = %v, %v", got, err)
	}
}

func TestLinkedSoComAIntegracaoLigada(t *testing.T) {
	on, st, f := newTestService(t)
	st.accounts["mugis"] = Account{UserID: "mugis", RiotID: "Mugis#BR1"}
	ctx := context.Background()
	if got, err := on.Linked(ctx, []string{"ana", "mugis"}); err != nil || len(got) != 1 || got[0] != "mugis" {
		t.Fatalf("ligada = %v, %v", got, err)
	}
	off := NewService(st, nil, nil)
	if got, err := off.Linked(ctx, []string{"mugis"}); err != nil || len(got) != 0 {
		t.Fatalf("desligada = %v, %v", got, err)
	}
	if len(f.seen) != 0 {
		t.Fatalf("consultou a Riot: %v", f.seen)
	}
}

func TestValidIDsSoUUID(t *testing.T) {
	id := "6f1c1a52-1b2f-4a8e-9a5e-2f0d3c4b5a69"
	if got := validIDs([]string{"nao-e-uuid", id, ""}); len(got) != 1 || got[0] != id {
		t.Fatalf("ids = %v", got)
	}
	if got := validIDs(nil); len(got) != 0 {
		t.Fatalf("nenhum = %v", got)
	}
}
