package channel

import (
	"testing"

	"github.com/google/uuid"
)

// Fórum e tópico no banco de verdade: o nome continua único entre os canais, o
// tópico fica fora da lista e herda do pai o que é do pai.
func TestTopicoFicaForaDaListaEHerdaDoPai(t *testing.T) {
	db, ctx := channelDB(t)
	repo := ChannelRepository(db)
	owner, serverID := seedServer(t, db, ctx)

	add := func(name, kind string) (*Channel, error) {
		ch := &Channel{ID: uuid.NewString(), ServerID: serverID, Name: name, Type: kind, CreatedBy: owner}
		return ch, repo.Create(ctx, ch, nil)
	}
	text, err := add("geral", TypeText)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := add("ideias", TypeForum); err != nil {
		t.Fatal(err)
	}
	if _, err := add("geral", TypeForum); err == nil {
		t.Error("dois canais do servidor não podem ter o mesmo nome")
	}
	slow, prazo, no := 30, 86400, false
	if err := repo.Update(ctx, text.ID, UpdateInput{Name: "geral", SlowmodeSeconds: &slow, DisappearingSeconds: &prazo, AllowViewOnce: &no}); err != nil {
		t.Fatal(err)
	}

	topicID := uuid.NewString()
	for range 2 { // o nome do tópico pode repetir o de um canal e o de outro tópico
		if _, err := db.Exec(ctx, `INSERT INTO channels (id, server_id, name, type, parent_id, created_by) VALUES ($1, $2, 'geral', 'topic', $3, $4)`, topicID, serverID, text.ID, owner); err != nil {
			t.Fatal(err)
		}
		topicID = uuid.NewString()
	}
	if _, err := db.Exec(ctx, `INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, 'solto', 'topic', $3)`, uuid.NewString(), serverID, owner); err == nil {
		t.Error("tópico sem pai não pode existir")
	}

	list, err := repo.ListByServerID(ctx, serverID)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 2 {
		t.Fatalf("a lista traz só os canais: %d itens", len(list))
	}
	var id string
	if err := db.QueryRow(ctx, `SELECT id::text FROM channels WHERE parent_id = $1 LIMIT 1`, text.ID).Scan(&id); err != nil {
		t.Fatal(err)
	}
	topic, err := repo.FindByID(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	if topic.ParentID == nil || *topic.ParentID != text.ID || topic.SlowmodeSeconds != 30 || *topic.DisappearingSeconds != prazo || topic.AllowViewOnce {
		t.Errorf("o tópico herda do pai: %+v", topic)
	}
	if err := repo.Delete(ctx, text.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.FindByID(ctx, id); err == nil {
		t.Error("apagar o canal leva os tópicos")
	}
}
