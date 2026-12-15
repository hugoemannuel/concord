package report

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"testing"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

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

	reporter, reported, admin := uuid.NewString(), uuid.NewString(), uuid.NewString()
	serverID, channelID, msgID := uuid.NewString(), uuid.NewString(), uuid.NewString()

	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}

	for _, id := range []string{reporter, reported, admin} {
		name := "u" + id[:8]
		exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name)
	}
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'S', '', $2)`, serverID, admin)
	exec(`INSERT INTO channels (id, server_id, name, type, position, created_by) VALUES ($1, $2, 'geral', 'text', 0, $3)`, channelID, serverID, admin)
	exec(`INSERT INTO messages (id, author_id, channel_id, content) VALUES ($1, $2, $3, 'msg ruim')`, msgID, reported, channelID)

	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM reports WHERE reporter_id = $1`, reporter)
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id IN ($1, $2, $3)`, reporter, reported, admin)
	})

	repo := NewRepository(db)
	snap := json.RawMessage(`{"message":{"content":"msg ruim"}}`)

	created, err := repo.Create(ctx, Report{
		TargetType:       TargetMessage,
		Destination:      DestServer,
		Category:         "harassment",
		Details:          "ofensa",
		ReporterID:       reporter,
		ReportedUserID:   &reported,
		ServerID:         &serverID,
		ChannelID:        &channelID,
		MessageID:        &msgID,
		EvidenceSnapshot: snap,
	})
	if err != nil {
		t.Fatal(err)
	}
	if created.Status != StatusOpen {
		t.Fatalf("status inicial = %s, quer open", created.Status)
	}

	// Duplicada aberta no mesmo destino deve retornar ErrAlreadyReported.
	_, err = repo.Create(ctx, Report{
		TargetType:       TargetMessage,
		Destination:      DestServer,
		Category:         "harassment",
		ReporterID:       reporter,
		ReportedUserID:   &reported,
		ServerID:         &serverID,
		ChannelID:        &channelID,
		MessageID:        &msgID,
		EvidenceSnapshot: snap,
	})
	if !errors.Is(err, ErrAlreadyReported) {
		t.Fatalf("esperava ErrAlreadyReported, veio %v", err)
	}

	// Mesma mensagem para Salinha é permitida.
	salinhaRep, err := repo.Create(ctx, Report{
		TargetType:       TargetMessage,
		Destination:      DestSalinha,
		Category:         "harassment",
		ReporterID:       reporter,
		ReportedUserID:   &reported,
		ServerID:         &serverID,
		ChannelID:        &channelID,
		MessageID:        &msgID,
		EvidenceSnapshot: snap,
	})
	if err != nil {
		t.Fatalf("destino salinha deveria ser permitido: %v", err)
	}

	if n, err := repo.CountOpenByServer(ctx, serverID); err != nil || n != 1 {
		t.Fatalf("CountOpenByServer = %d, %v; quer 1", n, err)
	}
	if n, err := repo.CountOpenSalinha(ctx); err != nil || n < 1 {
		t.Fatalf("CountOpenSalinha = %d, %v; quer >= 1", n, err)
	}

	list, err := repo.ListByServer(ctx, serverID, ListFilter{Status: StatusOpen})
	if err != nil || len(list) != 1 || list[0].ID != created.ID {
		t.Fatalf("ListByServer = %+v, %v", list, err)
	}

	// Resolução atômica: primeira vence, segunda dá ErrAlreadyResolved.
	resolved, err := repo.Resolve(ctx, created.ID, StatusResolved, admin, "tratado")
	if err != nil || resolved.Status != StatusResolved || resolved.ResolutionNote != "tratado" {
		t.Fatalf("Resolve = %+v, %v", resolved, err)
	}
	if _, err := repo.Resolve(ctx, created.ID, StatusDismissed, admin, "tarde"); !errors.Is(err, ErrAlreadyResolved) {
		t.Fatalf("segunda resolução = %v, quer ErrAlreadyResolved", err)
	}

	// Apagar mensagem e servidor mantém a denúncia da Salinha intacta com FKs nulas.
	exec(`DELETE FROM messages WHERE id = $1`, msgID)
	exec(`DELETE FROM servers WHERE id = $1`, serverID)
	kept, err := repo.FindByID(ctx, salinhaRep.ID)
	if err != nil {
		t.Fatalf("denúncia após remoção do servidor: %v", err)
	}
	if kept.MessageID != nil || kept.ServerID != nil || len(kept.EvidenceSnapshot) == 0 {
		t.Fatalf("esperava FKs nulas e snapshot preservado: %+v", kept)
	}
}
