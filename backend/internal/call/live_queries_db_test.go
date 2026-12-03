package call

import (
	"context"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

func newLiveQueriesUser(t *testing.T, db *pgxpool.Pool) string {
	t.Helper()
	id := uuid.NewString()
	name := "t" + strings.ReplaceAll(id, "-", "")[:12]
	if _, err := db.Exec(context.Background(), `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, id, name); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

// Chamada que já saiu da memória (todo mundo saiu e ela acabou): o lugar
// dela vem do banco. Banco de verdade (TEST_DATABASE_URL).
func TestBelongsToPlaceChamadaEncerradaDB(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	a, b := newLiveQueriesUser(t, db), newLiveQueriesUser(t, db)
	if b < a { // a DM guarda o par em ordem (conversations_shape_check)
		a, b = b, a
	}
	convID, callID := uuid.NewString(), uuid.NewString()
	if _, err := db.Exec(ctx, `INSERT INTO conversations (id, user_a_id, user_b_id) VALUES ($1, $2, $3)`, convID, a, b); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM conversations WHERE id = $1`, convID) })
	if _, err := db.Exec(ctx, `INSERT INTO calls (id, type, conversation_id, initiator_id, status, ended_at) VALUES ($1, 'dm', $2, $3, 'ended', NOW())`, callID, convID, a); err != nil {
		t.Fatal(err)
	}
	svc := CallService(CallRepository(db), nil, nil, nil, nil, nil, nil)
	svc.findConversation = func(_ context.Context, id string) (*conversation.Conversation, error) {
		return &conversation.Conversation{ID: id, Type: "dm", UserAID: a, UserBID: b}, nil
	}
	if !svc.BelongsToPlace(ctx, callID, b) {
		t.Fatal("quem é da DM pertence à chamada encerrada")
	}
	if svc.BelongsToPlace(ctx, callID, uuid.NewString()) || svc.BelongsToPlace(ctx, uuid.NewString(), a) {
		t.Fatal("estranho ou chamada que não existe")
	}
}
