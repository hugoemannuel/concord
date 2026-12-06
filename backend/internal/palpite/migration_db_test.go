package palpite

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// oldPoints grava o saldo antigo de pontos (as tabelas de antes da
// migration 000238) e, se inicial, o lançamento dos 1.000 iniciais.
func oldPoints(t *testing.T, db *pgxpool.Pool, userID string, balance int64, initial bool) {
	t.Helper()
	ctx := context.Background()
	if _, err := db.Exec(ctx, `INSERT INTO palpite_pontos_saldos (user_id, pontos) VALUES ($1, $2)`, userID, balance); err != nil {
		t.Fatal(err)
	}
	if initial {
		if _, err := db.Exec(ctx, `INSERT INTO palpite_pontos_lancamentos (user_id, tipo, pontos, chave) VALUES ($1::uuid, 'inicial', 1000, 'inicial:' || $1::text)`, userID); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM palpite_pontos_lancamentos WHERE user_id = $1`, userID)
		db.Exec(ctx, `DELETE FROM palpite_pontos_saldos WHERE user_id = $1`, userID)
		db.Exec(ctx, `DELETE FROM creditos_lancamentos WHERE user_id = $1`, userID)
	})
}

func runMigration238(t *testing.T, db *pgxpool.Pool) {
	t.Helper()
	sql, err := os.ReadFile("../../migrations/000238_pontos_unificados.up.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(context.Background(), string(sql)); err != nil {
		t.Fatal(err)
	}
}

func entryCents(t *testing.T, db *pgxpool.Pool, key string) int64 {
	t.Helper()
	var cents int64
	db.QueryRow(context.Background(), `SELECT valor_centavos FROM creditos_lancamentos WHERE chave = $1`, key).Scan(&cents)
	return cents
}

// A migration 000238 leva o saldo antigo dos palpites para o razão único uma
// vez só (rodar de novo não muda nada), soma com o saldo de créditos de quem
// tem os dois, guarda os iniciais (quem já ganhou não ganha de novo) e o
// palpite aberto antes dela paga no razão único.
func TestMigracaoPontosAntigosDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	repo := newRepo(db)
	now := time.Now().UTC().Truncate(time.Millisecond)
	both, won, broke, plain, none := newDBUser(t, db), newDBUser(t, db), newDBUser(t, db), newDBUser(t, db), newDBUser(t, db)
	buyPoints(t, db, both, 11258)
	oldPoints(t, db, both, 700, true)
	oldPoints(t, db, won, 1200, true)
	oldPoints(t, db, broke, 0, true)
	oldPoints(t, db, plain, 50, false)

	// Um palpite aberto antes da migration: os 300 de both já saíram do
	// saldo antigo (700 = 1.000 − 300).
	p := newDBPalpite(t, db, repo, newDBUser(t, db), none, now)
	if _, err := db.Exec(ctx, `INSERT INTO palpite_apostas (palpite_id, user_id, opcao, pontos) VALUES ($1, $2, 'a', 300), ($1, $3, 'b', 100)`, p.ID, both, plain); err != nil {
		t.Fatal(err)
	}

	// Um palpite já resolvido antes: o prêmio estava só no razão antigo.
	done := newDBPalpite(t, db, repo, newDBUser(t, db), none, now)
	db.Exec(ctx, `UPDATE palpites SET status = 'resolved', vencedora = 'a', resolvido_em = NOW() WHERE id = $1`, done.ID)
	db.Exec(ctx, `INSERT INTO palpite_apostas (palpite_id, user_id, opcao, pontos) VALUES ($1, $2, 'a', 50)`, done.ID, won)
	if _, err := db.Exec(ctx, `INSERT INTO palpite_pontos_lancamentos (user_id, tipo, pontos, palpite_id, chave) VALUES ($1::uuid, 'premio', 80, $2::uuid, 'premio:' || $2::text || ':' || $1::text)`, won, done.ID); err != nil {
		t.Fatal(err)
	}

	for run := 0; run < 2; run++ {
		runMigration238(t, db)
		want := map[string]int64{both: 11258 + 70000, won: 120000, broke: 0, plain: 5000, none: 0}
		for u, cents := range want {
			if b := balanceCents(t, repo, u); b != cents {
				t.Fatalf("rodada %d: saldo de %s = %d, quer %d", run, u, b, cents)
			}
		}
	}
	if entryCents(t, db, "ajuste:pontos_iniciais:"+both) != 100000 || entryCents(t, db, "ajuste:palpites_antigos:"+both) != -30000 {
		t.Fatal("ajustes de both")
	}
	if entryCents(t, db, "ajuste:pontos_iniciais:"+broke) != 100000 || entryCents(t, db, "ajuste:palpites_antigos:"+broke) != -100000 {
		t.Fatal("ajustes de broke")
	}
	if entryCents(t, db, "ajuste:pontos_iniciais:"+plain) != 0 || entryCents(t, db, "ajuste:palpites_antigos:"+plain) != 5000 {
		t.Fatal("ajustes de plain")
	}
	for _, u := range []string{both, won, broke} {
		if ok, err := repo.GrantInitial(ctx, u); err != nil || ok {
			t.Fatalf("iniciais de novo para %s = %v, %v", u, ok, err)
		}
	}
	if ok, err := repo.GrantInitial(ctx, none); err != nil || !ok {
		t.Fatalf("iniciais para quem nunca ganhou = %v, %v", ok, err)
	}

	if my, err := repo.MyBets(ctx, won, []string{done.ID}); err != nil || my[done.ID].Payout != 80 {
		t.Fatalf("prêmio de antes = %+v, %v", my, err)
	}

	mustLock(t, repo, p.ID, now)
	mustResolve(t, repo, p.ID, OptionA, now)
	if b := balanceCents(t, repo, both); b != 11258+70000+20000+20000 {
		t.Fatalf("saldo depois do palpite de antes = %d", b)
	}
	var old int64
	db.QueryRow(ctx, `SELECT pontos FROM palpite_pontos_saldos WHERE user_id = $1`, both).Scan(&old)
	if old != 700 {
		t.Fatalf("a tabela antiga mudou: %d", old)
	}
}
