package riot

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/riotapi"
)

// Os testes do TFT usam o servidor falso com o contrato do reference da
// Riot (spectator-tft-v5 e tft-match-v1); nenhuma chave com acesso ao TFT
// conferiu as respostas de verdade.

// newTestTFT: o resolver do TFT com a conta vinculada do LoL (fakeStore) e
// a chave do TFT no servidor falso. sameKey: as duas chaves são iguais.
func newTestTFT(t *testing.T, sameKey bool) (*TFT, *fakeStore, *fakeRiot) {
	lol, st, _ := newTestService(t)
	f := newFakeRiot(t)
	api := riotapi.NewWithBase("RGAPI-tft", func(route string) string { return f.srv.URL + "/" + route }, f.srv.Client())
	return NewTFT(lol, api, sameKey, func() time.Time { return testNow }), st, f
}

var _ palpite.Resolver = (*TFT)(nil)

// Chave do TFT igual à do LoL: o PUUID gravado serve e a Riot nem é
// consultada.
func TestTFTAccountMesmaChaveUsaOPUUIDGravado(t *testing.T) {
	tft, st, f := newTestTFT(t, true)
	st.accounts["u1"] = Account{UserID: "u1", RiotID: "Mugis#BR1", PUUID: "p-lol", Platform: "br1"}
	acc, ok, err := tft.Account(context.Background(), "u1")
	if err != nil || !ok || acc != (palpite.GameAccount{Label: "Mugis#BR1", PUUID: "p-lol", Platform: "br1"}) {
		t.Fatalf("conta = %+v %v %v", acc, ok, err)
	}
	if len(f.seen) != 0 {
		t.Fatalf("consultou a Riot: %v", f.seen)
	}
}

// Chaves diferentes: o PUUID é cifrado por chave, então o do TFT vem do
// account-v1 pelo Riot ID gravado, com a chave do TFT, na rota regional.
func TestTFTAccountChaveDiferentePegaOPUUIDDoTFT(t *testing.T) {
	tft, st, f := newTestTFT(t, false)
	ctx := context.Background()
	st.accounts["u1"] = Account{UserID: "u1", RiotID: "Mugis Ok#BR1", PUUID: "p-lol", Platform: "br1"}
	f.on("/americas/riot/account/v1/accounts/by-riot-id/Mugis%20Ok/BR1", 200, `{"puuid":"p-tft","gameName":"Mugis Ok","tagLine":"BR1"}`)
	acc, ok, err := tft.Account(ctx, "u1")
	if err != nil || !ok || acc != (palpite.GameAccount{Label: "Mugis Ok#BR1", PUUID: "p-tft", Platform: "br1"}) {
		t.Fatalf("conta = %+v %v %v", acc, ok, err)
	}
	// Sem conta vinculada: nem consulta a Riot.
	before := len(f.seen)
	if _, ok, err := tft.Account(ctx, "ninguem"); err != nil || ok || len(f.seen) != before {
		t.Fatalf("sem conta = %v %v (%d pedidos)", ok, err, len(f.seen)-before)
	}
	// Riot ID que a Riot não acha mais (trocou de nome) ou Riot fora: erro
	// (o palpite tft não abre).
	st.accounts["u2"] = Account{UserID: "u2", RiotID: "Sumiu#BR1", PUUID: "p-2", Platform: "br1"}
	if _, _, err := tft.Account(ctx, "u2"); err == nil {
		t.Fatal("Riot ID não achado sem erro")
	}
	// Riot ID gravado que não se lê: erro, sem consultar a Riot.
	st.accounts["u3"] = Account{UserID: "u3", RiotID: "sem-tag", PUUID: "p-3", Platform: "br1"}
	before = len(f.seen)
	if _, _, err := tft.Account(ctx, "u3"); err == nil || len(f.seen) != before {
		t.Fatalf("Riot ID inválido = %v", err)
	}
	// Erro do banco volta como veio.
	st.err = errors.New("banco fora")
	if _, _, err := tft.Account(ctx, "u1"); err == nil {
		t.Fatal("erro do banco sumiu")
	}
}

func TestTFTLinkedEhODoLoL(t *testing.T) {
	tft, st, f := newTestTFT(t, false)
	st.accounts["mugis"] = Account{UserID: "mugis", RiotID: "Mugis#BR1"}
	if got, err := tft.Linked(context.Background(), []string{"ana", "mugis"}); err != nil || len(got) != 1 || got[0] != "mugis" {
		t.Fatalf("vinculados = %v, %v", got, err)
	}
	if len(f.seen) != 0 {
		t.Fatalf("consultou a Riot: %v", f.seen)
	}
}

