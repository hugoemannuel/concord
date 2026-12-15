package auth

import (
	"context"
	"errors"
	"testing"
	"time"
)

// Num Postgres de verdade (TEST_DATABASE_URL).

func TestDBSuspenderDerrubaSessoesERecusaTokens(t *testing.T) {
	db, repo := emailTokensDB(t)
	id := insertTokenOwner(t, db)
	s := NewService(repo, []byte("segredo-de-teste-com-32-bytes-ok"))
	s.SetSessionVersions(NewVersionCache(repo, time.Minute))
	var revoked []string
	s.OnSessionsRevoked(func(userID string) { revoked = append(revoked, userID) })
	ctx := context.Background()
	refresh, err := s.GenerateRefreshToken(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	access, _ := s.GenerateAccessToken(ctx, id)
	claims, _ := s.ValidateToken(access)

	changed, err := s.Suspend(ctx, id)
	if err != nil || !changed {
		t.Fatalf("Suspend = %v, %v; quer true, nil", changed, err)
	}
	if len(revoked) != 1 || revoked[0] != id {
		t.Fatalf("WS derrubado para %v, quer [%s]", revoked, id)
	}
	if err := s.CheckSession(ctx, claims); !errors.Is(err, ErrAccountSuspended) {
		t.Fatalf("token antigo: %v, quer ErrAccountSuspended", err)
	}
	if _, _, err := s.RefreshTokens(ctx, refresh); err == nil {
		t.Fatal("refresh de conta suspensa funcionou")
	}
	if _, err := s.GenerateAccessToken(ctx, id); !errors.Is(err, ErrAccountSuspended) {
		t.Fatalf("token novo: %v, quer ErrAccountSuspended", err)
	}
	if changed, _ := s.Suspend(ctx, id); changed {
		t.Fatal("suspender de novo disse que mudou")
	}

	changed, err = s.Reactivate(ctx, id)
	if err != nil || !changed {
		t.Fatalf("Reactivate = %v, %v", changed, err)
	}
	if _, err := s.GenerateAccessToken(ctx, id); err != nil {
		t.Fatalf("depois de reativar: %v", err)
	}
	if changed, _ := s.Reactivate(ctx, id); changed {
		t.Fatal("reativar de novo disse que mudou")
	}
}

func TestDBSuspenderContaQueNaoExisteNaoMuda(t *testing.T) {
	_, repo := emailTokensDB(t)
	s := NewService(repo, []byte("segredo-de-teste-com-32-bytes-ok"))
	if changed, err := s.Suspend(context.Background(), "00000000-0000-0000-0000-000000000001"); err != nil || changed {
		t.Fatalf("Suspend = %v, %v; quer false, nil", changed, err)
	}
}
