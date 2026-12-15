package palpite

import (
	"context"
	"errors"
	"reflect"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// pointsInPlay: a soma dos saldos destas pessoas (razão único, em pontos)
// e do que elas têm em palpites ainda abertos ou travados (o que precisa
// ficar igual).
func pointsInPlay(t *testing.T, db *pgxpool.Pool, users []string) int64 {
	t.Helper()
	var total int64
	err := db.QueryRow(context.Background(), `
		SELECT (COALESCE((SELECT SUM(saldo_centavos) FROM creditos_saldos WHERE user_id = ANY($1::uuid[])), 0) / 100
			+ COALESCE((SELECT SUM(a.pontos) FROM palpite_apostas a JOIN palpites p ON p.id = a.palpite_id
				WHERE a.user_id = ANY($1::uuid[]) AND p.status IN ('open', 'locked')), 0))::bigint`, users).Scan(&total)
	if err != nil {
		t.Fatal(err)
	}
	return total
}

// Duas (ou dez) travas juntas num 1 contra 1 com o pesado retirando: uma
// vale, o excesso volta uma vez só.
func TestLockConcorrenteDevolveUmaVezDB(t *testing.T) {
	db := openDB(t)
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	eu := dbBettor(t, db, repo, p, OptionA, 500, ExcessWithdraw, now)
	dbBettor(t, db, repo, p, OptionB, 100, "", now)

	var wg sync.WaitGroup
	var won atomic.Int32
	for i := 0; i < 10; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			res, err := repo.Lock(context.Background(), p.ID, now)
			if err != nil {
				t.Errorf("lock: %v", err)
			}
			if res.OK {
				won.Add(1)
			}
		}()
	}
	wg.Wait()
	if won.Load() != 1 || balanceOf(t, repo, eu) != 400 {
		t.Fatalf("travas = %d, saldo = %d", won.Load(), balanceOf(t, repo, eu))
	}
	if pts, back, _ := betRow(t, db, p.ID, eu); pts != 100 || back != 400 {
		t.Fatalf("aposta = %d, %d", pts, back)
	}
}

// Trava correndo com palpites de várias pessoas: quem chegou depois da
// trava recebe ErrClosed e não perde nada. Os pontos se conservam, cada
// aposta soma o que a pessoa pôs e, com mais de duas pessoas, nada volta (o
// 1 contra 1 com devolução corre em TestLockCorrendoNoUmContraUmDB).
func TestLockCorrendoComPalpitesDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	for round := 0; round < 5; round++ {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		users := make([]string, 12)
		for i := range users {
			users[i] = newDBUser(t, db)
			setPoints(t, db, users[i], 300)
		}
		before := pointsInPlay(t, db, users)
		var wg sync.WaitGroup
		for i, u := range users {
			wg.Add(1)
			go func(i int, u string) {
				defer wg.Done()
				opt, pts := OptionA, 250
				if i%3 == 0 {
					opt, pts = OptionB, 40
				}
				_, err := repo.Stake(ctx, p.ID, u, StakeInput{Option: opt, Points: pts}, now)
				if err != nil && !errors.Is(err, ErrClosed) {
					t.Errorf("stake: %v", err)
				}
			}(i, u)
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := repo.Lock(ctx, p.ID, now); err != nil {
				t.Errorf("lock: %v", err)
			}
		}()
		wg.Wait()
		if after := pointsInPlay(t, db, users); after != before {
			t.Fatalf("rodada %d: pontos em jogo %d → %d", round, before, after)
		}
		checkRace(t, db, repo, p.ID, users, round)
	}
}

// checkRace: cada um pôs tudo ou nada, o saldo bate com o que pôs e o que
// voltou, e o que voltou é o que a regra dá sobre as apostas de antes da trava.
func checkRace(t *testing.T, db *pgxpool.Pool, repo *Repository, palpiteID string, users []string, round int) {
	t.Helper()
	ctx := context.Background()
	var before []Bet
	back := map[string]int{}
	for _, u := range users {
		var opt string
		var put, returned int
		var keep bool
		err := db.QueryRow(ctx, `SELECT opcao, pontos + devolvido, devolvido, manter FROM palpite_apostas WHERE palpite_id = $1 AND user_id = $2`,
			palpiteID, u).Scan(&opt, &put, &returned, &keep)
		if errors.Is(err, pgx.ErrNoRows) {
			if balanceOf(t, repo, u) != 300 {
				t.Fatalf("rodada %d: recusado perdeu pontos", round)
			}
			continue
		}
		if err != nil || (put != 250 && put != 40) || balanceOf(t, repo, u) != int64(300-put+returned) {
			t.Fatalf("rodada %d: pôs %d, voltou %d, saldo %d (%v)", round, put, returned, balanceOf(t, repo, u), err)
		}
		before = append(before, Bet{UserID: u, Option: opt, Points: put, Keep: keep})
		if returned > 0 {
			back[u] = returned
		}
	}
	if want := Returns(before); !reflect.DeepEqual(back, want) {
		t.Fatalf("rodada %d: voltou %v, a regra dá %v", round, back, want)
	}
	var status Status
	db.QueryRow(ctx, `SELECT status FROM palpites WHERE id = $1`, palpiteID).Scan(&status)
	if status != StatusLocked {
		t.Fatalf("status = %s", status)
	}
}

