package palpite

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// dbBettor cria uma conta com saldo e põe a aposta inteira num lado.
func dbBettor(t *testing.T, db *pgxpool.Pool, repo *Repository, p Palpite, opt string, pts int, excess string, now time.Time) string {
	t.Helper()
	u := newDBUser(t, db)
	setPoints(t, db, u, int64(pts))
	stakeExcess(t, repo, p.ID, u, opt, pts, excess, now)
	return u
}

// betRow: o que está no palpite e o que voltou na trava.
func betRow(t *testing.T, db *pgxpool.Pool, palpiteID, userID string) (points, returned int, keep bool) {
	t.Helper()
	err := db.QueryRow(context.Background(), `SELECT pontos, devolvido, manter FROM palpite_apostas WHERE palpite_id = $1 AND user_id = $2`,
		palpiteID, userID).Scan(&points, &returned, &keep)
	if err != nil {
		t.Fatal(err)
	}
	return points, returned, keep
}

func mustLock(t *testing.T, repo *Repository, id string, now time.Time) Locked {
	t.Helper()
	res, err := repo.Lock(context.Background(), id, now)
	if err != nil || !res.OK {
		t.Fatalf("lock = %+v, %v", res, err)
	}
	return res
}

func mustResolve(t *testing.T, repo *Repository, id, winner string, now time.Time) {
	t.Helper()
	if _, err := repo.Settle(context.Background(), id, StatusLocked, StatusResolved, winner, now); err != nil {
		t.Fatal(err)
	}
}

// 1 contra 1, 500 contra 100: os dois jeitos e as duas vitórias.
func TestLockQuinhentosContraCemDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("retirar: voltam 400 na trava", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		eu, ela := dbBettor(t, db, repo, p, OptionA, 500, ExcessWithdraw, now), dbBettor(t, db, repo, p, OptionB, 100, "", now)
		res := mustLock(t, repo, p.ID, now)
		if len(res.Balances) != 1 || res.Balances[eu] != 400*CentsPerPoint {
			t.Fatalf("saldos da trava = %+v", res.Balances)
		}
		if pts, back, _ := betRow(t, db, p.ID, eu); pts != 100 || back != 400 {
			t.Fatalf("aposta = %d, voltou %d", pts, back)
		}
		var kind string
		var amount int
		db.QueryRow(ctx, `SELECT tipo, valor_centavos / 100 FROM creditos_lancamentos WHERE chave = $1`, "palpite_excedente:"+p.ID+":"+eu).Scan(&kind, &amount)
		if kind != "palpite_excedente" || amount != 400 {
			t.Fatalf("lançamento = %q %d", kind, amount)
		}
		got, _ := repo.Get(ctx, p.ID)
		if got.Status != StatusLocked || got.TotalA != 100 || got.TotalB != 100 || got.CountA != 1 {
			t.Fatalf("palpite = %+v", got)
		}
		my, _ := repo.MyBets(ctx, eu, []string{p.ID})
		if m := my[p.ID]; m.Points != 100 || m.Staked != 500 || m.Returned != 400 || m.Excess != ExcessWithdraw {
			t.Fatalf("my = %+v", m)
		}
		// Travar de novo não devolve outra vez.
		if again, err := repo.Lock(ctx, p.ID, now); err != nil || again.OK || len(again.Balances) != 0 {
			t.Fatalf("de novo = %+v, %v", again, err)
		}
		mustResolve(t, repo, p.ID, OptionB, now)
		if balanceOf(t, repo, ela) != 200 || balanceOf(t, repo, eu) != 400 {
			t.Fatalf("b ganhou: ela %d, eu %d", balanceOf(t, repo, ela), balanceOf(t, repo, eu))
		}
	})

	t.Run("retirar e o pesado ganha: +100", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		eu, ela := dbBettor(t, db, repo, p, OptionA, 500, ExcessWithdraw, now), dbBettor(t, db, repo, p, OptionB, 100, "", now)
		mustLock(t, repo, p.ID, now)
		mustResolve(t, repo, p.ID, OptionA, now)
		if balanceOf(t, repo, eu) != 600 || balanceOf(t, repo, ela) != 0 {
			t.Fatalf("eu %d, ela %d", balanceOf(t, repo, eu), balanceOf(t, repo, ela))
		}
	})

	t.Run("sem escolha aceitou (padrão): nada volta, o leve pode levar 600", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		eu, ela := dbBettor(t, db, repo, p, OptionA, 500, "", now), dbBettor(t, db, repo, p, OptionB, 100, "", now)
		if res := mustLock(t, repo, p.ID, now); len(res.Balances) != 0 {
			t.Fatalf("sem escolha devolveu: %+v", res)
		}
		if pts, back, keep := betRow(t, db, p.ID, eu); pts != 500 || back != 0 || !keep {
			t.Fatalf("aposta = %d, %d, %v", pts, back, keep)
		}
		mustResolve(t, repo, p.ID, OptionB, now)
		if balanceOf(t, repo, ela) != 600 || balanceOf(t, repo, eu) != 0 {
			t.Fatalf("ela %d, eu %d", balanceOf(t, repo, ela), balanceOf(t, repo, eu))
		}
	})

	t.Run("ao contrário: o b é o pesado", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		eu, ela := dbBettor(t, db, repo, p, OptionA, 100, "", now), dbBettor(t, db, repo, p, OptionB, 500, ExcessWithdraw, now)
		if res := mustLock(t, repo, p.ID, now); res.Balances[ela] != 400*CentsPerPoint || len(res.Balances) != 1 {
			t.Fatalf("trava = %+v", res)
		}
		mustResolve(t, repo, p.ID, OptionA, now)
		if balanceOf(t, repo, eu) != 200 || balanceOf(t, repo, ela) != 400 {
			t.Fatalf("eu %d, ela %d", balanceOf(t, repo, eu), balanceOf(t, repo, ela))
		}
	})
}

