//go:build manual

package riotapi

import (
	"context"
	"os"
	"strings"
	"testing"
)

// Consulta de verdade, só leitura, com a chave do ambiente:
//
//	RIOT_API_KEY=... RIOT_TEST_ID='nome#tag' RIOT_TEST_REGION=americas RIOT_TEST_PLATFORM=br1 \
//	  go test -tags manual -run TestManual ./internal/platform/riotapi/
//
// Não imprime PUUID, nome nem dados da partida (só se achou).
func TestManualContaEPartida(t *testing.T) {
	key, id := os.Getenv("RIOT_API_KEY"), os.Getenv("RIOT_TEST_ID")
	if key == "" || id == "" {
		t.Skip("RIOT_API_KEY e RIOT_TEST_ID não definidos")
	}
	name, tag, ok := strings.Cut(id, "#")
	if !ok {
		t.Fatal("RIOT_TEST_ID precisa ser nome#tag")
	}
	region, platform := envOr("RIOT_TEST_REGION", "americas"), envOr("RIOT_TEST_PLATFORM", "br1")
	c := New(key)
	ctx := context.Background()
	acc, err := c.AccountByRiotID(ctx, region, name, tag)
	if err != nil {
		t.Fatalf("conta: %v", err)
	}
	if acc.PUUID == "" {
		t.Fatal("conta sem PUUID")
	}
	t.Logf("conta achada (PUUID com %d caracteres)", len(acc.PUUID))
	_, playing, err := c.ActiveGame(ctx, platform, acc.PUUID)
	if err != nil {
		t.Fatalf("partida ao vivo: %v", err)
	}
	t.Logf("em partida agora: %v", playing)
}

func envOr(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
