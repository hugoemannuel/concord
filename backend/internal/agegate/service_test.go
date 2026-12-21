package agegate

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

type fakeStore struct {
	rec     Record
	servers []string
	// failServers: quantas leituras dos servidores ainda falham.
	failServers int
	loadErr     error
	// canceled: alguma leitura veio com o contexto já cancelado.
	canceled bool
}

func (f *fakeStore) Load(context.Context, string) (Record, error) { return f.rec, f.loadErr }
func (f *fakeStore) Confirm(context.Context, string) error {
	now := time.Now()
	f.rec.ConfirmedAt = &now
	return nil
}
func (f *fakeStore) Undo(context.Context, string) error { f.rec.ConfirmedAt = nil; return nil }
func (f *fakeStore) RestrictedServers(ctx context.Context, _ string) ([]string, error) {
	f.canceled = f.canceled || ctx.Err() != nil
	if f.failServers > 0 {
		f.failServers--
		return nil, errors.New("banco fora")
	}
	return f.servers, nil
}

// effects anota, na ordem, o que o serviço mandou os outros fazerem.
type effects struct{ log []string }

func (e *effects) InvalidateServer(id string)                { e.log = append(e.log, "perms:"+id) }
func (e *effects) RevalidateServer(id string)                { e.log = append(e.log, "salas:"+id) }
func (e *effects) LeaveIfBarred(_ context.Context, u string) { e.log = append(e.log, "voz:"+u) }
func (e *effects) SendToUser(u string, event []byte) {
	e.log = append(e.log, "aviso:"+u+":"+string(event))
}

func newTestService(st *fakeStore) (*Service, *effects) {
	e := &effects{}
	return NewService(st, e, e, e), e
}

func TestConfirmarReaplicaTudoNaOrdem(t *testing.T) {
	svc, e := newTestService(&fakeStore{servers: []string{"s1", "s2"}})
	state, err := svc.Confirm(context.Background(), "ana")
	if err != nil || state.Status != StatusConfirmed {
		t.Fatalf("%+v %v", state, err)
	}
	// As permissões antes das salas e da voz: elas leem o snapshot novo.
	if got := e.log[:5]; !reflect.DeepEqual(got, []string{"perms:s1", "salas:s1", "perms:s2", "salas:s2", "voz:ana"}) {
		t.Fatalf("ordem = %v", got)
	}
	if last := e.log[5]; !strings.HasPrefix(last, "aviso:ana:") || !strings.Contains(last, `"age_gate:update"`) || !strings.Contains(last, `"confirmed"`) {
		t.Fatalf("aviso aos outros aparelhos = %s", last)
	}
}

func TestDesfazerSemCanal18NaoMexeEmNada(t *testing.T) {
	svc, e := newTestService(&fakeStore{rec: Record{}.confirmed()})
	state, err := svc.Undo(context.Background(), "ana")
	if err != nil || state.Status != StatusNone || len(e.log) != 1 {
		t.Fatalf("%+v %v %v", state, err, e.log)
	}
}

func TestMenorNaoConfirma(t *testing.T) {
	st := &fakeStore{rec: date(time.Now().Year()-15, 1, 1)}
	svc, e := newTestService(st)
	if _, err := svc.Confirm(context.Background(), "ana"); !errors.Is(err, ErrUnderage) || st.rec.ConfirmedAt != nil || len(e.log) != 0 {
		t.Fatalf("err = %v, gravado = %v, efeitos = %v", err, st.rec.ConfirmedAt, e.log)
	}
	st.rec = Record{}.held(time.Now().Add(time.Hour))
	if _, err := svc.Confirm(context.Background(), "ana"); !errors.Is(err, ErrWaiting) || st.rec.ConfirmedAt != nil {
		t.Fatalf("na carência: %v", err)
	}
}

func TestDataNovaTentaDeNovoSeOBancoFalha(t *testing.T) {
	st := &fakeStore{servers: []string{"s1"}, failServers: 1}
	svc, e := newTestService(st)
	svc.BirthdayChanged(context.Background(), "ana")
	if len(e.log) == 0 || e.log[0] != "perms:s1" {
		t.Fatalf("efeitos = %v", e.log)
	}
	st.failServers = 2
	e.log = nil
	svc.BirthdayChanged(context.Background(), "ana") // desiste sem entrar em pânico
	if len(e.log) != 0 {
		t.Fatalf("efeitos = %v", e.log)
	}
}

func TestRotas(t *testing.T) {
	gin.SetMode(gin.TestMode)
	tests := []struct {
		name, method string
		store        *fakeStore
		status       int
		body         string
	}{
		{"ler", http.MethodGet, &fakeStore{}, 200, `{"status":"none"}`},
		{"confirmar", http.MethodPut, &fakeStore{}, 200, `{"status":"confirmed"}`},
		{"desfazer", http.MethodDelete, &fakeStore{rec: Record{}.confirmed()}, 200, `{"status":"none"}`},
		{"menor", http.MethodPut, &fakeStore{rec: date(time.Now().Year()-10, 1, 1)}, 403, `"code":"underage"`},
		{"carência", http.MethodPut, &fakeStore{rec: Record{}.held(time.Now().Add(time.Hour))}, 403, `"code":"birthday_changed"`},
		{"banco fora", http.MethodGet, &fakeStore{loadErr: errors.New("boom")}, 500, `failed to check age gate`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			svc, _ := newTestService(tt.store)
			router := gin.New()
			Routes(router.Group("/api"), NewHandler(svc), func(c *gin.Context) { c.Set("userID", "ana") })
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, httptest.NewRequest(tt.method, "/api/users/me/age-gate", nil))
			if rec.Code != tt.status || !strings.Contains(rec.Body.String(), tt.body) {
				t.Errorf("%d %s", rec.Code, rec.Body)
			}
		})
	}
}

// O app desconectou logo depois de desfazer: a regra é reaplicada mesmo assim.
func TestReaplicaMesmoComOPedidoCancelado(t *testing.T) {
	st := &fakeStore{servers: []string{"s1"}}
	svc, e := newTestService(st)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := svc.Refresh(ctx, "ana"); err != nil || st.canceled || len(e.log) == 0 {
		t.Fatalf("err = %v, leu com contexto cancelado = %v, efeitos = %v", err, st.canceled, e.log)
	}
}
