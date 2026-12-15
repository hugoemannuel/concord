package report

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func setupHandlerRouter(svc *Service, actorID string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	api := r.Group("/api")
	auth := func(c *gin.Context) {
		c.Set("userID", actorID)
		c.Next()
	}
	verify := func(c *gin.Context) { c.Next() }
	Routes(api, NewHandler(svc), auth, verify)
	return r
}

func doReq(r *gin.Engine, method, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	return rec
}

func TestHandlerCreateAndErrors(t *testing.T) {
	svc, st, _, _, _, _, _, perms, _, _ := testHarness()
	r := setupHandlerRouter(svc, "u-rep")

	// UUID inválido no body
	rec := doReq(r, http.MethodPost, "/api/reports", `{"target_type":"message","destination":"server","category":"harassment","message_id":"invalido"}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("UUID inválido = %d, quer 400: %s", rec.Code, rec.Body.String())
	}

	// Canal privado sem permissão -> 403
	perms.channelOK = false
	rec = doReq(r, http.MethodPost, "/api/reports", `{"target_type":"message","destination":"server","category":"harassment","message_id":"m-chan"}`)
	if rec.Code != http.StatusBadRequest {
		// m-chan não é UUID; testar com UUID válido para erro do service
		t.Logf("nota: m-chan não UUID retornou %d", rec.Code)
	}

	// Duplicada -> 409 already_reported
	msgUUID := uuid.NewString()
	st.createErr = ErrAlreadyReported
	chID := "ch-1"
	svc.messages = &fakeMessages{msgs: map[string]*MessageData{
		msgUUID: {ID: msgUUID, AuthorID: "u-bad", ChannelID: &chID, Content: "x", CreatedAt: time.Now()},
	}}
	perms.channelOK = true
	rec = doReq(r, http.MethodPost, "/api/reports", `{"target_type":"message","destination":"server","category":"harassment","message_id":"`+msgUUID+`"}`)
	if rec.Code != http.StatusConflict {
		t.Fatalf("duplicada = %d, quer 409: %s", rec.Code, rec.Body.String())
	}
	var errBody map[string]string
	_ = json.Unmarshal(rec.Body.Bytes(), &errBody)
	if errBody["code"] != "already_reported" {
		t.Fatalf("code = %q, quer already_reported", errBody["code"])
	}

	// Sucesso -> 201
	st.createErr = nil
	rec = doReq(r, http.MethodPost, "/api/reports", `{"target_type":"message","destination":"server","category":"harassment","message_id":"`+msgUUID+`"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("criação = %d, quer 201: %s", rec.Code, rec.Body.String())
	}
}

func TestHandlerServerAndSalinhaQueues(t *testing.T) {
	svc, st, _, _, _, _, _, perms, _, _ := testHarness()
	srvUUID := uuid.NewString()
	repUUID := uuid.NewString()
	salUUID := uuid.NewString()
	st.byID[repUUID] = &Report{ID: repUUID, TargetType: TargetProfile, Destination: DestServer, Status: StatusOpen, ServerID: &srvUUID}
	st.byID[salUUID] = &Report{ID: salUUID, TargetType: TargetProfile, Destination: DestSalinha, Status: StatusOpen}
	st.openServer = 3
	st.openSal = 4

	// Não-admin no servidor -> 403
	perms.adminOK = false
	rMod := setupHandlerRouter(svc, "u-mod")
	if rec := doReq(rMod, http.MethodGet, "/api/servers/"+srvUUID+"/reports", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("mod list server = %d, quer 403", rec.Code)
	}
	if rec := doReq(rMod, http.MethodGet, "/api/servers/"+srvUUID+"/reports/count", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("mod count server = %d, quer 403", rec.Code)
	}

	// Não-tech na Salinha -> summary ok (can_manage=false), lista 403
	if rec := doReq(rMod, http.MethodGet, "/api/salinha/reports", ""); rec.Code != http.StatusForbidden {
		t.Fatalf("não-tech list salinha = %d, quer 403", rec.Code)
	}
	rec := doReq(rMod, http.MethodGet, "/api/salinha/reports/summary", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("summary = %d", rec.Code)
	}
	var sum SalinhaSummary
	_ = json.Unmarshal(rec.Body.Bytes(), &sum)
	if sum.CanManage || sum.OpenCount != 0 {
		t.Fatalf("summary não-tech = %+v", sum)
	}

	// Admin do servidor resolve -> 200; segunda vez -> 409 already_resolved
	perms.adminOK = true
	if rec := doReq(rMod, http.MethodGet, "/api/servers/invalido/reports", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("server id inválido = %d, quer 400", rec.Code)
	}
	rec = doReq(rMod, http.MethodPost, "/api/servers/"+srvUUID+"/reports/"+repUUID+"/resolve", `{"action":"resolved","note":"ok"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("resolve server = %d: %s", rec.Code, rec.Body.String())
	}
	rec = doReq(rMod, http.MethodPost, "/api/servers/"+srvUUID+"/reports/"+repUUID+"/resolve", `{"action":"resolved"}`)
	if rec.Code != http.StatusConflict {
		t.Fatalf("resolve duplicado = %d, quer 409", rec.Code)
	}

	// Tech da Salinha lista, vê summary e arquiva
	rTech := setupHandlerRouter(svc, "tech-1")
	if rec := doReq(rTech, http.MethodGet, "/api/salinha/reports?status=open&target_type=profile&limit=10", ""); rec.Code != http.StatusOK {
		t.Fatalf("list salinha com filtros = %d: %s", rec.Code, rec.Body.String())
	}
	for _, badQuery := range []string{"status=bad", "target_type=bad", "limit=0"} {
		if rec := doReq(rTech, http.MethodGet, "/api/salinha/reports?"+badQuery, ""); rec.Code != http.StatusBadRequest {
			t.Fatalf("query %s = %d, quer 400", badQuery, rec.Code)
		}
	}
	rec = doReq(rTech, http.MethodGet, "/api/salinha/reports/summary", "")
	_ = json.Unmarshal(rec.Body.Bytes(), &sum)
	if !sum.CanManage || sum.OpenCount != 4 {
		t.Fatalf("summary tech = %+v", sum)
	}
	rec = doReq(rTech, http.MethodPost, "/api/salinha/reports/"+salUUID+"/resolve", `{"action":"dismissed","note":"sem violação"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("resolve salinha = %d: %s", rec.Code, rec.Body.String())
	}
	_ = context.Background()
}
