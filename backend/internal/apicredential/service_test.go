package apicredential

import (
	"context"
	"errors"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"
)

type fakeStore struct {
	creds         map[string]Credential
	finds, touchs int
	cleanups      int
	err           error
	// duringFind roda no meio da leitura (corrida com o Forget).
	duringFind func()
}

func (f *fakeStore) FindByHash(_ context.Context, hash []byte) (Credential, error) {
	f.finds++
	if f.err != nil {
		return Credential{}, f.err
	}
	c, ok := f.creds[string(hash)]
	if f.duringFind != nil {
		f.duringFind()
	}
	if !ok {
		return Credential{}, ErrInvalid
	}
	return c, nil
}

func (f *fakeStore) Alive(context.Context, string) (bool, error) { return true, nil }

func (f *fakeStore) Insert(_ context.Context, in New, hash []byte) (Credential, error) {
	if in.Kind == authctx.Bot {
		for k, c := range f.creds {
			if c.UserID == in.UserID {
				delete(f.creds, k)
			}
		}
	}
	c := Credential{ID: string(hash[:4]), Kind: in.Kind, UserID: in.UserID, Name: in.Name, Scopes: in.Scopes, ExpiresAt: in.ExpiresAt}
	f.creds[string(hash)] = c
	return c, nil
}

func (f *fakeStore) List(context.Context, string, authctx.Kind) ([]Credential, error) {
	return nil, nil
}

func (f *fakeStore) Delete(_ context.Context, userID, id string) (bool, error) {
	for k, c := range f.creds {
		if c.UserID == userID && c.ID == id {
			delete(f.creds, k)
			return true, nil
		}
	}
	return false, nil
}

func (f *fakeStore) DeleteClient(context.Context, string, string) (bool, error) { return false, nil }

func (f *fakeStore) Touch(context.Context, string, time.Duration) error { f.touchs++; return nil }

func (f *fakeStore) DeleteDead(context.Context) (int64, error) { f.cleanups++; return 0, f.err }

func newTestService() (*Service, *fakeStore, *time.Time) {
	store := &fakeStore{creds: map[string]Credential{}}
	s := NewService(store)
	now := time.Unix(1_800_000_000, 0)
	s.now = func() time.Time { return now }
	return s, store, &now
}

func issue(t *testing.T, s *Service, in New) (string, Credential) {
	t.Helper()
	token, cred, err := s.Issue(context.Background(), in)
	if err != nil {
		t.Fatal(err)
	}
	return token, cred
}

func TestResolveUsaCacheEGravaOUsoUmaVezPorMinuto(t *testing.T) {
	s, store, now := newTestService()
	token, _ := issue(t, s, New{Kind: authctx.Bot, UserID: "b1"})
	for range 5 {
		if c, err := s.Resolve(context.Background(), token); err != nil || c.UserID != "b1" {
			t.Fatalf("Resolve = %+v, %v", c, err)
		}
	}
	if store.finds != 1 || store.touchs != 1 {
		t.Fatalf("%d leituras e %d gravações do uso; quer 1 e 1", store.finds, store.touchs)
	}
	*now = now.Add(CacheTTL)
	if _, err := s.Resolve(context.Background(), token); err != nil || store.finds != 2 {
		t.Fatalf("depois do TTL: %d leituras, %v", store.finds, err)
	}
}

func TestTrocarOTokenDoBotDerrubaOAntigoNaHora(t *testing.T) {
	s, _, _ := newTestService()
	old, _ := issue(t, s, New{Kind: authctx.Bot, UserID: "b1"})
	if _, err := s.Resolve(context.Background(), old); err != nil {
		t.Fatal(err)
	}
	var closed []string
	s.OnRevoked(func(id string) { closed = append(closed, id) })
	issue(t, s, New{Kind: authctx.Bot, UserID: "b1"})
	if _, err := s.Resolve(context.Background(), old); !errors.Is(err, ErrInvalid) {
		t.Errorf("token antigo: %v; quer ErrInvalid", err)
	}
	if len(closed) != 1 || closed[0] != "b1" {
		t.Errorf("avisados = %v; quer [b1]", closed)
	}
}

