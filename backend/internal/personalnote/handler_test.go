package personalnote

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

const (
	ana  = "11111111-1111-4111-8111-111111111111"
	bia  = "22222222-2222-4222-8222-222222222222"
	caio = "33333333-3333-4333-8333-333333333333"
)

// memStore guarda por "dono>pessoa", como a chave da tabela.
type memStore struct {
	nicknames, notes map[string]string
	err              error
}

func (m *memStore) Nicknames(_ context.Context, ownerID string) ([]Nickname, error) {
	out := []Nickname{}
	for key, nick := range m.nicknames {
		if owner, target, _ := strings.Cut(key, ">"); owner == ownerID {
			out = append(out, Nickname{UserID: target, Nickname: nick})
		}
	}
	return out, m.err
}

func (m *memStore) Note(_ context.Context, ownerID, targetID string) (string, error) {
	return m.notes[ownerID+">"+targetID], m.err
}

func put(m map[string]string, key, value string) {
	if value == "" {
		delete(m, key)
		return
	}
	m[key] = value
}

func (m *memStore) SetNickname(_ context.Context, ownerID, targetID, nickname string) error {
	if m.err == nil {
		put(m.nicknames, ownerID+">"+targetID, nickname)
	}
	return m.err
}

func (m *memStore) SetNote(_ context.Context, ownerID, targetID, note string) error {
	if m.err == nil {
		put(m.notes, ownerID+">"+targetID, note)
	}
	return m.err
}

// friendsOfAna: Ana é amiga da Bia; do Caio, não.
type friendsOfAna struct{ err error }

func (f friendsOfAna) AreFriends(_ context.Context, a, b string) (bool, error) {
	return a+b == ana+bia || a+b == bia+ana, f.err
}

type sent struct{ userID, event string }

type fakeSessions struct{ events []sent }

func (f *fakeSessions) SendToUser(userID string, event []byte) {
	f.events = append(f.events, sent{userID, string(event)})
}

type kit struct {
	router   *gin.Engine
	store    *memStore
	sessions *fakeSessions
}

