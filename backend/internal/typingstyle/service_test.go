package typingstyle

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

type fakeStore struct {
	saved   map[string]Style
	err     error
	cleared bool
}

func (f *fakeStore) Find(_ context.Context, userID string) (Style, error) {
	return f.saved[userID], f.err
}
func (f *fakeStore) Save(_ context.Context, userID string, s Style) error {
	if f.err == nil {
		f.saved[userID] = s
	}
	return f.err
}
func (f *fakeStore) ClearPhrase(_ context.Context, userID string) (bool, error) {
	s := f.saved[userID]
	changed := s.Phrase() != ""
	f.saved[userID] = Style{Animation: s.Animation}
	return changed, f.err
}

type fakeForgetter struct{ ids []string }

func (f *fakeForgetter) Forget(userID string) { f.ids = append(f.ids, userID) }

func newKit(store *fakeStore) (*gin.Engine, *fakeForgetter, *Service) {
	gin.SetMode(gin.TestMode)
	memory := &fakeForgetter{}
	svc := NewService(store, memory)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(svc), func(c *gin.Context) { c.Set("userID", "ana") })
	return r, memory, svc
}

func do(r *gin.Engine, method, body string) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, "/api/users/me/typing-style", strings.NewReader(body)))
	return w
}

func TestGetPadraoTrazOCatalogo(t *testing.T) {
	r, _, _ := newKit(&fakeStore{saved: map[string]Style{}})
	w := do(r, http.MethodGet, "")
	body := w.Body.String()
	for _, want := range []string{`"animation":"pontinhos"`, `"phrase_id":""`, `"text":""`, `"max_text":40`, `"id":"textao"`, `"foguete"`} {
		if w.Code != http.StatusOK || !strings.Contains(body, want) {
			t.Fatalf("%d, falta %s em %s", w.Code, want, body)
		}
	}
}

func TestPutGravaNormalizadoEEsqueceAMemoria(t *testing.T) {
	store := &fakeStore{saved: map[string]Style{}}
	r, memory, _ := newKit(store)
	w := do(r, http.MethodPut, `{"animation":"cafe","phrase_id":"textao","text":"  já   vai "}`)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"text":"já vai"`) {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	if got := store.saved["ana"]; got != (Style{Animation: "cafe", Text: "já vai"}) {
		t.Fatalf("gravou %+v", got)
	}
	if len(memory.ids) != 1 || memory.ids[0] != "ana" {
		t.Fatalf("memória: %v", memory.ids)
	}
}

func TestPutRecusaComMotivo(t *testing.T) {
	store := &fakeStore{saved: map[string]Style{}}
	r, memory, _ := newKit(store)
	for body, want := range map[string]string{
		`{"animation":"laser"}`:                      ErrUnknownAnimation.Error(),
		`{"phrase_id":"nada"}`:                       ErrUnknownPhrase.Error(),
		`{"text":"entra em golpe.com"}`:              ErrTextLink.Error(),
		`{"text":"` + strings.Repeat("a", 41) + `"}`: ErrTextTooLong.Error(),
		`[]`: "pedido inválido",
	} {
		w := do(r, http.MethodPut, body)
		if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), want) {
			t.Errorf("%s: %d %s", body, w.Code, w.Body.String())
		}
	}
	if len(store.saved) != 0 || len(memory.ids) != 0 {
		t.Fatalf("recusado não grava: %v %v", store.saved, memory.ids)
	}
}

func TestErroDoBancoNaoVazaDetalhe(t *testing.T) {
	r, memory, _ := newKit(&fakeStore{saved: map[string]Style{}, err: errors.New("senha do banco")})
	for _, w := range []*httptest.ResponseRecorder{do(r, http.MethodGet, ""), do(r, http.MethodPut, `{}`)} {
		if w.Code != http.StatusInternalServerError || strings.Contains(w.Body.String(), "senha") {
			t.Fatalf("%d %s", w.Code, w.Body.String())
		}
	}
	if len(memory.ids) != 0 {
		t.Fatalf("sem gravar não há o que esquecer: %v", memory.ids)
	}
}

func TestClearPhraseDoTimeMantemAAnimacao(t *testing.T) {
	store := &fakeStore{saved: map[string]Style{"ana": {Animation: "cafe", Text: "frase ruim"}}}
	_, memory, svc := newKit(store)
	changed, err := svc.ClearPhrase(context.Background(), "ana")
	if err != nil || !changed || store.saved["ana"] != (Style{Animation: "cafe"}) {
		t.Fatalf("changed=%v err=%v %+v", changed, err, store.saved["ana"])
	}
	if len(memory.ids) != 1 {
		t.Fatalf("a frase limpa ainda sairia no próximo evento: %v", memory.ids)
	}
	if changed, _ := svc.ClearPhrase(context.Background(), "ana"); changed {
		t.Fatal("sem frase não muda nada")
	}
}

type fakeFriends struct{ calls []string }

func (f *fakeFriends) PublishFriendRequest(string, *user.User)   {}
func (f *fakeFriends) PublishFriendAccepted(string, *user.User)  {}
func (f *fakeFriends) PublishFriendDeclined(string, *user.User)  {}
func (f *fakeFriends) PublishFriendCancelled(string, *user.User) {}
func (f *fakeFriends) PublishFriendRemoved(string, *user.User)   {}
func (f *fakeFriends) PublishUserBlocked(id string, u *user.User) {
	f.calls = append(f.calls, "bloqueou "+id+" "+u.ID)
}
func (f *fakeFriends) PublishUserUnblocked(id string, u *user.User) {
	f.calls = append(f.calls, "desbloqueou "+id+" "+u.ID)
}

func TestWatchBlocksEsqueceQuemFoiBloqueadoERepassa(t *testing.T) {
	next, memory := &fakeFriends{}, &fakeForgetter{}
	w := WatchBlocks(next, memory)
	w.PublishUserBlocked("bia", &user.User{ID: "ana"})
	w.PublishUserUnblocked("bia", &user.User{ID: "ana"})
	if len(memory.ids) != 2 || memory.ids[0] != "ana" || memory.ids[1] != "ana" {
		t.Fatalf("esqueceu %v, quer a pessoa bloqueada", memory.ids)
	}
	if len(next.calls) != 2 || next.calls[0] != "bloqueou bia ana" {
		t.Fatalf("eventos repassados: %v", next.calls)
	}
}