// Só normal (1090), ranqueada (1100) e Double Up (1160) têm resultado
// automático; PvE (1220), personalizadas (3000, 3020) e o resto não.
func TestTFTFindFilas(t *testing.T) {
	tft, _, f := newTestTFT(t, true)
	ctx := context.Background()
	cases := []struct {
		queue       int
		gameType    string
		unsupported bool
	}{
		{1090, "MATCHED", false},
		{1100, "MATCHED", false},
		{1160, "MATCHED", false},
		{1220, "MATCHED", true},
		{3000, "CUSTOM_GAME", true},
		{3020, "CUSTOM_GAME", true},
		{1100, "CUSTOM_GAME", true},
		{0, "", true},
	}
	for i, c := range cases {
		puuid := fmt.Sprintf("q-%d", i)
		f.on("/br1/lol/spectator/tft/v5/active-games/by-puuid/"+puuid, 200,
			fmt.Sprintf(`{"gameId":%d,"platformId":"BR1","gameType":%q,"gameQueueConfigId":%d,"gameStartTime":1764790000000,"gameLength":12}`, 100+i, c.gameType, c.queue))
		m, found, err := tft.Find(ctx, palpite.GameAccount{PUUID: puuid, Platform: "br1"})
		if err != nil || !found || m.Ref != fmt.Sprintf("BR1_%d", 100+i) || m.Queue != c.queue || m.Unsupported != c.unsupported ||
			m.LengthSeconds != 12 || !m.StartedAt.Equal(time.UnixMilli(1764790000000)) {
			t.Errorf("fila %d %s = %+v %v %v", c.queue, c.gameType, m, found, err)
		}
	}
}

func TestTFTFindSemPartidaCarregandoEErros(t *testing.T) {
	tft, _, f := newTestTFT(t, true)
	ctx := context.Background()
	f.on("/kr/lol/spectator/tft/v5/active-games/by-puuid/p-1", 200, `{"gameId":5,"platformId":"","gameQueueConfigId":1100,"gameStartTime":0,"gameLength":30}`)
	m, found, err := tft.Find(ctx, palpite.GameAccount{PUUID: "p-1", Platform: "kr"})
	if err != nil || !found || m.Ref != "KR_5" || !m.StartedAt.Equal(testNow.Add(-30*time.Second)) {
		t.Fatalf("carregando = %+v %v %v", m, found, err)
	}
	if _, found, err := tft.Find(ctx, palpite.GameAccount{PUUID: "p-2", Platform: "kr"}); err != nil || found {
		t.Fatalf("sem partida = %v %v", found, err)
	}
	if _, found, err := tft.Find(ctx, palpite.GameAccount{}); err != nil || found {
		t.Fatalf("sem conta = %v %v", found, err)
	}
	f.on("/kr/lol/spectator/tft/v5/active-games/by-puuid/p-3", 429, `{}`)
	var rl *palpite.RateLimitedError
	if _, _, err := tft.Find(ctx, palpite.GameAccount{PUUID: "p-3", Platform: "kr"}); !errors.As(err, &rl) || rl.RetryAfter <= 0 {
		t.Fatalf("429 = %v", err)
	}
}

// Top 4 é vitória (opção a), 5º a 8º é derrota (b); a conta fora da
// partida ou colocação fora de 1 a 8 anula; não publicada é pendente.
func TestTFTResult(t *testing.T) {
	tft, _, f := newTestTFT(t, true)
	ctx := context.Background()
	acc := palpite.GameAccount{PUUID: "p-1", Platform: "br1"}
	match := func(placement int) string {
		return fmt.Sprintf(`{"info":{"game_length":1900.5,"queue_id":1100,"queueId":1100,"participants":[{"puuid":"p-9","placement":1,"win":true},{"puuid":"p-1","placement":%d}]}}`, placement)
	}
	cases := map[int]palpite.Outcome{1: palpite.OutcomeWin, 4: palpite.OutcomeWin, 5: palpite.OutcomeLoss, 8: palpite.OutcomeLoss, 0: palpite.OutcomeVoid, 9: palpite.OutcomeVoid}
	for placement, want := range cases {
		ref := fmt.Sprintf("BR1_%d", 10+placement)
		f.on("/americas/tft/match/v1/matches/"+ref, 200, match(placement))
		if got, err := tft.Result(ctx, acc, ref); err != nil || got != want {
			t.Errorf("%dº = %v, %v; quer %v", placement, got, err, want)
		}
	}
	f.on("/americas/tft/match/v1/matches/BR1_2", 200, `{"info":{"participants":[{"puuid":"p-9","placement":1}]}}`)
	if got, err := tft.Result(ctx, acc, "BR1_2"); err != nil || got != palpite.OutcomeVoid {
		t.Fatalf("fora da partida = %v, %v", got, err)
	}
	if got, err := tft.Result(ctx, acc, "BR1_3"); err != nil || got != palpite.OutcomePending {
		t.Fatalf("não publicada = %v, %v", got, err)
	}
	if got, err := tft.Result(ctx, palpite.GameAccount{}, "BR1_11"); err != nil || got != palpite.OutcomeVoid {
		t.Fatalf("sem conta = %v, %v", got, err)
	}
	f.on("/americas/tft/match/v1/matches/BR1_4", 503, `{}`)
	if got, err := tft.Result(ctx, acc, "BR1_4"); err == nil || got != palpite.OutcomePending {
		t.Fatalf("Riot fora = %v, %v", got, err)
	}
}

func TestPlacementOutcome(t *testing.T) {
	for n, want := range map[int]palpite.Outcome{-1: palpite.OutcomeVoid, 0: palpite.OutcomeVoid, 1: palpite.OutcomeWin, 2: palpite.OutcomeWin,
		3: palpite.OutcomeWin, 4: palpite.OutcomeWin, 5: palpite.OutcomeLoss, 6: palpite.OutcomeLoss, 7: palpite.OutcomeLoss, 8: palpite.OutcomeLoss, 9: palpite.OutcomeVoid} {
		if got := placementOutcome(n); got != want {
			t.Errorf("%d = %v, quer %v", n, got, want)
		}
	}
}
