package creditos

import (
	"context"
	"testing"
)

// Migration 000232: os tipos novos entram no razão, a contraparte e o
// beneficiário ficam nulos quando a conta é excluída.
func TestMigrationTransferenciasDB(t *testing.T) {
	db := openDB(t)
	ctx := context.Background()
	a, b := newDBUser(t, db), newDBUser(t, db)
	cleanupKeys(t, db, a)
	cleanupKeys(t, db, b)
	for _, kind := range []EntryKind{KindTransferOut, KindTransferIn, KindGift} {
		if _, err := db.Exec(ctx, `
			INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, contraparte_id, mensagem)
			VALUES ($1, $2, 100, $3, $4, 'oi')`, a, string(kind), "schema:"+a+":"+string(kind), b); err != nil {
			t.Fatalf("tipo %s: %v", kind, err)
		}
	}
	if _, err := db.Exec(ctx, `INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave) VALUES ($1, 'inventado', 1, $2)`,
		a, "schema:"+a+":x"); err == nil {
		t.Fatal("tipo desconhecido devia ser recusado")
	}
	tu := newDBTopUp(t, db, NewRepository(db), a, t0)
	if _, err := db.Exec(ctx, `UPDATE creditos_recargas SET beneficiario_id = $2, presente = TRUE WHERE id = $1`, tu.ID, b); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, b); err != nil {
		t.Fatal(err)
	}
	var counterparts, beneficiaries int
	db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_lancamentos WHERE user_id = $1 AND contraparte_id IS NULL AND mensagem = 'oi'`, a).Scan(&counterparts)
	db.QueryRow(ctx, `SELECT COUNT(*) FROM creditos_recargas WHERE id = $1 AND beneficiario_id IS NULL AND presente`, tu.ID).Scan(&beneficiaries)
	if counterparts != 3 || beneficiaries != 1 {
		t.Fatalf("contrapartes nulas = %d, recargas sem beneficiário = %d", counterparts, beneficiaries)
	}
}
