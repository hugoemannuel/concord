package call

import (
	"context"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/conversation"
	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
)

// A chamada do grupo num Postgres de verdade (TEST_DATABASE_URL): abrir, entrar,
// reiniciar o backend no meio, ser removido do grupo e acabar.
func TestGroupCallDB(t *testing.T) {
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
	ana, bia, caio, eva := newLiveQueriesUser(t, db), newLiveQueriesUser(t, db), newLiveQueriesUser(t, db), newLiveQueriesUser(t, db)
	repo := conversation.ConversationRepository(db)
	conv := &conversation.Conversation{ID: uuid.NewString(), Type: conversation.TypeGroup, OwnerID: &ana}
	if err := repo.CreateGroup(ctx, conv, []string{ana, bia, caio}); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Exec(ctx, `DELETE FROM conversations WHERE id = $1`, conv.ID) })
	if _, err := db.Exec(ctx, `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)`, bia, ana); err != nil {
		t.Fatal(err)
	}

	conversations := conversation.ConversationService(repo)
	boot := func() (*Service, *Groups, *fakePublisher) {
		pub := &fakePublisher{}
		s := CallService(CallRepository(db), pub, conversations, nil, nil, nil, nil)
		s.lookupUser = func(_ context.Context, id string) (UserInfo, error) { return UserInfo{ID: id, DisplayName: id}, nil }
		g := NewGroups(s, GroupDeps{
			Directory:  conversations,
			BlockersOf: friendship.FriendshipRepository(db).BlockersOf,
			Status:     func(string) string { return "online" },
		})
		if err := s.RestoreActive(ctx); err != nil {
			t.Fatal(err)
		}
		return s, g, pub
	}

	_, g, pub := boot()
	call, err := g.Start(ctx, ana, conv.ID)
	if err != nil {
		t.Fatal(err)
	}
	if invites := pub.eventsOf("call:invite"); len(invites) != 1 || invites[0].target != "user:"+caio {
		t.Fatalf("bia bloqueou ana: só caio deveria tocar: %v", invites)
	}

	// Reinício com a chamada ainda tocando: volta com quem ligou, sem tocar.
	s, g, _ := boot()
	list, err := g.List(ctx, bia)
	if err != nil || len(list) != 1 || !slices.Equal(list[0].Participants, []string{ana}) || len(list[0].Ringing) != 0 {
		t.Fatalf("depois do reinício: %+v %v", list, err)
	}
	if err := g.Join(ctx, call.ID, bia); err != nil {
		t.Fatal(err)
	}

	// Outro reinício, com os dois dentro.
	s, g, _ = boot()
	if !s.IsParticipant(call.ID, ana) || !s.IsParticipant(call.ID, bia) || !g.Has(call.ID) {
		t.Fatal("a chamada em grupo deveria voltar com os dois")
	}
	if !s.BelongsToPlace(ctx, call.ID, caio) || s.BelongsToPlace(ctx, call.ID, eva) {
		t.Fatal("o lugar da chamada é o grupo")
	}

	conversations.OnMembersChanged(g.MembersChanged)
	if err := conversations.RemoveMember(ctx, ana, conv.ID, bia); err != nil {
		t.Fatal(err)
	}
	if s.IsParticipant(call.ID, bia) {
		t.Fatal("bia saiu do grupo e deveria ter caído da chamada")
	}
	if err := s.Leave(ctx, call.ID, ana); err != nil {
		t.Fatal(err)
	}
	var kind, status string
	if err := db.QueryRow(ctx, `SELECT type, status FROM calls WHERE id = $1`, call.ID).Scan(&kind, &status); err != nil || kind != TypeGroup || status != StatusEnded {
		t.Fatalf("no banco: %s %s %v", kind, status, err)
	}
}
