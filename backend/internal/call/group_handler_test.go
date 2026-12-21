package call

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func groupRequest(r *groupRig, userID, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	engine := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", userID) }
	h := CallHandler(r.s, nil)
	h.SetGroups(r.g)
	CallRoutes(engine.Group("/api"), h, auth, auth)
	rec := httptest.NewRecorder()
	engine.ServeHTTP(rec, httptest.NewRequest(method, "/api/calls"+path, strings.NewReader(body)))
	return rec
}

func TestGroupRoutes(t *testing.T) {
	r := newGroupRig()
	rec := groupRequest(r, "ana", http.MethodPost, "", `{"type":"group","conversation_id":"g1"}`)
	var call Call
	if rec.Code != http.StatusCreated || json.Unmarshal(rec.Body.Bytes(), &call) != nil || call.Type != TypeGroup {
		t.Fatalf("ligar: %d %s", rec.Code, rec.Body)
	}
	steps := []struct {
		name, user, method, path, body string
		want                           int
	}{
		{"sem conversa", "ana", http.MethodPost, "", `{"type":"group"}`, http.StatusBadRequest},
		{"de fora não liga", "eva", http.MethodPost, "", `{"type":"group","conversation_id":"g1"}`, http.StatusBadRequest},
		{"atender", "bia", http.MethodPost, "/" + call.ID + "/accept", "", http.StatusNoContent},
		{"de fora não entra", "eva", http.MethodPost, "/" + call.ID + "/accept", "", http.StatusForbidden},
		{"chamar de novo", "bia", http.MethodPost, "/" + call.ID + "/ring", `{"user_ids":["caio"]}`, http.StatusOK},
		{"de fora da chamada não chama", "dani", http.MethodPost, "/" + call.ID + "/ring", "", http.StatusForbidden},
		{"chamada que não existe", "bia", http.MethodPost, "/nada/ring", "", http.StatusNotFound},
		{"encerrar só tira quem pediu", "bia", http.MethodDelete, "/" + call.ID, "", http.StatusOK},
	}
	for _, s := range steps {
		if rec := groupRequest(r, s.user, s.method, s.path, s.body); rec.Code != s.want {
			t.Fatalf("%s: %d %s, queria %d", s.name, rec.Code, rec.Body, s.want)
		}
	}
	if !r.s.IsParticipant(call.ID, "ana") || r.s.IsParticipant(call.ID, "bia") {
		t.Fatal("a chamada deveria seguir só com ana")
	}
	rec = groupRequest(r, "caio", http.MethodGet, "/groups", "")
	var list []GroupCallState
	if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &list) != nil || len(list) != 1 || list[0].CallID != call.ID {
		t.Fatalf("listar: %d %s", rec.Code, rec.Body)
	}
}

func TestMapJoinError(t *testing.T) {
	if mapJoinError(ErrRingLimit) != http.StatusTooManyRequests || mapStartError(ErrRingLimit) != http.StatusTooManyRequests || mapJoinError(ErrBusy) != http.StatusConflict {
		t.Fatal("status errado")
	}
}

func TestGroupRouter(t *testing.T) {
	r := newGroupRig()
	call := r.start(t, "ana")
	next := &recordingRouter{}
	router := r.g.Router(next)
	of := func(id string) json.RawMessage { return json.RawMessage(`{"call_id":"` + id + `"}`) }

	router.HandleCallMessage("bia", "call:accept", of(call.ID))
	router.HandleCallMessage("caio", "call:decline", of(call.ID))
	if !r.s.IsParticipant(call.ID, "bia") || !same(r.lastState(t, "caio").Ringing, "dani") || len(next.types) != 0 {
		t.Fatalf("a chamada do grupo não foi tratada aqui: %v", next.types)
	}
	router.HandleCallMessage("eva", "call:accept", of(call.ID))
	if len(r.pub.eventsOf("call:error")) != 1 {
		t.Fatal("quem é de fora deveria receber o erro")
	}
	router.HandleCallMessage("bia", "call:accept", of("dm-1"))
	router.HandleCallMessage("bia", "call:decline", json.RawMessage(`x`))
	router.HandleCallMessage("bia", "call:leave", of(call.ID))
	if len(next.types) != 3 {
		t.Fatalf("o resto deveria seguir adiante: %v", next.types)
	}
}