func TestRevogarValeNaHora(t *testing.T) {
	s, _, _ := newTestService()
	token, cred := issue(t, s, New{Kind: authctx.Personal, UserID: "u1", Name: "casa", Scopes: []string{ScopeProfileRead}})
	s.Resolve(context.Background(), token)
	if err := s.Revoke(context.Background(), "outra", cred.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("apagar o de outra pessoa: %v", err)
	}
	if _, err := s.Resolve(context.Background(), token); err != nil {
		t.Errorf("o token ainda vale: %v", err)
	}
	if err := s.Revoke(context.Background(), "u1", cred.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Resolve(context.Background(), token); !errors.Is(err, ErrInvalid) {
		t.Errorf("revogado: %v", err)
	}
}

// A leitura que começou antes da revogação não pode voltar para o cache.
func TestLeituraAntigaNaoEntraNoCacheDepoisDoForget(t *testing.T) {
	s, store, _ := newTestService()
	token, _ := issue(t, s, New{Kind: authctx.Bot, UserID: "b1"})
	store.duringFind = func() { s.Forget("b1") }
	s.Resolve(context.Background(), token)
	store.duringFind, store.creds = nil, map[string]Credential{}
	if _, err := s.Resolve(context.Background(), token); !errors.Is(err, ErrInvalid) {
		t.Fatalf("veio do cache: %v", err)
	}
}

func TestVencidaNaoValeNemDoCache(t *testing.T) {
	s, store, now := newTestService()
	at := now.Add(30 * time.Second)
	token, _ := issue(t, s, New{Kind: authctx.OAuth, UserID: "u1", Name: "ia", Scopes: []string{ScopeProfileRead}, ExpiresAt: &at})
	if _, err := s.Resolve(context.Background(), token); err != nil {
		t.Fatal(err)
	}
	*now = at
	store.creds = map[string]Credential{}
	if _, err := s.Resolve(context.Background(), token); !errors.Is(err, ErrInvalid) {
		t.Errorf("vencida: %v", err)
	}
}

func TestResolveNaoVaiAoBancoComLixoEDevolveErroDoBanco(t *testing.T) {
	s, store, _ := newTestService()
	if _, err := s.Resolve(context.Background(), "sb_lixo"); !errors.Is(err, ErrInvalid) || store.finds != 0 {
		t.Errorf("lixo: %v, %d leituras", err, store.finds)
	}
	token, _ := issue(t, s, New{Kind: authctx.Bot, UserID: "b1"})
	store.err = errors.New("banco fora")
	if _, err := s.Resolve(context.Background(), token); err == nil || errors.Is(err, ErrInvalid) {
		t.Errorf("banco fora não é token inválido: %v", err)
	}
}

func TestIssueRecusaPedidoErrado(t *testing.T) {
	s, _, now := newTestService()
	past := now.Add(-time.Second)
	scopes := []string{ScopeProfileRead}
	for name, tt := range map[string]struct {
		in   New
		want error
	}{
		"sem nome":    {New{Kind: authctx.Personal, Scopes: scopes}, ErrInvalidName},
		"nome longo":  {New{Kind: authctx.Personal, Name: string(make([]byte, 65)), Scopes: scopes}, ErrInvalidName},
		"sem escopo":  {New{Kind: authctx.Personal, Name: "x"}, ErrNoScopes},
		"já vencida":  {New{Kind: authctx.Personal, Name: "x", Scopes: scopes, ExpiresAt: &past}, ErrExpired},
		"tipo errado": {New{Kind: authctx.Session, Name: "x", Scopes: scopes}, ErrInvalidKind},
	} {
		if _, _, err := s.Issue(context.Background(), tt.in); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", name, err, tt.want)
		}
	}
}

func TestCacheCheioAbreEspaco(t *testing.T) {
	c := newCache()
	now := time.Unix(1_800_000_000, 0)
	for i := range maxCached {
		c.put(string(rune(i))+"k", Credential{}, now, 0)
	}
	c.put("nova", Credential{UserID: "u"}, now, 0)
	if _, ok, _ := c.get("nova", now); !ok || len(c.entries) > maxCached {
		t.Fatalf("nova no cache = %v, %d entradas", ok, len(c.entries))
	}
}

func TestLimpezaRodaDeTempoEmTempoEParaComOContexto(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &fakeStore{creds: map[string]Credential{}, err: errors.New("banco fora")}
		ctx, cancel := context.WithTimeout(context.Background(), 2*CleanupInterval+time.Minute)
		defer cancel()
		NewService(store).RunCleanup(ctx, CleanupInterval) // erro só vai para o log
		if store.cleanups != 3 {
			t.Errorf("limpou %d vezes em dois intervalos; quer 3 (uma no começo)", store.cleanups)
		}
	})
}