// Com mais de duas pessoas não há regra: a trava não devolve nada, nem para
// quem escolheu retirar, e quem acerta divide o bolo inteiro na proporção.
func TestLockComMaisDeDuasPessoasNaoDevolveDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	a1 := dbBettor(t, db, repo, p, OptionA, 300, ExcessKeep, now)
	a2 := dbBettor(t, db, repo, p, OptionA, 200, "", now)
	a3 := dbBettor(t, db, repo, p, OptionA, 33, ExcessWithdraw, now)
	b1 := dbBettor(t, db, repo, p, OptionB, 70, ExcessWithdraw, now)
	b2 := dbBettor(t, db, repo, p, OptionB, 30, "", now)
	if res := mustLock(t, repo, p.ID, now); len(res.Balances) != 0 {
		t.Fatalf("trava devolveu: %+v", res.Balances)
	}
	for u, want := range map[string]int{a1: 300, a2: 200, a3: 33, b1: 70, b2: 30} {
		if pts, back, _ := betRow(t, db, p.ID, u); pts != want || back != 0 {
			t.Fatalf("%s ficou %d (voltou %d), quer %d", u, pts, back, want)
		}
	}
	got, _ := repo.Get(ctx, p.ID)
	if got.TotalA != 533 || got.TotalB != 100 || got.CountA != 3 || got.CountB != 2 {
		t.Fatalf("totais = %+v", got)
	}
	// Bolo 633 para o lado a (356,29, 237,52 e 39,19: o ponto do
	// arredondamento vai para a2, a maior fração).
	mustResolve(t, repo, p.ID, OptionA, now)
	for u, want := range map[string]int64{a1: 356, a2: 238, a3: 39, b1: 0, b2: 0} {
		if b := balanceOf(t, repo, u); b != want {
			t.Fatalf("%s = %d, quer %d", u, b, want)
		}
	}
}