// newKit: quem chama vem no cabeçalho X-User (no lugar do token).
func newKit() *kit {
	gin.SetMode(gin.TestMode)
	k := &kit{router: gin.New(), store: &memStore{nicknames: map[string]string{}, notes: map[string]string{}}, sessions: &fakeSessions{}}
	h := NewHandler(NewService(k.store, friendsOfAna{}, k.sessions))
	Routes(k.router.Group("/api"), h, func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")) })
	return k
}

func (k *kit) do(user, method, path string, body any) *httptest.ResponseRecorder {
	data, _ := json.Marshal(body)
	req := httptest.NewRequest(method, "/api/users/"+path, strings.NewReader(string(data)))
	req.Header.Set("X-User", user)
	w := httptest.NewRecorder()
	k.router.ServeHTTP(w, req)
	return w
}

func expect(t *testing.T, w *httptest.ResponseRecorder, status int, body string) {
	t.Helper()
	if got := strings.TrimSpace(w.Body.String()); w.Code != status || (body != "" && got != body) {
		t.Fatalf("resposta = %d %s, quer %d %s", w.Code, got, status, body)
	}
}

func TestApelidoENotaGravamELeemSoODono(t *testing.T) {
	k := newKit()
	expect(t, k.do(ana, http.MethodPut, bia+"/friend-nickname", gin.H{"nickname": "  Bibi  "}), 200, `{"nickname":"Bibi"}`)
	expect(t, k.do(ana, http.MethodPut, bia+"/personal-note", gin.H{"note": "deve um café\r\n"}), 200, `{"note":"deve um café"}`)

	expect(t, k.do(ana, http.MethodGet, "me/friend-nicknames", nil), 200, `[{"user_id":"`+bia+`","nickname":"Bibi"}]`)
	expect(t, k.do(ana, http.MethodGet, bia+"/personal-note", nil), 200, `{"note":"deve um café"}`)
}

// B não tem como saber que A anotou algo: as respostas dela são as mesmas de
// quando ninguém anotou, e nenhum evento vai para outra pessoa.
func TestPessoaAnotadaNaoFicaSabendo(t *testing.T) {
	k := newKit()
	paths := []string{"me/friend-nicknames", ana + "/personal-note", bia + "/personal-note", caio + "/personal-note"}
	before := map[string]string{}
	for _, p := range paths {
		before[p] = k.do(bia, http.MethodGet, p, nil).Body.String()
	}

	k.do(ana, http.MethodPut, bia+"/friend-nickname", gin.H{"nickname": "Bibi"})
	k.do(ana, http.MethodPut, bia+"/personal-note", gin.H{"note": "segredo"})
	k.do(ana, http.MethodPut, bia+"/friend-nickname", gin.H{"nickname": ""})

	for _, p := range paths {
		if after := k.do(bia, http.MethodGet, p, nil).Body.String(); after != before[p] {
			t.Errorf("GET %s mudou para a pessoa anotada: %s -> %s", p, before[p], after)
		}
	}
	if len(k.sessions.events) != 3 {
		t.Fatalf("eventos = %d, quer 3", len(k.sessions.events))
	}
	for _, e := range k.sessions.events {
		if e.userID != ana {
			t.Errorf("evento foi para %s: %s", e.userID, e.event)
		}
	}
	if want := `{"payload":{"note":"segredo","user_id":"` + bia + `"},"type":"personal:note"}`; k.sessions.events[1].event != want {
		t.Errorf("evento = %s, quer %s", k.sessions.events[1].event, want)
	}
}

func TestVazioTira(t *testing.T) {
	k := newKit()
	k.store.nicknames[ana+">"+caio] = "Antigo" // já não é amigo: ainda dá para tirar
	k.store.notes[ana+">"+caio] = "x"
	expect(t, k.do(ana, http.MethodPut, caio+"/friend-nickname", gin.H{"nickname": "  "}), 200, `{"nickname":""}`)
	expect(t, k.do(ana, http.MethodPut, caio+"/personal-note", gin.H{"note": " \n "}), 200, `{"note":""}`)
	if len(k.store.nicknames)+len(k.store.notes) != 0 {
		t.Fatalf("sobrou %v %v", k.store.nicknames, k.store.notes)
	}
}

func TestRecusas(t *testing.T) {
	tests := []struct {
		name, path string
		body       any
		status     int
		code       string
	}{
		{"apelido de quem não é amigo", caio + "/friend-nickname", gin.H{"nickname": "Caco"}, 409, "not_friends"},
		{"apelido em si", ana + "/friend-nickname", gin.H{"nickname": "Eu"}, 400, "self"},
		{"apelido longo", bia + "/friend-nickname", gin.H{"nickname": strings.Repeat("á", 33)}, 400, "invalid_nickname"},
		{"apelido com invisível", bia + "/friend-nickname", gin.H{"nickname": "a\u200bb"}, 400, "invalid_nickname"},
		{"nota em si", ana + "/personal-note", gin.H{"note": "x"}, 400, "self"},
		{"nota longa", bia + "/personal-note", gin.H{"note": strings.Repeat("á", 501)}, 400, "invalid_note"},
		{"nota com NUL", bia + "/personal-note", gin.H{"note": "a\x00b"}, 400, "invalid_note"},
		{"sem o campo", bia + "/personal-note", gin.H{}, 400, "invalid"},
		{"campo nulo", bia + "/friend-nickname", gin.H{"nickname": nil}, 400, "invalid"},
		{"id que não é id", "bia/personal-note", gin.H{"note": "x"}, 400, "invalid"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			k := newKit()
			w := k.do(ana, http.MethodPut, tt.path, tt.body)
			var got struct{ Code string }
			_ = json.Unmarshal(w.Body.Bytes(), &got)
			if w.Code != tt.status || got.Code != tt.code {
				t.Fatalf("resposta = %d %s, quer %d %s", w.Code, w.Body, tt.status, tt.code)
			}
			if len(k.sessions.events)+len(k.store.notes)+len(k.store.nicknames) != 0 {
				t.Fatal("recusou mas gravou ou avisou")
			}
		})
	}
}

func TestLimitesAceitos(t *testing.T) {
	k := newKit()
	expect(t, k.do(ana, http.MethodPut, bia+"/friend-nickname", gin.H{"nickname": strings.Repeat("á", 32)}), 200, "")
	expect(t, k.do(ana, http.MethodPut, caio+"/personal-note", gin.H{"note": strings.Repeat("á\n", 250)}), 200, "")
}

func TestErroDoBancoNaoVazaNemAvisa(t *testing.T) {
	k := newKit()
	k.store.err = errors.New("banco fora")
	expect(t, k.do(ana, http.MethodPut, bia+"/personal-note", gin.H{"note": "x"}), 500, `{"code":"internal","error":"internal error"}`)
	expect(t, k.do(ana, http.MethodPut, bia+"/friend-nickname", gin.H{"nickname": "x"}), 500, "")
	expect(t, k.do(ana, http.MethodGet, "me/friend-nicknames", nil), 500, "")
	if len(k.sessions.events) != 0 {
		t.Fatal("avisou sem gravar")
	}
}

func TestSemSessao(t *testing.T) {
	k := newKit()
	expect(t, k.do("", http.MethodGet, "me/friend-nicknames", nil), 401, "")
	expect(t, k.do("", http.MethodGet, bia+"/personal-note", nil), 401, "")
	expect(t, k.do("", http.MethodPut, bia+"/personal-note", gin.H{"note": "x"}), 401, "")
}

func TestFalhaAoConferirAmizade(t *testing.T) {
	s := NewService(&memStore{}, friendsOfAna{err: errors.New("banco fora")}, &fakeSessions{})
	if _, err := s.SetNickname(context.Background(), ana, bia, "Bibi"); err == nil || errors.Is(err, ErrNotFriends) {
		t.Fatalf("erro = %v", err)
	}
}
