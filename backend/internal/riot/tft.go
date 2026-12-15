package riot

import (
	"context"
	"fmt"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/riotapi"
)

// TFTAPI: o que o resolver do TFT usa do riotapi.Client (o da chave do
// TFT, RIOT_TFT_API_KEY).
type TFTAPI interface {
	AccountByRiotID(ctx context.Context, region, gameName, tagLine string) (riotapi.Account, error)
	TFTActiveGame(ctx context.Context, platform, puuid string) (riotapi.Game, bool, error)
	TFTMatch(ctx context.Context, region, matchID string) (riotapi.TFTMatch, bool, error)
}

// linkedAccounts: a conta da Riot vinculada (riot_contas, pelo Service do
// LoL): a de agora e quem tem.
type linkedAccounts interface {
	Account(ctx context.Context, userID string) (palpite.GameAccount, bool, error)
	Linked(ctx context.Context, userIDs []string) ([]string, error)
}

// TFT implementa palpite.Resolver para o Teamfight Tactics: acha a partida
// em andamento (spectator-tft-v5) e lê a colocação (tft-match-v1). A conta
// é a vinculada para o LoL; o PUUID é cifrado por chave, então com chaves
// diferentes o do TFT vem do account-v1 na abertura do palpite. ADR 0103.
type TFT struct {
	accounts linkedAccounts
	api      TFTAPI
	// sameKey: a chave do TFT é a do LoL (o PUUID gravado serve).
	sameKey bool
	now     func() time.Time
}

var _ palpite.LiveResolver = (*TFT)(nil)

// NewTFT: accounts é o Service do LoL (a conta vinculada); api, o cliente
// da chave do TFT.
func NewTFT(accounts linkedAccounts, api TFTAPI, sameKey bool, now func() time.Time) *TFT {
	if now == nil {
		now = time.Now
	}
	return &TFT{accounts: accounts, api: api, sameKey: sameKey, now: now}
}

// Account: a conta vinculada com o PUUID da chave do TFT. Com chaves
// diferentes, consulta o account-v1 pelo Riot ID gravado; erro (Riot ID que
// a Riot não acha mais, Riot fora) deixa o modo indisponível na abertura.
func (t *TFT) Account(ctx context.Context, userID string) (palpite.GameAccount, bool, error) {
	acc, ok, err := t.accounts.Account(ctx, userID)
	if err != nil || !ok || t.sameKey {
		return acc, ok, err
	}
	puuid, err := t.puuidOf(ctx, acc)
	acc.PUUID = puuid
	return acc, true, err
}

// puuidOf: o PUUID da conta na chave do TFT, pelo Riot ID gravado.
func (t *TFT) puuidOf(ctx context.Context, acc palpite.GameAccount) (string, error) {
	name, tag, err := ParseRiotID(acc.Label)
	if err != nil {
		return "", err
	}
	a, err := t.api.AccountByRiotID(ctx, RegionOf(acc.Platform), name, tag)
	if err != nil {
		return "", fmt.Errorf("conta do TFT: %w", limited(err))
	}
	return a.PUUID, nil
}

// Linked: quem destas pessoas tem conta vinculada (só o banco).
func (t *TFT) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	return t.accounts.Linked(ctx, userIDs)
}

// Find: a partida de TFT em andamento da conta fixada no palpite (Ref é o
// id no tft-match-v1, <PLATAFORMA>_<gameId>). Fila sem resultado
// automático (tftQueues) volta como Unsupported.
func (t *TFT) Find(ctx context.Context, acc palpite.GameAccount) (palpite.LiveMatch, bool, error) {
	if acc.PUUID == "" {
		return palpite.LiveMatch{}, false, nil
	}
	g, found, err := t.api.TFTActiveGame(ctx, acc.Platform, acc.PUUID)
	if err != nil || !found {
		return palpite.LiveMatch{}, false, limited(err)
	}
	m := liveMatch(g, acc.Platform, t.now())
	m.Unsupported = !settlesInTFTMatch(g.QueueID, g.GameType)
	return m, true, nil
}

// Result: top 4 é vitória, 5º a 8º derrota (placementOutcome); partida
// ainda não publicada é pendente; a conta fora da partida anula.
func (t *TFT) Result(ctx context.Context, acc palpite.GameAccount, ref string) (palpite.Outcome, error) {
	if acc.PUUID == "" {
		return palpite.OutcomeVoid, nil
	}
	m, found, err := t.api.TFTMatch(ctx, RegionOf(acc.Platform), ref)
	if err != nil || !found {
		return palpite.OutcomePending, limited(err)
	}
	for _, p := range m.Participants {
		if p.PUUID == acc.PUUID {
			return placementOutcome(p.Placement), nil
		}
	}
	return palpite.OutcomeVoid, nil
}

// placementOutcome: 1º a 4º vence (opção a), 5º a 8º perde (b), inclusive
// no Double Up; outra colocação anula.
func placementOutcome(placement int) palpite.Outcome {
	switch {
	case placement >= 1 && placement <= 4:
		return palpite.OutcomeWin
	case placement >= 5 && placement <= 8:
		return palpite.OutcomeLoss
	}
	return palpite.OutcomeVoid
}
