package channel

import (
	"testing"

	"github.com/google/uuid"
)

// O limite num Postgres de verdade: a criação e a edição gravam, a edição sem o
// campo mantém e o banco recusa valor fora da faixa.
func TestRepositoryUserLimit(t *testing.T) {
	db, ctx := channelDB(t)
	repo := ChannelRepository(db)
	owner, serverID := seedServer(t, db, ctx)
	ch := &Channel{ID: uuid.NewString(), ServerID: serverID, Name: "duo", Type: TypeVoice, CreatedBy: owner, UserLimit: 2}
	if err := repo.Create(ctx, ch, nil); err != nil {
		t.Fatal(err)
	}
	if got, err := repo.FindByID(ctx, ch.ID); err != nil || got.UserLimit != 2 {
		t.Fatalf("criado com %+v (%v), quero 2", got, err)
	}
	five := 5
	if err := repo.Update(ctx, ch.ID, UpdateInput{Name: "duo", UserLimit: &five}); err != nil {
		t.Fatal(err)
	}
	if err := repo.Update(ctx, ch.ID, UpdateInput{Name: "squad"}); err != nil {
		t.Fatal(err)
	}
	list, err := repo.ListByServerID(ctx, serverID)
	if err != nil || len(list) != 1 || list[0].UserLimit != 5 || list[0].Name != "squad" {
		t.Fatalf("ListByServerID: %+v %v", list, err)
	}
	tooMany := 100
	if err := repo.Update(ctx, ch.ID, UpdateInput{Name: "squad", UserLimit: &tooMany}); err == nil {
		t.Fatal("o banco aceitou mais de 99")
	}
}