func TestLockOutroLadoVazioELadosIguaisDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)

	t.Run("ninguém do outro lado: nada volta na trava, nem retirando", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		a1, a2 := dbBettor(t, db, repo, p, OptionA, 120, ExcessWithdraw, now), dbBettor(t, db, repo, p, OptionA, 80, "", now)
		if res := mustLock(t, repo, p.ID, now); len(res.Balances) != 0 {
			t.Fatalf("trava = %+v", res)
		}
		if pts, back, _ := betRow(t, db, p.ID, a1); pts != 120 || back != 0 {
			t.Fatalf("a1 = %d, %d", pts, back)
		}
		got, _ := repo.Get(ctx, p.ID)
		if got.TotalA != 200 || got.CountA != 2 {
			t.Fatalf("palpite = %+v", got)
		}
		// Sem ninguém do outro lado, o resultado devolve a cada um o que pôs.
		mustResolve(t, repo, p.ID, OptionB, now)
		if balanceOf(t, repo, a1) != 120 || balanceOf(t, repo, a2) != 80 {
			t.Fatalf("a1 %d, a2 %d", balanceOf(t, repo, a1), balanceOf(t, repo, a2))
		}
	})

	// Palpites travados na regra antiga têm apostas com 0 pontos (quem saiu
	// com tudo de volta): seguem fora das contas.
	t.Run("aposta que saiu com tudo de volta (regra antiga) não conta", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		out, stays := dbBettor(t, db, repo, p, OptionA, 120, "", now), dbBettor(t, db, repo, p, OptionA, 80, "", now)
		mustLock(t, repo, p.ID, now)
		if _, err := db.Exec(ctx, `UPDATE palpite_apostas SET pontos = 0, devolvido = 120 WHERE palpite_id = $1 AND user_id = $2`, p.ID, out); err != nil {
			t.Fatal(err)
		}
		setPoints(t, db, out, 120)
		got, _ := repo.Get(ctx, p.ID)
		if got.TotalA != 80 || got.CountA != 1 {
			t.Fatalf("quem saiu não conta: %+v", got)
		}
		my, _ := repo.MyBets(ctx, out, []string{p.ID})
		if m := my[p.ID]; m.Points != 0 || m.Returned != 120 || m.Staked != 120 {
			t.Fatalf("my = %+v", m)
		}
		// As apostas do palpite: quem saiu com tudo de volta não entra.
		pool, err := repo.Pool(ctx, []string{p.ID})
		if want := []Bet{{UserID: stays, Option: OptionA, Points: 80, Keep: true}}; err != nil || !reflect.DeepEqual(pool[p.ID], want) {
			t.Fatalf("pool = %+v, %v", pool, err)
		}
		// Cancelar devolve o resto; quem saiu não recebe de novo.
		if _, err := repo.Settle(ctx, p.ID, StatusLocked, StatusCancelled, "", now); err != nil {
			t.Fatal(err)
		}
		if balanceOf(t, repo, out) != 120 || balanceOf(t, repo, stays) != 80 {
			t.Fatalf("out %d, stays %d", balanceOf(t, repo, out), balanceOf(t, repo, stays))
		}
	})

	t.Run("lados iguais: nada muda", func(t *testing.T) {
		p := newDBPalpite(t, db, repo, sharer, sharer, now)
		a := dbBettor(t, db, repo, p, OptionA, 150, "", now)
		dbBettor(t, db, repo, p, OptionB, 100, "", now)
		dbBettor(t, db, repo, p, OptionB, 50, "", now)
		if res := mustLock(t, repo, p.ID, now); len(res.Balances) != 0 {
			t.Fatalf("trava = %+v", res)
		}
		if pts, back, _ := betRow(t, db, p.ID, a); pts != 150 || back != 0 {
			t.Fatalf("a = %d, %d", pts, back)
		}
	})

	t.Run("palpite que não existe ou id torto", func(t *testing.T) {
		for _, id := range []string{"nao-e-uuid", "00000000-0000-0000-0000-000000000000"} {
			if res, err := repo.Lock(ctx, id, now); err != nil || res.OK {
				t.Fatalf("%s = %+v, %v", id, res, err)
			}
		}
	})
}

// Aposta nova nasce aceitando a diferença; a escolha só muda no SetExcess,
// enquanto aberto (aumentar não mexe nela); depois da trava, não.
func TestEscolhaDoExcessoDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	sharer := newDBUser(t, db)
	p := newDBPalpite(t, db, repo, sharer, sharer, now)
	me := newDBUser(t, db)
	setPoints(t, db, me, 500)

	if err := repo.SetExcess(ctx, p.ID, me, true, now); !errors.Is(err, ErrNoBet) {
		t.Fatalf("sem aposta: %v", err)
	}
	repo.Stake(ctx, p.ID, me, StakeInput{Option: OptionA, Points: 100}, now)
	if _, _, keep := betRow(t, db, p.ID, me); !keep {
		t.Fatal("sem escolha é aceitar a diferença")
	}
	if err := repo.SetExcess(ctx, p.ID, me, false, now); err != nil {
		t.Fatal(err)
	}
	if _, _, keep := betRow(t, db, p.ID, me); keep {
		t.Fatal("trocar a escolha não gravou")
	}
	// Aumentar não mexe na escolha.
	repo.Stake(ctx, p.ID, me, StakeInput{Option: OptionA, Points: 10}, now)
	if pts, _, keep := betRow(t, db, p.ID, me); keep || pts != 110 {
		t.Fatalf("aumentar = %d, %v", pts, keep)
	}
	if err := repo.SetExcess(ctx, p.ID, me, true, now); err != nil {
		t.Fatal(err)
	}
	if _, _, keep := betRow(t, db, p.ID, me); !keep {
		t.Fatal("voltar a aceitar não gravou")
	}
	if err := repo.SetExcess(ctx, p.ID, me, true, p.ClosesAt); !errors.Is(err, ErrClosed) {
		t.Fatalf("depois do prazo: %v", err)
	}
	mustLock(t, repo, p.ID, now)
	if err := repo.SetExcess(ctx, p.ID, me, true, now); !errors.Is(err, ErrClosed) {
		t.Fatalf("travado: %v", err)
	}
	if err := repo.SetExcess(ctx, "nao-e-uuid", me, true, now); !errors.Is(err, ErrNotFound) {
		t.Fatalf("id torto: %v", err)
	}
}
