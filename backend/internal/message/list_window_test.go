package message

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type fakeListStore struct {
	gotScope  roomScope
	gotParams ListParams
	msgs      []Message
	listErr   error
	pollErr   error
	attachErr error
	pollsFor  string
	attached  bool
}

func (f *fakeListStore) ListRoom(_ context.Context, scope roomScope, params ListParams) ([]Message, error) {
	f.gotScope = scope
	f.gotParams = params
	if f.listErr != nil {
		return nil, f.listErr
	}
	out := make([]Message, len(f.msgs))
	copy(out, f.msgs)
	return out, nil
}

func (f *fakeListStore) AttachPolls(_ context.Context, _ []Message, viewerID string) error {
	f.pollsFor = viewerID
	return f.pollErr
}

func (f *fakeListStore) AttachTopics(_ context.Context, _ []Message) error { return nil }

func (f *fakeListStore) AttachAttachments(_ context.Context, _ []Message) error {
	f.attached = true
	return f.attachErr
}

func TestParseListParams(t *testing.T) {
	gin.SetMode(gin.TestMode)
	tests := []struct {
		name  string
		query string
		want  ListParams
	}{
		{"padrão", "", ListParams{Limit: 50}},
		{"limit válido", "limit=25", ListParams{Limit: 25}},
		{"limit inválido cai no padrão", "limit=999", ListParams{Limit: 50}},
		{"limit zero cai no padrão", "limit=0", ListParams{Limit: 50}},
		{"before", "before=id-b&limit=30", ListParams{Limit: 30, Before: "id-b"}},
		{"after", "after=id-a&limit=40", ListParams{Limit: 40, After: "id-a"}},
		{"around", "around=id-c&limit=50", ListParams{Limit: 50, Around: "id-c"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(rec)
			c.Request = httptest.NewRequest(http.MethodGet, "/messages?"+tt.query, nil)
			if got := parseListParams(c); got != tt.want {
				t.Fatalf("parseListParams(%q) = %+v, want %+v", tt.query, got, tt.want)
			}
		})
	}
}

func TestAroundWindowLimits(t *testing.T) {
	tests := []struct {
		limit      int
		wantBefore int
		wantAfter  int
	}{
		{50, 25, 24},
		{20, 10, 9},
		{1, 0, 0},
		{0, 0, 0},
		{2, 1, 0},
		{3, 1, 1},
	}
	for _, tt := range tests {
		b, a := aroundWindowLimits(tt.limit)
		if b != tt.wantBefore || a != tt.wantAfter {
			t.Errorf("aroundWindowLimits(%d) = (%d, %d), want (%d, %d)", tt.limit, b, a, tt.wantBefore, tt.wantAfter)
		}
	}
}

func TestCombineAroundAndReverse(t *testing.T) {
	older := []Message{{ID: "m2"}, {ID: "m1"}}
	target := Message{ID: "m3"}
	newer := []Message{{ID: "m4"}, {ID: "m5"}} // ASC, como volta da query after

	got := combineAroundMessages(older, target, newer)
	want := []string{"m5", "m4", "m3", "m2", "m1"}
	if len(got) != len(want) {
		t.Fatalf("len = %d, want %d", len(got), len(want))
	}
	for i, id := range want {
		if got[i].ID != id {
			t.Fatalf("posição %d: got %s, want %s", i, got[i].ID, id)
		}
	}

	rev := []Message{{ID: "a"}, {ID: "b"}, {ID: "c"}}
	reverseMessages(rev)
	if rev[0].ID != "c" || rev[1].ID != "b" || rev[2].ID != "a" {
		t.Fatalf("reverseMessages = %+v", rev)
	}
}

func TestListAfterUsesCreatedAtKeyset(t *testing.T) {
	if !strings.Contains(listAfterCondition, "(m.created_at, m.id) >") {
		t.Fatalf("cursor after deve usar keyset (created_at, id): %s", listAfterCondition)
	}
	if !isValidCursor(uuid.NewString()) || isValidCursor("invalido") {
		t.Fatalf("isValidCursor falhou na validação de UUID")
	}
	if resolveListMode(ListParams{Limit: 50}) != listModeLatest {
		t.Fatalf("esperava listModeLatest")
	}
	if resolveListMode(ListParams{Before: "a"}) != listModeBefore {
		t.Fatalf("esperava listModeBefore")
	}
	if resolveListMode(ListParams{After: "a"}) != listModeAfter {
		t.Fatalf("esperava listModeAfter")
	}
	if resolveListMode(ListParams{Around: "a", Before: "b"}) != listModeAround {
		t.Fatalf("esperava listModeAround com prioridade sobre before")
	}
}

