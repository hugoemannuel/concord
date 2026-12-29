package salinhasemjogo

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

// call faz a chamada como user, com o host do app no cabeçalho.
func call(t *testing.T, w *world, user, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(w.svc), func(c *gin.Context) { c.Set("userID", user) })
	rec := httptest.NewRecorder()
	req := httptest.NewRequest(method, "/api"+path, strings.NewReader(body))
	req.Host = "salinha.app"
	req.Header.Set("X-Forwarded-Proto", "https")
	r.ServeHTTP(rec, req)
	return rec
}

func wantStatus(t *testing.T, rec *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if rec.Code != status {
		t.Fatalf("status = %d, quer %d (body %s)", rec.Code, status, rec.Body.String())
	}
	if code == "" {
		return
	}
	var body struct {
		Code string `json:"code"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	if body.Code != code {
		t.Fatalf("code = %q, quer %q", body.Code, code)
	}
}

func TestHandlerPublishAndSeats(t *testing.T) {
	w := newWorld()
	starts := w.now.Add(time.Hour).Format(time.RFC3339)
	rec := call(t, w, "ana", http.MethodPost, "/salinhas",
		`{"kind":"vagas","server_id":"toca","channel_id":"toca:voz","game":"CS2","starts_at":"`+starts+`","team_size":2}`)
	wantStatus(t, rec, http.StatusCreated, "")
	var v MatchView
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil || v.ID == "" {
		t.Fatalf("partida = %s", rec.Body.String())
	}
	wantStatus(t, call(t, w, "bia", http.MethodPost, "/salinhas/"+v.ID+"/seats", ""), http.StatusOK, "")
	if dm := w.notify.sent["bia"][0]; !strings.Contains(dm, "https://salinha.app/salinhas/"+v.ID) {
		t.Fatalf("o link usa o endereço do app: %q", dm)
	}
	wantStatus(t, call(t, w, "duda", http.MethodPost, "/salinhas/"+v.ID+"/seats", ""), http.StatusConflict, "full")
	wantStatus(t, call(t, w, "bia", http.MethodPost, "/salinhas/"+v.ID+"/seats", ""), http.StatusConflict, "already_in")
	wantStatus(t, call(t, w, "bia", http.MethodDelete, "/salinhas/"+v.ID+"/seats/me", ""), http.StatusNoContent, "")
	wantStatus(t, call(t, w, "bia", http.MethodGet, "/salinhas?kind=vagas", ""), http.StatusOK, "")
	wantStatus(t, call(t, w, "bia", http.MethodGet, "/salinhas?kind=x", ""), http.StatusBadRequest, "invalid_kind")
	wantStatus(t, call(t, w, "bia", http.MethodDelete, "/salinhas/"+v.ID, ""), http.StatusForbidden, "forbidden")
	wantStatus(t, call(t, w, "ana", http.MethodDelete, "/salinhas/"+v.ID, ""), http.StatusNoContent, "")
	wantStatus(t, call(t, w, "bia", http.MethodPost, "/salinhas/"+v.ID+"/seats", ""), http.StatusGone, "gone")
}

func TestHandlerListsServerOnlyMatchesForMembers(t *testing.T) {
	w := newWorld()
	serverID := "6f1c1b7e-8a5e-4a51-9f2a-111111111111"
	w.members.members[serverID+"|ana"] = true
	w.store.names[serverID] = "Toca"
	w.store.optIn[serverID] = false
	_, err := w.svc.Publish(context.Background(), "ana", PublishInput{
		Kind: KindVagas, Audience: AudienceServer, ServerID: serverID, ChannelID: serverID + ":voz",
		PostChannelID: serverID + ":texto", Game: "CS2", StartsAt: w.now.Add(time.Hour), TeamSize: 2,
	})
	if err != nil {
		t.Fatal(err)
	}

	wantStatus(t, call(t, w, "ana", http.MethodGet, "/servers/"+serverID+"/salinhas-internas", ""), http.StatusOK, "")
	wantStatus(t, call(t, w, "bia", http.MethodGet, "/servers/"+serverID+"/salinhas-internas", ""), http.StatusForbidden, "not_member")
}

func TestHandlerErrors(t *testing.T) {
	w := newWorld()
	v := w.publish(KindDuelo, 2, 0)
	wantStatus(t, call(t, w, "ana", http.MethodPost, "/salinhas", `{`), http.StatusBadRequest, "invalid")
	wantStatus(t, call(t, w, "ana", http.MethodPost, "/salinhas",
		`{"kind":"duelo","audience":"server","server_id":"toca","channel_id":"toca:voz","game":"CS2","starts_at":"`+w.now.Add(time.Hour).Format(time.RFC3339)+`","team_size":2}`),
		http.StatusBadRequest, "invalid_audience")
	wantStatus(t, call(t, w, "ana", http.MethodGet, "/salinhas/nao-e-uuid", ""), http.StatusBadRequest, "invalid")
	wantStatus(t, call(t, w, "mau", http.MethodGet, "/salinhas/"+v.ID, ""), http.StatusNotFound, "not_found")
	wantStatus(t, call(t, w, "bia", http.MethodPost, "/salinhas/"+v.ID+"/seats", `{"side":"b"}`), http.StatusConflict, "no_challenger")
	wantStatus(t, call(t, w, "bia", http.MethodPost, "/salinhas/"+v.ID+"/challenge", `{"server_id":"cla"}`), http.StatusOK, "")
	wantStatus(t, call(t, w, "duda", http.MethodPost, "/salinhas/"+v.ID+"/challenge", `{"server_id":"cla"}`), http.StatusConflict, "already_accepted")
	wantStatus(t, call(t, w, "bia", http.MethodDelete, "/salinhas/"+v.ID+"/challenge", ""), http.StatusNoContent, "")
	other := "6f1c1b7e-8a5e-4a51-9f2a-111111111111"
	wantStatus(t, call(t, w, "ana", http.MethodGet, "/servers/"+other+"/salinhas-em-jogo", ""), http.StatusForbidden, "not_member")
	wantStatus(t, call(t, w, "ana", http.MethodPut, "/servers/"+other+"/salinhas-em-jogo", `{}`), http.StatusBadRequest, "invalid")
}

func TestHandlerTeamAndSettings(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 3, 0)
	nobody := "6f1c1b7e-8a5e-4a51-9f2a-222222222222"
	wantStatus(t, call(t, w, "ana", http.MethodDelete, "/salinhas/"+v.ID+"/team/caio", ""), http.StatusBadRequest, "invalid")
	wantStatus(t, call(t, w, "ana", http.MethodDelete, "/salinhas/"+v.ID+"/team/"+nobody, ""), http.StatusNotFound, "not_found")
	other := "6f1c1b7e-8a5e-4a51-9f2a-111111111111"
	wantStatus(t, call(t, w, "ana", http.MethodPut, "/servers/"+other+"/salinhas-em-jogo", `{"post_channel_id":""}`), http.StatusForbidden, "not_member")
}
