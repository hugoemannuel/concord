package oauth

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"

	"gin-quickstart/backend/internal/apicredential"
)

// Falha nossa ao emitir não queima a renovação nem deixa ligação pela metade.
type brokenCredentials struct{ *apicredential.Service }

func (brokenCredentials) Issue(context.Context, apicredential.New) (string, apicredential.Credential, error) {
	return "", apicredential.Credential{}, errors.New("banco fora")
}

func TestDBFalhaAoEmitir(t *testing.T) {
	w := newWorld(t)
	tokens := w.connect()
	code := w.approve(goodRequest())
	w.svc.credentials = brokenCredentials{w.creds}
	if _, err := w.refresh(tokens.RefreshToken); err == nil || codeOf(err) == "invalid_grant" {
		t.Errorf("renovação com o banco fora: %v", err)
	}
	if _, err := w.svc.Token(context.Background(), exchangeOf(code)); err == nil {
		t.Error("troca com o banco fora deu certo")
	}
	w.svc.credentials = w.creds
	if _, err := w.refresh(tokens.RefreshToken); err != nil {
		t.Errorf("a renovação foi queimada: %v", err)
	}
	if list, _ := w.svc.Connections(context.Background(), w.user); len(list) != 1 {
		t.Errorf("ligações = %d; quer 1", len(list))
	}
}

// Desligar e renovar ao mesmo tempo: nenhum dos dois falha por se travarem.
func TestDBDesligarERenovarJuntos(t *testing.T) {
	w := newWorld(t)
	for range 25 {
		tokens := w.connect()
		issued, err := NewRepository(w.db).FindGrantByToken(context.Background(), hashSecret(tokens.RefreshToken))
		if err != nil {
			t.Fatal(err)
		}
		var wg sync.WaitGroup
		wg.Go(func() {
			if _, err := w.refresh(tokens.RefreshToken); err != nil && codeOf(err) != "invalid_grant" {
				t.Errorf("renovar: %v", err)
			}
		})
		wg.Go(func() {
			if err := w.svc.Disconnect(context.Background(), w.user, issued.ID); err != nil {
				t.Errorf("desligar: %v", err)
			}
		})
		wg.Wait()
	}
}

// Dois pedidos juntos com o mesmo código: só um troca, e a ligação cai.
func TestDBMesmoCodigoAoMesmoTempo(t *testing.T) {
	w := newWorld(t)
	code := w.approve(goodRequest())
	var worked atomic.Int32
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			if _, err := w.svc.Token(context.Background(), exchangeOf(code)); err == nil {
				worked.Add(1)
			}
		})
	}
	wg.Wait()
	if worked.Load() > 1 {
		t.Errorf("%d trocas com um código", worked.Load())
	}
	if list, _ := w.svc.Connections(context.Background(), w.user); len(list) != 0 {
		t.Errorf("ligações = %d depois do reuso", len(list))
	}
}

// A senha muda entre conferir a renovação e gravar o acesso: ele não nasce.
type raceCredentials struct {
	*apicredential.Service
	before func()
}

func (r raceCredentials) Issue(ctx context.Context, in apicredential.New) (string, apicredential.Credential, error) {
	r.before()
	return r.Service.Issue(ctx, in)
}

func TestDBSenhaTrocadaNoMeioDaRenovacao(t *testing.T) {
	w := newWorld(t)
	tokens := w.connect()
	w.svc.credentials = raceCredentials{w.creds, func() { w.exec(`UPDATE users SET token_version = token_version + 1 WHERE id = $1`, w.user) }}
	if _, err := w.refresh(tokens.RefreshToken); codeOf(err) != "invalid_grant" {
		t.Errorf("renovação = %v", err)
	}
	var alive int
	if err := w.db.QueryRow(context.Background(), `SELECT count(*) FROM api_credentials c JOIN users u ON u.id = c.user_id WHERE u.id = $1 AND c.session_version = u.token_version`, w.user).Scan(&alive); err != nil || alive != 0 {
		t.Errorf("acessos vivos = %d, %v", alive, err)
	}
}
