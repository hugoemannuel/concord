//go:build manual

package opendota

import (
	"context"
	"os"
	"strconv"
	"testing"
)

// Consulta de verdade, só leitura (mais o pedido de atualização), na API
// pública, com OPENDOTA_API_KEY se houver:
//
//	OPENDOTA_TEST_ID=86745912 go test -tags manual -run TestManual -v ./internal/platform/opendota/
//
// Confere o contrato do cliente (perfil, partidas recentes e refresh).
func TestManualContaEPartidas(t *testing.T) {
	raw := os.Getenv("OPENDOTA_TEST_ID")
	if raw == "" {
		t.Skip("OPENDOTA_TEST_ID não definido")
	}
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil {
		t.Fatal(err)
	}
	c := New(os.Getenv("OPENDOTA_API_KEY"))
	ctx := context.Background()
	p, err := c.Player(ctx, id)
	if err != nil || p.AccountID != id || p.Name == "" {
		t.Fatalf("perfil = %+v, %v", p, err)
	}
	t.Logf("perfil achado (nome com %d caracteres)", len(p.Name))
	matches, err := c.RecentMatches(ctx, id)
	if err != nil {
		t.Fatalf("partidas: %v", err)
	}
	for _, m := range matches {
		if m.ID == 0 || m.StartedAt.IsZero() || m.DurationSeconds == 0 {
			t.Fatalf("partida incompleta: %+v", m)
		}
	}
	if len(matches) > 1 && matches[0].StartedAt.Before(matches[len(matches)-1].StartedAt) {
		t.Fatal("as partidas não vêm da mais nova para a mais velha")
	}
	t.Logf("%d partidas recentes; a mais nova: lobby %d, modo %d, começou %s, %d s",
		len(matches), matches[0].LobbyType, matches[0].GameMode, matches[0].StartedAt.UTC().Format("2006-01-02 15:04"), matches[0].DurationSeconds)
	if err := c.Refresh(ctx, id); err != nil {
		t.Fatalf("refresh: %v", err)
	}
	if _, err := c.Player(ctx, 4294967295); err != ErrNotFound {
		t.Fatalf("conta inexistente: %v", err)
	}
}
