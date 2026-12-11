package palpite

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/creditos"
)

// O que a pessoa ganha num palpite é ponto do saldo como qualquer outro e
// pode ser enviado a um amigo (ADR 0088), com palpites de verdade. Banco de
// verdade.

func TestPremioDoPalpiteSeEnviaDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	credits := creditos.NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	send := func(from, to string, points int, key string) error {
		_, err := credits.Transfer(ctx, creditos.TransferRequest{From: from, To: to, Cents: points * CentsPerPoint, Key: key})
		return err
	}

	// a e b compram 20 cada um e palpitam 10; a leva os 20 do bolo.
	u := buyers(t, db, 2, 2000)
	a, b := u[0], u[1]
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	mustStake(t, repo, p.ID, a, OptionA, 10, "", now)
	mustStake(t, repo, p.ID, b, OptionB, 10, "", now)
	mustLock(t, repo, p.ID, now)
	mustResolve(t, repo, p.ID, OptionA, now)
	if balanceOf(t, repo, a) != 30 {
		t.Fatalf("saldo de a = %d", balanceOf(t, repo, a))
	}
	// a envia os 30: os 20 que comprou e os 10 que ganhou de b.
	if err := send(a, b, 30, "premio-0001"); err != nil {
		t.Fatal(err)
	}
	if err := send(a, b, 1, "premio-0002"); !errors.Is(err, creditos.ErrInsufficient) {
		t.Fatalf("a sem saldo: %v", err)
	}
	if balanceOf(t, repo, a) != 0 || balanceOf(t, repo, b) != 40 {
		t.Fatalf("saldos = %d e %d", balanceOf(t, repo, a), balanceOf(t, repo, b))
	}
	assertConserved(t, db, repo, u)
}

// Envio correndo com o pagamento e com uma aposta da mesma pessoa: nada de
// impasse, o saldo nunca fica negativo e os pontos se conservam. Rodar com
// -race.
func TestEnvioCorrendoComPalpiteDB(t *testing.T) {
	db := openDB(t)
	repo := newRepo(db)
	credits := creditos.NewRepository(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	for round := range 5 {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		u := buyers(t, db, 3, 2000)
		a, b, c := u[0], u[1], u[2]
		// a põe 10 num palpite travado contra os 10 de b; outro fica aberto.
		locked := newDBPalpite(t, db, repo, sharer, sharer, now)
		mustStake(t, repo, locked.ID, a, OptionA, 10, "", now)
		mustStake(t, repo, locked.ID, b, OptionB, 10, "", now)
		mustLock(t, repo, locked.ID, now)
		open := newDBPalpite(t, db, repo, sharer, sharer, now)

		var wg sync.WaitGroup
		wg.Go(func() {
			if _, err := repo.Settle(ctx, locked.ID, StatusLocked, StatusResolved, OptionA, now); err != nil {
				t.Errorf("pagamento: %v", err)
			}
		})
		wg.Go(func() {
			_, err := repo.Stake(ctx, open.ID, a, StakeInput{Option: OptionA, Points: 5}, now)
			if err != nil && !errors.Is(err, ErrInsufficientPoints) {
				t.Errorf("aposta: %v", err)
			}
		})
		// 40 envios de 1 ponto: a tem no máximo 30, o resto fica sem saldo.
		for i := range 40 {
			wg.Go(func() {
				req := creditos.TransferRequest{From: a, To: c, Cents: CentsPerPoint, Key: fmt.Sprintf("corre-%d-%02d", round, i)}
				if _, err := credits.Transfer(ctx, req); err != nil && !errors.Is(err, creditos.ErrInsufficient) {
					t.Errorf("envio: %v", err)
				}
			})
		}
		wg.Wait()
		cancel()
		if bal := balanceCents(t, repo, a); bal < 0 {
			t.Fatalf("rodada %d: saldo de a = %d", round, bal)
		}
		assertConserved(t, db, repo, u)
		if t.Failed() {
			t.Fatalf("rodada %d", round)
		}
	}
}
