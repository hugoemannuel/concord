package agenda

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"

	"github.com/gin-gonic/gin"
)

const idA = "44444444-4444-4444-8444-444444444444"

func pedir(c cena, rem *ReminderService, metodo, rota, corpo string) (int, string) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(c.ScheduledService, rem), func(g *gin.Context) { g.Set("userID", "ana") })
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(metodo, "/api/users/me"+rota, strings.NewReader(corpo)))
	var body struct {
		Code string `json:"code"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	return rec.Code, body.Code
}

func TestRotas(t *testing.T) {
	em1h := agora.Add(time.Hour).Format(time.RFC3339)
	criar := func(extra string) string {
		return fmt.Sprintf(`{"channel_id":%q,"content":"oi","send_at":%q%s}`, canal1, em1h, extra)
	}
	casos := []struct {
		nome, metodo, rota, corpo string
		status                    int
		codigo                    string
	}{
		{"listar agendadas", "GET", "/scheduled-messages", "", 200, ""},
		{"agendar", "POST", "/scheduled-messages", criar(""), 201, ""},
		{"agendar com anexo", "POST", "/scheduled-messages", criar(`,"attachment_ids":["x"]`), 400, "invalid_request"},
		{"agendar sem horário", "POST", "/scheduled-messages", `{"channel_id":"` + canal1 + `","content":"oi"}`, 400, "invalid_time"},
		{"agendar JSON inválido", "POST", "/scheduled-messages", `{`, 400, "invalid_request"},
		{"mudar", "PATCH", "/scheduled-messages/" + idA, `{"content":"x"}`, 204, ""},
		{"mudar JSON inválido", "PATCH", "/scheduled-messages/" + idA, `{`, 400, "invalid_request"},
		{"mudar a que não existe", "PATCH", "/scheduled-messages/" + msg1, `{"content":"x"}`, 404, "not_found"},
		{"apagar", "DELETE", "/scheduled-messages/" + idA, "", 204, ""},
		{"apagar id inválido", "DELETE", "/scheduled-messages/x", "", 404, "not_found"},
		{"enviar já", "POST", "/scheduled-messages/" + idA + "/send", "", 204, ""},
		{"ver", "POST", "/scheduled-messages/seen", "", 204, ""},
		{"listar lembretes", "GET", "/message-reminders", "", 200, ""},
		{"lembrar", "PUT", "/message-reminders/" + msg1, `{"remind_at":"` + em1h + `"}`, 204, ""},
		{"lembrar sem horário", "PUT", "/message-reminders/" + msg1, `{}`, 400, "invalid_time"},
		{"lembrar JSON inválido", "PUT", "/message-reminders/" + msg1, `{`, 400, "invalid_request"},
		{"lembrar id inválido", "PUT", "/message-reminders/x", `{}`, 404, "not_found"},
		{"mudar lembrete", "PATCH", "/message-reminders/" + idA, `{"remind_at":"` + em1h + `"}`, 204, ""},
		{"apagar lembrete", "DELETE", "/message-reminders/" + idA, "", 204, ""},
		{"ver lembretes", "POST", "/message-reminders/seen", `{"ids":["` + idA + `"]}`, 204, ""},
		{"ver lembretes id inválido", "POST", "/message-reminders/seen", `{"ids":["x"]}`, 400, "invalid_request"},
	}
	for _, caso := range casos {
		t.Run(caso.nome, func(t *testing.T) {
			rem, _, _ := lembretes(&memReminders{}, canalFav())
			status, codigo := pedir(novaCena(agendada(idA, agora.Add(time.Hour))), rem, caso.metodo, caso.rota, caso.corpo)
			if status != caso.status || codigo != caso.codigo {
				t.Errorf("%d %q; quer %d %q", status, codigo, caso.status, caso.codigo)
			}
		})
	}
}

func TestRotasTraduzemARecusaEOErro(t *testing.T) {
	c := novaCena(agendada(idA, agora.Add(time.Hour)))
	c.sender.err = message.ErrBlocked
	if status, codigo := pedir(c, nil, "POST", "/scheduled-messages/"+idA+"/send", ""); status != http.StatusForbidden || codigo != ReasonDMClosed {
		t.Errorf("recusa = %d %q", status, codigo)
	}
	c.store.err = errors.New("banco fora")
	if status, _ := pedir(c, nil, "GET", "/scheduled-messages", ""); status != http.StatusInternalServerError {
		t.Errorf("erro do banco = %d", status)
	}
}

type contaLimpezas struct {
	vezes int
	err   error
}

func (p *contaLimpezas) Purge(context.Context, time.Time) error { p.vezes++; return p.err }

func TestSweeperUmaRodadaFazTudoELimpaDeHoraEmHora(t *testing.T) {
	c := novaCena(agendada("a", agora))
	rem, pub, push := lembretes(&memReminders{rows: []Reminder{{ID: "r", userID: "ana"}}})
	purge := &contaLimpezas{err: errors.New("banco fora")}
	s := NewSweeper(c.ScheduledService, rem, purge)
	s.Tick(context.Background(), agora)
	s.Tick(context.Background(), agora.Add(time.Minute))
	if c.sender.gravadas["a"] != 1 || len(pub.events) == 0 || len(push.sent) == 0 {
		t.Errorf("enviadas %v, eventos %v, push %v", c.sender.gravadas, pub.events, push.sent)
	}
	if purge.vezes != 1 {
		t.Errorf("limpezas = %d; quer 1 por hora", purge.vezes)
	}
	s.Tick(context.Background(), agora.Add(purgeEvery+time.Minute))
	if purge.vezes != 2 {
		t.Errorf("limpezas = %d; quer 2", purge.vezes)
	}
}

func TestSweeperRunParaComOContexto(t *testing.T) {
	c := novaCena()
	rem, _, _ := lembretes(&memReminders{})
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	NewSweeper(c.ScheduledService, rem, &contaLimpezas{}).Run(ctx, time.Hour)
}
