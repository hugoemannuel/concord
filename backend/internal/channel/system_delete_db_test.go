package channel

import (
	"errors"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// Num Postgres de verdade (TEST_DATABASE_URL): apagar #avisos e #musica leva as
// mensagens, solta o canal principal e nenhum dos dois volta no boot seguinte.
func TestDeletedSystemChannelsDoNotComeBack(t *testing.T) {
	db, ctx := channelDB(t)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	owner, serverID := seedServer(t, db, ctx)
	repo := ChannelRepository(db)
	service := newService(repo, nil)

	notices, err := service.CreateNotices(ctx, serverID, owner)
	if err != nil {
		t.Fatal(err)
	}
	maestro, err := service.CreateSystem(ctx, serverID, owner)
	if err != nil {
		t.Fatal(err)
	}
	for _, q := range []struct {
		sql  string
		args []any
	}{
		{`INSERT INTO messages (id, author_id, channel_id, content, system_kind) VALUES ($1, $2, $3, 'oi', 'welcome')`, []any{uuid.NewString(), owner, notices.ID}},
		{`UPDATE servers SET primary_channel_id = $2 WHERE id = $1`, []any{serverID, notices.ID}},
	} {
		if _, err := db.Exec(ctx, q.sql, q.args...); err != nil {
			t.Fatalf("%s: %v", q.sql, err)
		}
	}

	for _, id := range []string{notices.ID, maestro.ID} {
		if err := service.Delete(ctx, id); err != nil {
			t.Fatal(err)
		}
	}
	if err := database.Migrate(db, "../../migrations"); err != nil { // o boot seguinte
		t.Fatal(err)
	}

	if _, err := service.NoticesChannel(ctx, serverID); !errors.Is(err, ErrChannelNotFound) {
		t.Errorf("NoticesChannel err = %v, want ErrChannelNotFound", err)
	}
	if _, err := service.SystemChannel(ctx, serverID); !errors.Is(err, ErrChannelNotFound) {
		t.Errorf("SystemChannel err = %v, want ErrChannelNotFound", err)
	}
	boot, err := repo.MaestroChannels(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, ch := range boot {
		if ch.ServerID == serverID {
			t.Errorf("MaestroChannels ainda traz o canal apagado: %+v", ch)
		}
	}
	var messages int
	var primary *string
	if err := db.QueryRow(ctx, `SELECT (SELECT COUNT(*) FROM messages WHERE channel_id = $2), primary_channel_id::text FROM servers WHERE id = $1`,
		serverID, notices.ID).Scan(&messages, &primary); err != nil {
		t.Fatal(err)
	}
	if messages != 0 || primary != nil {
		t.Errorf("sobraram %d mensagens e o canal principal %v", messages, primary)
	}
}