// Pontos se conservam no caminho todo: palpitar, travar com devolução,
// resolver e cancelar (valores sem resto de arredondamento no prêmio; o
// resto do arredondamento some, como sempre foi).
func TestPontosSeConservamDB(t *testing.T) {
	db := openDB(t)
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	var users []string
	newUser := func(pts int64) string {
		u := newDBUser(t, db)
		setPoints(t, db, u, pts)
		users = append(users, u)
		return u
	}
	a1, a2, a3, b1 := newUser(500), newUser(500), newUser(500), newUser(500)
	start := pointsInPlay(t, db, users)
	check := func(step string) {
		t.Helper()
		if got := pointsInPlay(t, db, users); got != start {
			t.Fatalf("%s: pontos em jogo %d, eram %d", step, got, start)
		}
	}
	stake := func(p Palpite, u, opt string, pts int, excess string) {
		t.Helper()
		stakeExcess(t, repo, p.ID, u, opt, pts, excess, now)
	}

	// 1 contra 1, o pesado retira: H = 300, L = 200, a1 fica 200 (voltam 100).
	// Bolo 400.
	resolved := newDBPalpite(t, db, repo, sharer, sharer, now)
	stake(resolved, a1, OptionA, 300, ExcessWithdraw)
	stake(resolved, b1, OptionB, 200, "")
	check("palpitar")
	if res := mustLock(t, repo, resolved.ID, now); res.Balances[a1] != 300*CentsPerPoint || len(res.Balances) != 1 {
		t.Fatalf("trava = %+v", res)
	}
	check("travar")
	mustResolve(t, repo, resolved.ID, OptionB, now)
	check("resolver")
	if balanceOf(t, repo, b1) != 300+400 {
		t.Fatalf("b1 = %d", balanceOf(t, repo, b1))
	}

	// Três pessoas: a trava não devolve nada, mesmo com retirar.
	cancelled := newDBPalpite(t, db, repo, newDBUser(t, db), sharer, now)
	stake(cancelled, a3, OptionA, 400, ExcessWithdraw)
	stake(cancelled, a2, OptionA, 100, "")
	stake(cancelled, b1, OptionB, 100, "")
	if res := mustLock(t, repo, cancelled.ID, now); len(res.Balances) != 0 {
		t.Fatalf("trava com três pessoas devolveu: %+v", res)
	}
	check("travar o segundo")
	if _, err := repo.Settle(context.Background(), cancelled.ID, StatusLocked, StatusCancelled, "", now); err != nil {
		t.Fatal(err)
	}
	check("cancelar")
	if balanceOf(t, repo, a3) != 500 {
		t.Fatalf("cancelar devolve tudo: a3 = %d", balanceOf(t, repo, a3))
	}
}

// 1 contra 1 com o pesado retirando, a trava correndo com os dois
// aumentando: o que volta é o que a regra dá sobre as apostas que chegaram
// antes da trava, uma vez só, e os pontos se conservam.
func TestLockCorrendoNoUmContraUmDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	for round := 0; round < 8; round++ {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		heavy, light := newDBUser(t, db), newDBUser(t, db)
		users := []string{heavy, light}
		setPoints(t, db, heavy, 500)
		setPoints(t, db, light, 500)
		stakeExcess(t, repo, p.ID, heavy, OptionA, 200, ExcessWithdraw, now)
		stakeExcess(t, repo, p.ID, light, OptionB, 40, "", now)
		before := pointsInPlay(t, db, users)

		var wg sync.WaitGroup
		raise := func(u, opt string, pts int) {
			defer wg.Done()
			if _, err := repo.Stake(ctx, p.ID, u, StakeInput{Option: opt, Points: pts}, now); err != nil && !errors.Is(err, ErrClosed) {
				t.Errorf("stake: %v", err)
			}
		}
		wg.Add(3)
		go raise(heavy, OptionA, 150)
		go raise(light, OptionB, 60)
		go func() {
			defer wg.Done()
			if _, err := repo.Lock(ctx, p.ID, now); err != nil {
				t.Errorf("lock: %v", err)
			}
		}()
		wg.Wait()

		if after := pointsInPlay(t, db, users); after != before {
			t.Fatalf("rodada %d: pontos em jogo %d → %d", round, before, after)
		}
		hPts, hBack, _ := betRow(t, db, p.ID, heavy)
		lPts, lBack, _ := betRow(t, db, p.ID, light)
		// O pesado pôs 200 ou 350, o leve 40 ou 100: em todo caso o pesado
		// fica com o que o leve pôs e o resto volta.
		put := hPts + hBack
		if (put != 200 && put != 350) || (lPts != 40 && lPts != 100) || lBack != 0 {
			t.Fatalf("rodada %d: pesado %d+%d, leve %d+%d", round, hPts, hBack, lPts, lBack)
		}
		if hPts != lPts || hBack != put-lPts {
			t.Fatalf("rodada %d: pesado ficou %d (voltou %d) contra %d do leve", round, hPts, hBack, lPts)
		}
		if b := balanceOf(t, repo, heavy); b != int64(500-hPts) {
			t.Fatalf("rodada %d: saldo do pesado %d, ficou %d no palpite", round, b, hPts)
		}
	}
}
