package comunicado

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

const testToken = "0123456789abcdef0123456789abcdef"

type fakeSender struct {
	got   []Input
	res   Result
	err   error
	calls int
}

func (f *fakeSender) Send(_ context.Context, in Input) (Result, error) {
	f.calls++
	f.got = append(f.got, in)
	return f.res, f.err
}

type call struct {
	remote  string
	headers map[string]string
	body    string
}

func localCall(body string) call {
	return call{remote: "127.0.0.1:51000", headers: map[string]string{"Authorization": "Bearer " + testToken}, body: body}
}

func do(s *fakeSender, c call) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r, NewHandler(s, testToken))
	req := httptest.NewRequest(http.MethodPost, Path, strings.NewReader(c.body))
	req.Header.Set("Content-Type", "application/json")
	for k, v := range c.headers {
		req.Header.Set(k, v)
	}
	req.RemoteAddr = c.remote
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestHandlerEnviaEDevolveOResultado(t *testing.T) {
	s := &fakeSender{res: Result{Sent: 2, Failed: []string{bia}}}
	w := do(s, localCall(`{"text":"Oi","to":["`+ana+`"]}`))
	if w.Code != http.StatusOK {
		t.Fatalf("status = %d, corpo %s", w.Code, w.Body)
	}
	var got Result
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Sent != 2 || len(got.Failed) != 1 || got.Failed[0] != bia {
		t.Fatalf("resultado = %+v", got)
	}
	if len(s.got) != 1 || s.got[0].Text != "Oi" || s.got[0].All || len(s.got[0].To) != 1 {
		t.Fatalf("pedido = %+v", s.got)
	}
}

// Só da própria máquina e só com o token: nada chega ao serviço.
func TestHandlerRecusaQuemNaoPode(t *testing.T) {
	body := `{"text":"Oi","all":true}`
	bearer := map[string]string{"Authorization": "Bearer " + testToken}
	tests := []struct {
		name string
		call call
		want int
	}{
		{"de fora", call{"203.0.113.7:443", bearer, body}, http.StatusForbidden},
		{"pelo Caddy (X-Forwarded-For)", call{"127.0.0.1:51000", map[string]string{
			"Authorization": "Bearer " + testToken, "X-Forwarded-For": "203.0.113.7"}, body}, http.StatusForbidden},
		{"sem token", call{"127.0.0.1:51000", nil, body}, http.StatusUnauthorized},
		{"token errado", call{"127.0.0.1:51000", map[string]string{"Authorization": "Bearer " + strings.Repeat("x", 32)}, body}, http.StatusUnauthorized},
		{"token sem Bearer", call{"127.0.0.1:51000", map[string]string{"Authorization": testToken}, body}, http.StatusUnauthorized},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &fakeSender{}
			if w := do(s, tt.call); w.Code != tt.want {
				t.Fatalf("status = %d, quer %d", w.Code, tt.want)
			}
			if s.calls != 0 {
				t.Fatal("o serviço foi chamado")
			}
		})
	}
}

func TestHandlerTraduzOsErros(t *testing.T) {
	tests := []struct {
		name string
		body string
		err  error
		want int
	}{
		{"corpo que não é JSON", `text=Oi`, nil, http.StatusBadRequest},
		{"texto vazio", `{"all":true}`, ErrEmptyText, http.StatusBadRequest},
		{"texto longo", `{"all":true}`, ErrTextTooLong, http.StatusBadRequest},
		{"destinatários", `{"text":"Oi"}`, ErrAudience, http.StatusBadRequest},
		{"id inválido", `{"text":"Oi","to":["x"]}`, ErrInvalidRecipient, http.StatusBadRequest},
		{"texto inválido", `{"text":"Oi","all":true}`, ErrInvalidText, http.StatusBadRequest},
		{"outro envio em andamento", `{"text":"Oi","all":true}`, ErrBusy, http.StatusConflict},
		{"banco fora", `{"text":"Oi","all":true}`, errors.New("banco fora"), http.StatusInternalServerError},
		{"corpo grande demais", `{"text":"` + strings.Repeat("a", bodyLimit) + `","all":true}`, nil, http.StatusBadRequest},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			w := do(&fakeSender{err: tt.err}, localCall(tt.body))
			if w.Code != tt.want {
				t.Fatalf("status = %d, quer %d (corpo %s)", w.Code, tt.want, w.Body)
			}
		})
	}
}

// O erro de dentro (banco, etc.) não sai na resposta.
func TestHandlerNaoVazaErroInterno(t *testing.T) {
	w := do(&fakeSender{err: errors.New("senha do banco: 123")}, localCall(`{"text":"Oi","all":true}`))
	if strings.Contains(w.Body.String(), "senha") {
		t.Fatalf("corpo = %s", w.Body)
	}
}