func TestServiceListWindow(t *testing.T) {
	t.Run("canal repassa around e anexa enquetes e anexos", func(t *testing.T) {
		store := &fakeListStore{msgs: []Message{{ID: "m2"}, {ID: "m1"}}}
		svc := &Service{listStore: store}
		params := ListParams{Limit: 50, Around: "m2"}

		got, err := svc.ListChannelMessagesWindow(context.Background(), "ch1", "ana", params)
		if err != nil {
			t.Fatalf("erro inesperado: %v", err)
		}
		if len(got) != 2 || store.gotScope != channelScope("ch1") || store.gotParams != params {
			t.Fatalf("scope=%+v params=%+v got=%+v", store.gotScope, store.gotParams, got)
		}
		if store.pollsFor != "ana" || !store.attached {
			t.Fatalf("enquetes/anexos não anexados: pollsFor=%q attached=%v", store.pollsFor, store.attached)
		}
	})

	t.Run("conversa repassa after", func(t *testing.T) {
		store := &fakeListStore{msgs: []Message{{ID: "d2"}}}
		svc := &Service{listStore: store}
		params := ListParams{Limit: 30, After: "d1"}

		got, err := svc.ListConversationMessagesWindow(context.Background(), "dm1", "bia", params)
		if err != nil || len(got) != 1 || store.gotScope != conversationScope("dm1") || store.gotParams != params {
			t.Fatalf("err=%v scope=%+v params=%+v got=%+v", err, store.gotScope, store.gotParams, got)
		}
	})

	t.Run("propaga erro de list, polls e attachments", func(t *testing.T) {
		boom := errors.New("falhou")
		for name, store := range map[string]*fakeListStore{
			"list":        {listErr: boom},
			"polls":       {pollErr: boom},
			"attachments": {attachErr: boom},
		} {
			svc := &Service{listStore: store}
			if _, err := svc.ListChannelMessagesWindow(context.Background(), "ch1", "ana", ListParams{Limit: 50}); !errors.Is(err, boom) {
				t.Errorf("%s: err = %v, want %v", name, err, boom)
			}
		}
	})
}

func TestListWindowHandlers(t *testing.T) {
	canRead := allowAll{permission.ViewChannel | permission.ReadHistory}
	noHistory := allowAll{permission.ViewChannel}

	t.Run("canal aceita around e after", func(t *testing.T) {
		store := &fakeListStore{msgs: []Message{{ID: "m50", Content: "fixada"}}}
		svc := &Service{listStore: store}
		router := editRouter(svc, "ana", canRead, fakeAccess{})

		req := httptest.NewRequest(http.MethodGet, "/api/channels/geral/messages?around=m50&limit=40", nil)
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("status = %d: %s", rec.Code, rec.Body)
		}
		var got []Message
		if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil || len(got) != 1 || got[0].ID != "m50" {
			t.Fatalf("body = %s, err = %v", rec.Body, err)
		}
		if store.gotParams != (ListParams{Limit: 40, Around: "m50"}) {
			t.Fatalf("params = %+v", store.gotParams)
		}

		reqAfter := httptest.NewRequest(http.MethodGet, "/api/channels/geral/messages?after=m50", nil)
		recAfter := httptest.NewRecorder()
		router.ServeHTTP(recAfter, reqAfter)
		if recAfter.Code != http.StatusOK || store.gotParams.After != "m50" {
			t.Fatalf("after status=%d params=%+v", recAfter.Code, store.gotParams)
		}
	})

	t.Run("canal sem READ_MESSAGE_HISTORY devolve lista vazia", func(t *testing.T) {
		store := &fakeListStore{msgs: []Message{{ID: "m1"}}}
		svc := &Service{listStore: store}
		router := editRouter(svc, "ana", noHistory, fakeAccess{})

		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/channels/geral/messages?around=m1", nil))
		if rec.Code != http.StatusOK || strings.TrimSpace(rec.Body.String()) != "[]" {
			t.Fatalf("status=%d body=%s", rec.Code, rec.Body)
		}
	})

	t.Run("canal sem permissão recebe 404 e erro interno 500", func(t *testing.T) {
		store := &fakeListStore{listErr: errors.New("db fora")}
		svc := &Service{listStore: store}

		rec404 := httptest.NewRecorder()
		editRouter(svc, "ana", allowAll{0}, fakeAccess{}).ServeHTTP(rec404, httptest.NewRequest(http.MethodGet, "/api/channels/geral/messages", nil))
		if rec404.Code != http.StatusNotFound {
			t.Fatalf("sem acesso: status = %d, want 404", rec404.Code)
		}

		rec500 := httptest.NewRecorder()
		editRouter(svc, "ana", canRead, fakeAccess{}).ServeHTTP(rec500, httptest.NewRequest(http.MethodGet, "/api/channels/geral/messages", nil))
		if rec500.Code != http.StatusInternalServerError {
			t.Fatalf("erro: status = %d, want 500", rec500.Code)
		}
	})

	t.Run("conversa aceita around e after, bloqueia não-participante e trata erro", func(t *testing.T) {
		store := &fakeListStore{msgs: []Message{{ID: "d10"}}}
		svc := &Service{listStore: store}

		rec := httptest.NewRecorder()
		editRouter(svc, "ana", canRead, fakeAccess{}).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/conversations/dm1/messages?around=d10&limit=20", nil))
		if rec.Code != http.StatusOK || store.gotParams != (ListParams{Limit: 20, Around: "d10"}) {
			t.Fatalf("status=%d params=%+v body=%s", rec.Code, store.gotParams, rec.Body)
		}

		rec403 := httptest.NewRecorder()
		editRouter(svc, "ana", canRead, fakeAccess{readErr: ErrNoRoomAccess}).ServeHTTP(rec403, httptest.NewRequest(http.MethodGet, "/api/conversations/dm1/messages", nil))
		if rec403.Code != http.StatusForbidden {
			t.Fatalf("não participante: status = %d, want 403", rec403.Code)
		}

		store.listErr = errors.New("db fora")
		rec500 := httptest.NewRecorder()
		editRouter(svc, "ana", canRead, fakeAccess{}).ServeHTTP(rec500, httptest.NewRequest(http.MethodGet, "/api/conversations/dm1/messages", nil))
		if rec500.Code != http.StatusInternalServerError {
			t.Fatalf("erro: status = %d, want 500", rec500.Code)
		}
	})
}

