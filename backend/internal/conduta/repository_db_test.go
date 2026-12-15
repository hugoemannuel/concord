package conduta

import (
	"context"
	"errors"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL, já migrado).
func TestRepositoryDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	mod, target, other := uuid.NewString(), uuid.NewString(), uuid.NewString()
	serverA, serverB := uuid.NewString(), uuid.NewString()
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{mod, target, other} {
		name := "u" + id[:8]
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name)
	}
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id IN ($1, $2)`, serverA, serverB)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2, $3)`, mod, target, other)
	})
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma A', '', $2)`, serverA, mod)
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma B', '', $2)`, serverB, mod)

	r := NewRepository(db)
	p1, p2 := uuid.NewString(), uuid.NewString()
	banID, err := r.Create(ctx, NewRecord{UserID: target, ServerID: serverA, Action: ActionBan, Reason: "spam", CreatedBy: mod, ProofIDs: []string{p1, p2}})
	if err != nil {
		t.Fatal(err)
	}
	kickID, err := r.Create(ctx, NewRecord{UserID: target, ServerID: serverB, Action: ActionKick, Reason: "ofensa", CreatedBy: mod, ProofIDs: []string{uuid.NewString()}})
	if err != nil {
		t.Fatal(err)
	}

	rec, err := r.Find(ctx, banID)
	if err != nil || rec.ServerID != serverA || rec.UserID != target || rec.Action != ActionBan || !slices.Equal(rec.ProofIDs, []string{p1, p2}) {
		t.Fatalf("Find = %+v, %v", rec, err)
	}
	if _, err := r.Find(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("Find inexistente: %v", err)
	}

	history, err := r.ListVisibleByUser(ctx, target, 20)
	if err != nil || len(history) != 2 || history[0].ID != kickID || history[1].ServerName != "Turma A" || history[1].ServerIcon != nil {
		t.Fatalf("histórico = %+v, %v", history, err)
	}
	counts, err := r.CountVisible(ctx, []string{target, other})
	if err != nil || counts[target] != 2 || counts[other] != 0 {
		t.Fatalf("contagem = %v, %v", counts, err)
	}

	owner, err := r.ProofOwner(ctx, p2)
	if err != nil || owner.RecordID != banID || owner.UserID != target || owner.ServerID != serverA || owner.Hidden {
		t.Fatalf("ProofOwner = %+v, %v", owner, err)
	}

	// Oculto: some da análise e da contagem, mas o servidor que registrou ainda vê.
	if ok, err := r.Hide(ctx, banID, mod); err != nil || !ok {
		t.Fatalf("Hide = %v, %v", ok, err)
	}
	if ok, _ := r.Hide(ctx, uuid.NewString(), mod); ok {
		t.Fatal("ocultar inexistente devolveu true")
	}
	history, _ = r.ListVisibleByUser(ctx, target, 20)
	if len(history) != 1 || history[0].ID != kickID {
		t.Fatalf("oculto continua no histórico: %+v", history)
	}
	list, err := r.ListByServer(ctx, serverA, 100)
	if err != nil || len(list) != 1 || !list[0].Hidden || list[0].UserID != target || len(list[0].ProofIDs) != 2 {
		t.Fatalf("lista do servidor = %+v, %v", list, err)
	}
	if owner, _ := r.ProofOwner(ctx, p1); owner == nil || !owner.Hidden {
		t.Fatalf("prova de registro oculto: %+v", owner)
	}

	ids, err := r.ProofIDs(ctx)
	if err != nil || !slices.Contains(ids, p1) {
		t.Fatalf("ProofIDs = %v, %v", ids, err)
	}

	// Retirar apaga o registro e as provas.
	if err := r.Delete(ctx, banID); err != nil {
		t.Fatal(err)
	}
	if _, err := r.ProofOwner(ctx, p1); !errors.Is(err, ErrNotFound) {
		t.Fatalf("prova de registro retirado: %v", err)
	}

	// Conta apagada leva os registros dela.
	exec(`DELETE FROM users WHERE id = $1`, target)
	if _, err := r.Find(ctx, kickID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("registro de conta apagada: %v", err)
	}
}
