package accountdeletion

import (
	"context"
	"testing"

	"github.com/google/uuid"
)

// Quem copiou a faixa de uma pessoa não fica sem ela quando a conta some; o que
// era só da conta sai do disco.
func TestDBEraseDeixaAFaixaQueOutraPessoaCopiou(t *testing.T) {
	db := eraseDB(t)
	f := fixture{t, db}
	me, copier := f.user(), f.user()
	plate, avatar := uuid.NewString(), uuid.NewString()
	f.exec(`UPDATE users SET nameplate_url = '/api/profile-media/a_' || $2, avatar_url = '/api/profile-media/' || $3 WHERE id = $1`, me, plate, avatar)
	f.exec(`UPDATE users SET nameplate_url = '/api/profile-media/a_' || $2, nameplate_mode = 'custom' WHERE id = $1`, copier, plate)

	got, err := NewRepository(db).Erase(context.Background(), me)
	if err != nil {
		t.Fatal(err)
	}
	if hasFile(got.Files, KindProfile, plate) {
		t.Error("a faixa copiada por outra pessoa seria apagada")
	}
	if !hasFile(got.Files, KindProfile, avatar) {
		t.Error("o avatar só da conta deveria sair")
	}
}
