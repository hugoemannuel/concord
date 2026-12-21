package channel

import (
	"net/http"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/audit/audittest"
)

func TestMarcar18GravaAuditaEAvisa(t *testing.T) {
	store, log := newPermStore(), &audittest.Recorder{}
	rec := auditRequest(t, store, log, "mod", http.MethodPut, "/servers/s1/channels/geral", `{"name":"geral","age_restricted":true}`)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"age_restricted":true`) || !store.channels["geral"].AgeRestricted {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	e, _ := log.Last()
	if want := []audit.Change{{Field: "age_restricted", Before: false, After: true}}; !reflect.DeepEqual(e.Changes, want) {
		t.Fatalf("auditoria: %+v", e)
	}
	// App antigo não manda o campo: a marca fica.
	auditRequest(t, store, log, "mod", http.MethodPut, "/servers/s1/channels/geral", `{"name":"novo"}`)
	if !store.channels["geral"].AgeRestricted {
		t.Fatal("editar sem o campo desmarcou o 18+")
	}
	// Sem permissão não marca nem desmarca.
	if rec := auditRequest(t, store, log, "ana", http.MethodPut, "/servers/s1/channels/geral", `{"name":"x","age_restricted":false}`); rec.Code != http.StatusForbidden {
		t.Fatalf("ana: %d", rec.Code)
	}
}

func TestCreate18(t *testing.T) {
	store, log := newPermStore(), &audittest.Recorder{}
	rec := auditRequest(t, store, log, "mod", http.MethodPost, "/servers/s1/channels", `{"name":"noite","age_restricted":true}`)
	if rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"age_restricted":true`) {
		t.Fatalf("status %d %s", rec.Code, rec.Body)
	}
	e, _ := log.Last()
	want := []audit.Change{{Field: "name", After: "noite"}, {Field: "type", After: TypeText}, {Field: "age_restricted", After: true}}
	if !reflect.DeepEqual(e.Changes, want) {
		t.Fatalf("auditoria: %+v", e.Changes)
	}
}

func TestSoOTrocarDo18MudaPermissoes(t *testing.T) {
	pub := &permPublisher{}
	svc := newService(newPermStore(), pub)
	svc.publishAccessChange(&Channel{ServerID: "s1"}, &Channel{ServerID: "s1"})
	if n := len(pub.invalidated); n != 0 {
		t.Fatalf("sem mudança avisou %d vez(es)", n)
	}
	svc.publishAccessChange(&Channel{ServerID: "s1"}, &Channel{ServerID: "s1", AgeRestricted: true})
	if n := len(pub.invalidated); n != 1 {
		t.Fatalf("mudou e avisou %d vez(es)", n)
	}
	newService(newPermStore(), nil).publishAccessChange(&Channel{}, &Channel{AgeRestricted: true}) // sem publicador
}
