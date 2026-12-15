package accountdeletion

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// Registro de má conduta (ADR 0100): a conta apagada leva os registros sobre ela
// e os que o servidor só dela fez, e as imagens de prova entram nos arquivos.
func TestDBEraseLevaOsRegistrosDeMaConduta(t *testing.T) {
	db := eraseDB(t)
	f := fixture{t, db}
	me, other := f.user(), f.user()
	theirs, mine := f.server(other, me), f.server(me)
	aboutMe, byMine := uuid.NewString(), uuid.NewString()
	f.exec(`WITH r AS (INSERT INTO conduct_records (user_id, server_id, action, reason, created_by) VALUES ($1, $2, 'ban', 'spam', $3) RETURNING id)
		INSERT INTO conduct_proofs (id, record_id, position) SELECT $4, id, 0 FROM r`, me, theirs, other, aboutMe)
	f.exec(`WITH r AS (INSERT INTO conduct_records (user_id, server_id, action, reason, created_by) VALUES ($1, $2, 'kick', 'ofensa', $3) RETURNING id)
		INSERT INTO conduct_proofs (id, record_id, position) SELECT $4, id, 0 FROM r`, other, mine, me, byMine)

	got, err := NewRepository(db).Erase(context.Background(), me)
	if err != nil {
		t.Fatalf("Erase: %v", err)
	}
	for _, id := range []string{aboutMe, byMine} {
		if !hasFile(got.Files, KindConduct, id) {
			t.Errorf("Files = %v, falta a prova %s", got.Files, id)
		}
		if f.exists(`SELECT 1 FROM conduct_proofs WHERE id = $1`, id) {
			t.Errorf("a prova %s continua no banco", id)
		}
	}
}
