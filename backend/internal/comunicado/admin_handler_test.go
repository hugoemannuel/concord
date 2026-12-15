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

type fakePanel struct {
	author string
	got    Input
	text   string
	query  string
	res    Result
	err    error
	sends  int
}

func (f *fakePanel) Overview(context.Context) (Overview, error) {
	return Overview{Accounts: 142, History: []Envio{}}, f.err
}
func (f *fakePanel) Progress() *Progress { return &Progress{Recipients: 142, Sent: 7} }
func (f *fakePanel) FindAccounts(_ context.Context, q string) ([]Account, error) {
	f.query = q
	return []Account{{ID: bia, Username: "bia"}}, f.err
}
func (f *fakePanel) Test(_ context.Context, author, text string) (Result, error) {
	f.author, f.text = author, text
	f.sends++
	return f.res, f.err
}
func (f *fakePanel) SendAs(_ context.Context, author string, in Input) (Result, error) {
	f.author, f.got = author, in
	f.sends++
	return f.res, f.err
}

// onlyAna faz o papel do admin.RequireTeam: só a ana é do time (404 para o resto).
func onlyAna(c *gin.Context) {
	if c.GetString("userID") != ana {
		c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "não encontrado"})
		return
	}
	c.Next()
}

// adminDo chama a rota como userID (vazio: sem login).
func adminDo(f *fakePanel, userID, method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) {
		if userID == "" {
			c.AbortWithStatus(http.StatusUnauthorized)
			return
		}
		c.Set("userID", userID)
	}
	AdminRoutes(r.Group("/api"), NewAdminHandler(f), auth, onlyAna)
	req := httptest.NewRequest(method, "/api"+AdminPath+path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func code(t *testing.T, w *httptest.ResponseRecorder) string {
	t.Helper()
	var body struct {
		Code string `json:"code"`
	}
	json.Unmarshal(w.Body.Bytes(), &body)
	return body.Code
}

// Quem não é do time não lê nem envia nada (a trava do painel vem antes de tudo).
func TestAdminSoOTime(t *testing.T) {
	routes := []struct{ method, path, body string }{
		{http.MethodGet, "", ""},
		{http.MethodGet, "/andamento", ""},
		{http.MethodGet, "/contas?q=bi", ""},
		{http.MethodPost, "/teste", `{"text":"Oi"}`},
		{http.MethodPost, "", `{"text":"Oi","all":true}`},
	}
	for _, rt := range routes {
		f := &fakePanel{}
		if w := adminDo(f, bia, rt.method, rt.path, rt.body); w.Code != http.StatusNotFound {
			t.Errorf("%s %s por quem não é do time = %d, quer 404", rt.method, rt.path, w.Code)
		}
		if w := adminDo(f, "", rt.method, rt.path, rt.body); w.Code != http.StatusUnauthorized {
			t.Errorf("%s %s sem login = %d, quer 401", rt.method, rt.path, w.Code)
		}
		if f.sends != 0 {
			t.Errorf("%s %s enviou sem ser do time", rt.method, rt.path)
		}
	}
}

func TestAdminLeitura(t *testing.T) {
	f := &fakePanel{}
	if w := adminDo(f, ana, http.MethodGet, "", ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"accounts":142`) {
		t.Fatalf("visão = %d %s", w.Code, w.Body)
	}
	if w := adminDo(f, ana, http.MethodGet, "/andamento", ""); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"sent":7`) {
		t.Fatalf("andamento = %d %s", w.Code, w.Body)
	}
	w := adminDo(f, ana, http.MethodGet, "/contas?q=bi", "")
	if w.Code != http.StatusOK || f.query != "bi" || !strings.Contains(w.Body.String(), `"accounts":[`) {
		t.Fatalf("busca = %d %s (q=%q)", w.Code, w.Body, f.query)
	}
}

// O teste vai em nome de quem está logado, nunca de um id do corpo.
func TestAdminTesteComOAutorDaSessao(t *testing.T) {
	f := &fakePanel{res: Result{Sent: 1, Failed: []string{}}}
	w := adminDo(f, ana, http.MethodPost, "/teste", `{"text":"Oi","to":["`+bia+`"]}`)
	if w.Code != http.StatusOK || f.author != ana || f.text != "Oi" {
		t.Fatalf("teste = %d %s (autor %q, texto %q)", w.Code, w.Body, f.author, f.text)
	}
}

func TestAdminEnvio(t *testing.T) {
	f := &fakePanel{res: Result{Sent: 142, Failed: []string{}}}
	w := adminDo(f, ana, http.MethodPost, "", `{"text":"Oi","all":true,"confirm_repeat":true}`)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"sent":142`) {
		t.Fatalf("envio = %d %s", w.Code, w.Body)
	}
	if f.author != ana || !f.got.All || !f.got.ConfirmRepeat || f.got.Text != "Oi" {
		t.Fatalf("pedido = %q %+v", f.author, f.got)
	}
}

// Cada recusa do serviço vira um status e um código que a tela entende.
func TestAdminErros(t *testing.T) {
	tests := []struct {
		err    error
		status int
		code   string
	}{
		{ErrBusy, http.StatusConflict, "busy"},
		{ErrRepeated, http.StatusConflict, "repeated"},
		{ErrCountChanged, http.StatusConflict, "count_changed"},
		{ErrNotTested, http.StatusPreconditionRequired, "not_tested"},
		{ErrEmptyText, http.StatusBadRequest, "invalid"},
		{ErrTextTooLong, http.StatusBadRequest, "invalid"},
		{ErrInvalidRecipient, http.StatusBadRequest, "invalid"},
		{errors.New("banco fora"), http.StatusInternalServerError, ""},
	}
	for _, tt := range tests {
		f := &fakePanel{err: tt.err}
		w := adminDo(f, ana, http.MethodPost, "", `{"text":"Oi","all":true}`)
		if w.Code != tt.status || code(t, w) != tt.code {
			t.Errorf("%v: %d %s, quer %d %q", tt.err, w.Code, w.Body, tt.status, tt.code)
		}
	}
	f := &fakePanel{}
	if w := adminDo(f, ana, http.MethodPost, "", `{`); w.Code != http.StatusBadRequest || f.sends != 0 {
		t.Fatalf("corpo inválido = %d", w.Code)
	}
	if w := adminDo(&fakePanel{err: errors.New("x")}, ana, http.MethodGet, "", ""); w.Code != http.StatusInternalServerError {
		t.Fatalf("visão com erro = %d", w.Code)
	}
}

// Limite de frequência por pessoa nos envios.
func TestAdminLimiteDeEnvios(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", ana) }
	f := &fakePanel{res: Result{Failed: []string{}}}
	AdminRoutes(r.Group("/api"), NewAdminHandler(f), auth, onlyAna)
	last := 0
	for range sendsPerMinute + 1 {
		req := httptest.NewRequest(http.MethodPost, "/api"+AdminPath+"/teste", strings.NewReader(`{"text":"Oi"}`))
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		last = w.Code
	}
	if last != http.StatusTooManyRequests || f.sends != sendsPerMinute {
		t.Fatalf("último = %d, envios = %d", last, f.sends)
	}
}
