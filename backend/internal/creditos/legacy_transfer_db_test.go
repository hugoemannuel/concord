package creditos

import (
	"context"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// funded: uma pessoa com R$ 10 (uma recarga paga), e a limpeza das
// transferências antigas que ela enviou (mesmo depois de a conta sair).
func funded(t *testing.T, db *pgxpool.Pool, repo *Repository) string {
	t.Helper()
	id := newDBUser(t, db)
	cleanupKeys(t, db, id)
	t.Cleanup(func() {
		db.Exec(context.Background(), `DELETE FROM creditos_lancamentos WHERE chave LIKE 'transferencia:' || $1::text || ':%'`, id)
	})
	tu := newDBTopUp(t, db, repo, id, time.Now().UTC())
	if _, err := repo.Commit(context.Background(), tu.ID, StatusPending, paidChange(tu)); err != nil {
		t.Fatal(err)
	}
	return id
}

func balanceOf(t *testing.T, repo *Repository, id string) int64 {
	t.Helper()
	b, err := repo.Balance(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// legacyTransfer grava uma transferência de antes dos pontos (os dois
// lançamentos, como o código antigo gravava; o código novo não transfere
// mais, ADR 0086) e devolve o lançamento de quem recebeu, como o extrato o
// mostra. Os presentes antigos continuam no extrato e no aviso.
func legacyTransfer(t *testing.T, db *pgxpool.Pool, repo *Repository, from, to string, cents int, message, key string) Entry {
	t.Helper()
	ctx := context.Background()
	base := "transferencia:" + from + ":" + key
	_, err := db.Exec(ctx, `
		INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, contraparte_id, mensagem)
		VALUES ($1, 'transferencia_enviada', $3, $4, $2, $6), ($2, 'transferencia_recebida', $5, $7, $1, $6)`,
		from, to, -cents, base+":out", cents, message, base+":in")
	if err != nil {
		t.Fatal(err)
	}
	var id int64
	if err := db.QueryRow(ctx, `SELECT id FROM creditos_lancamentos WHERE chave = $1`, base+":in").Scan(&id); err != nil {
		t.Fatal(err)
	}
	e, err := repo.EntryByID(ctx, to, id)
	if err != nil {
		t.Fatal(err)
	}
	return e
}
