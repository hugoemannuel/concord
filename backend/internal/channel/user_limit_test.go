package channel

import (
	"net/http"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/audit/audittest"
)

func voiceStore() *permStore {
	store := newPermStore()
	store.channels["geral"].Type = TypeVoice
	return store
}

func TestUpdateLimiteGravaEAudita(t *testing.T) {
	store, log := voiceStore(), &audittest.Recorder{}
	rec := auditRequest(t, store, log, "mod", http.MethodPut, "/servers/s1/channels/geral", `{"name":"geral","user_limit":5}`)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"user_limit":5`) || store.channels["geral"].UserLimit != 5 {
		t.Fatalf("status %d %s, gravado %d", rec.Code, rec.Body, store.channels["geral"].UserLimit)
	}
	e, _ := log.Last()
	if want := []audit.Change{{Field: "user_limit", Before: 0, After: 5}}; !reflect.DeepEqual(e.Changes, want) {
		t.Fatalf("auditoria: %+v", e)
	}
	// App antigo não manda o campo: o limite fica.
	auditRequest(t, store, log, "mod", http.MethodPut, "/servers/s1/channels/geral", `{"name":"novo"}`)
	if store.channels["geral"].UserLimit != 5 {
		t.Fatal("editar sem o campo apagou o limite")
	}
}

func TestUpdateLimiteInvalidoE400(t *testing.T) {
	for _, tc := range []struct{ name, chType, limit string }{
		{"negativo", TypeVoice, "-1"},
		{"acima de 99", TypeVoice, "100"},
		{"canal de texto", TypeText, "5"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			store := newPermStore()
			store.channels["geral"].Type = tc.chType
			rec := auditRequest(t, store, &audittest.Recorder{}, "mod", http.MethodPut, "/servers/s1/channels/geral", `{"name":"geral","user_limit":`+tc.limit+`}`)
			if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), `"code":"invalid_user_limit"`) {
				t.Fatalf("status %d %s", rec.Code, rec.Body)
			}
			if store.channels["geral"].UserLimit != 0 {
				t.Fatal("valor inválido foi gravado")
			}
		})
	}
}

func TestUpdateLimiteExigeGerenciarCanais(t *testing.T) {
	store := voiceStore()
	rec := auditRequest(t, store, &audittest.Recorder{}, "ana", http.MethodPut, "/servers/s1/channels/geral", `{"name":"geral","user_limit":2}`)
	if rec.Code != http.StatusForbidden || store.channels["geral"].UserLimit != 0 {
		t.Fatalf("status %d, limite %d", rec.Code, store.channels["geral"].UserLimit)
	}
}

func TestCreateComLimite(t *testing.T) {
	store, log := newPermStore(), &audittest.Recorder{}
	rec := auditRequest(t, store, log, "mod", http.MethodPost, "/servers/s1/channels", `{"name":"duo","type":"voice","user_limit":2}`)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"user_limit":2`) {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	e, _ := log.Last()
	want := []audit.Change{{Field: "name", After: "duo"}, {Field: "type", After: TypeVoice}, {Field: "user_limit", After: 2}}
	if !reflect.DeepEqual(e.Changes, want) {
		t.Fatalf("auditoria: %+v", e.Changes)
	}
	rec = auditRequest(t, store, log, "mod", http.MethodPost, "/servers/s1/channels", `{"name":"x","type":"text","user_limit":2}`)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), `"code":"invalid_user_limit"`) {
		t.Fatalf("texto com limite: %d %s", rec.Code, rec.Body)
	}
}
