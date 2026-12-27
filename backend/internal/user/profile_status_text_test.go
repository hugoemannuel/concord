package user

import (
	"net/http"
	"strings"
	"testing"
)

func TestSetStatusText(t *testing.T) {
	e := newProfileEnv(t)
	seed := e.repo.users[meID]
	seed.DisplayName = "Mugis Original"
	seed.Bio = "Minha bio"
	seed.Pronouns = "ele/dele"
	seed.Links = []ProfileLink{{URL: "https://twitch.tv/mugis"}}

	rec := e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{"status_text":"  Jogando na Salinha  "}`), "application/json")
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	u := decodeUser(t, rec)
	if u.StatusText != "Jogando na Salinha" {
		t.Fatalf("status_text = %q", u.StatusText)
	}
	if u.DisplayName != "Mugis Original" || u.Bio != "Minha bio" || u.Pronouns != "ele/dele" || len(u.Links) != 1 {
		t.Fatalf("sobrescreveu outros campos: %+v", u)
	}
	if !strings.Contains(rec.Body.String(), `"email":"m@x.com"`) {
		t.Fatalf("perdeu o próprio e-mail: %s", rec.Body.String())
	}
	if len(e.events.published) != 1 || e.events.published[0].StatusText != "Jogando na Salinha" {
		t.Fatalf("eventos = %+v", e.events.published)
	}
	if strings.Contains(mustJSON(t, e.events.published[0]), "m@x.com") {
		t.Fatal("o evento público não pode levar o e-mail")
	}

	// Limite de 128 runas (acento e emoji contam como 1).
	limitOK := strings.Repeat("ç", 127) + "🎮"
	rec = e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{"status_text":"`+limitOK+`"}`), "application/json")
	if rec.Code != http.StatusOK || decodeUser(t, rec).StatusText != limitOK {
		t.Fatalf("128 runas: status = %d: %s", rec.Code, rec.Body.String())
	}

	// Texto vazio limpa a nota.
	rec = e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{"status_text":""}`), "application/json")
	if rec.Code != http.StatusOK || decodeUser(t, rec).StatusText != "" {
		t.Fatalf("limpar nota: status = %d: %s", rec.Code, rec.Body.String())
	}

	publishedBefore := len(e.events.published)
	tooLong := strings.Repeat("a", MaxStatusText+1)
	if rec := e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{"status_text":"`+tooLong+`"}`), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("129 runas: status = %d", rec.Code)
	}
	if rec := e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{}`), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("sem status_text: status = %d", rec.Code)
	}
	if rec := e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{invalid`), "application/json"); rec.Code != http.StatusBadRequest {
		t.Fatalf("json inválido: status = %d", rec.Code)
	}
	if len(e.events.published) != publishedBefore {
		t.Fatalf("não devia publicar em erro: %d -> %d", publishedBefore, len(e.events.published))
	}

	delete(e.repo.users, meID)
	if rec := e.do(t, http.MethodPut, "/api/users/me/status-text", []byte(`{"status_text":"oi"}`), "application/json"); rec.Code != http.StatusNotFound {
		t.Fatalf("usuário inexistente: status = %d", rec.Code)
	}
}