func TestListAroundAndAfterDB(t *testing.T) {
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
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}

	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	userA := uuid.NewString()
	serverID, channelID := uuid.NewString(), uuid.NewString()
	name := "u" + strings.ReplaceAll(userA, "-", "")[:12]
	exec(`INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`, userA, name)
	t.Cleanup(func() {
		db.Exec(ctx, `DELETE FROM servers WHERE id = $1`, serverID)
		db.Exec(ctx, `DELETE FROM users WHERE id = $1`, userA)
	})
	exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 's', '', $2)`, serverID, userA)
	exec(`INSERT INTO channels (id, server_id, name, type, created_by, position) VALUES ($1, $2, 'geral', 'text', $3, 0)`, channelID, serverID, userA)

	want := seedMessages(t, db, "channel_id", channelID, userA) // DESC: índice 0 é mais nova, 119 é mais antiga
	repo := MessageRepository(db)
	scope := channelScope(channelID)

	// Alvo no meio (índice 70 na ordem DESC): 24 mais novas (46..69) + alvo (70) + 25 mais antigas (71..95)
	targetID := want[70]
	window, err := repo.ListRoom(ctx, scope, ListParams{Limit: 50, Around: targetID})
	if err != nil {
		t.Fatal(err)
	}
	expectedWindow := want[46:96]
	if len(window) != len(expectedWindow) {
		t.Fatalf("around len = %d, want %d", len(window), len(expectedWindow))
	}
	for i := range expectedWindow {
		if window[i].ID != expectedWindow[i] {
			t.Fatalf("around[%d] = %s, want %s", i, window[i].ID, expectedWindow[i])
		}
	}

	// After da mensagem mais nova da janela (índice 46): deve trazer índices 26..45 (20 mensagens, em ordem DESC)
	newer, err := repo.ListRoom(ctx, scope, ListParams{Limit: 20, After: want[46]})
	if err != nil {
		t.Fatal(err)
	}
	expectedAfter := want[26:46]
	if len(newer) != len(expectedAfter) {
		t.Fatalf("after len = %d, want %d", len(newer), len(expectedAfter))
	}
	for i := range expectedAfter {
		if newer[i].ID != expectedAfter[i] {
			t.Fatalf("after[%d] = %s, want %s", i, newer[i].ID, expectedAfter[i])
		}
	}

	// Around de mensagem inexistente ou UUID inválido devolve lista vazia sem erro.
	missing, err := repo.ListRoom(ctx, scope, ListParams{Limit: 50, Around: uuid.NewString()})
	if err != nil || len(missing) != 0 {
		t.Fatalf("around inexistente: len=%d err=%v", len(missing), err)
	}
	invalid, err := repo.ListRoom(ctx, scope, ListParams{Limit: 50, Around: "nao-e-uuid"})
	if err != nil || len(invalid) != 0 {
		t.Fatalf("around inválido: len=%d err=%v", len(invalid), err)
	}
}
