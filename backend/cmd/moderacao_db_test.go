package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/mailer"
	"gin-quickstart/backend/internal/report"
	"gin-quickstart/backend/internal/server"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

// Aviso e punição pela denúncia (ADR 0132), ponta a ponta: a "ana" tem o perfil
// denunciado pela "bia" e o "time" decide.

const senhaAna = "Senha-forte-1"

type moderacaoWorld struct {
	*adultApp
	report string
}

func newModeracaoWorld(t *testing.T) *moderacaoWorld {
	t.Helper()
	team := uuid.NewString()
	t.Setenv("TECH_TEAM_USER_IDS", team)
	w := &moderacaoWorld{adultApp: newAdultApp(t)}
	ctx := context.Background()
	w.exec(`INSERT INTO users (id, username, display_name, email, password_hash, email_verified_at) VALUES ($1::uuid, 'time' || left($1::uuid::text, 8), 'Time', $1::uuid::text || '@ex.com', 'x', NOW())`, team)
	token, err := w.app.authService.GenerateAccessToken(ctx, team)
	if err != nil {
		t.Fatal(err)
	}
	w.ids["time"], w.tokens["time"] = team, token
	hash, _ := bcrypt.GenerateFromPassword([]byte(senhaAna), bcrypt.MinCost)
	w.exec(`UPDATE users SET password_hash = $2, avatar_url = '/uploads/profiles/prova.png', bio = 'ruim', status_text = 'ruim', note_music = '{"url": "/api/note-music/11111111-1111-4111-8111-111111111111", "title": "ruim", "duration_ms": 9000}' WHERE id = $1`, w.ids["ana"], string(hash))
	w.report = w.must("bia", http.MethodPost, "/reports", map[string]any{
		"target_type": "profile", "destination": "salinha", "category": "explicit_avatar", "reported_user_id": w.ids["ana"],
	}, http.StatusCreated).field("id")
	return w
}

func (w *moderacaoWorld) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(context.Background(), sql, args...); err != nil {
		w.t.Fatal(err)
	}
}

func (w *moderacaoWorld) act(action string, body any, status int) reply {
	w.t.Helper()
	return w.must("time", http.MethodPost, "/salinha/reports/"+w.report+"/"+action, body, status)
}

func (w *moderacaoWorld) queue(status string) string {
	w.t.Helper()
	return w.must("time", http.MethodGet, "/salinha/reports?status="+status, nil, http.StatusOK).body
}

func (w *moderacaoWorld) login(status int) string {
	w.t.Helper()
	var name string
	if err := w.db.QueryRow(context.Background(), `SELECT email FROM users WHERE id = $1`, w.ids["ana"]).Scan(&name); err != nil {
		w.t.Fatal(err)
	}
	return w.must("ana", http.MethodPost, "/auth/login", map[string]any{"email": name, "login": name, "password": senhaAna}, status).body
}

func (w *moderacaoWorld) has(body string, parts ...string) {
	w.t.Helper()
	for _, p := range parts {
		if !strings.Contains(body, p) {
			w.t.Fatalf("faltou %q em %s", p, body)
		}
	}
}

func TestDBModeracaoAvisoEExplicacao(t *testing.T) {
	w := newModeracaoWorld(t)
	w.must("bia", http.MethodGet, "/salinha/reports/"+w.report+"/case", nil, http.StatusNotFound)
	w.act("notices", map[string]any{"rule": "violencia", "items": []string{"avatar"}, "days": 3, "text": "Troque o avatar."}, http.StatusNoContent)
	w.has(w.queue("waiting"), w.report, `"notice_state":"waiting"`)
	if strings.Contains(w.queue("open"), w.report) {
		t.Fatal("aguardando resposta não pode ficar em aberto")
	}
	var dm string
	if err := w.db.QueryRow(context.Background(), `SELECT 'http' || split_part(string_agg(id::text, ','), ',', 1) FROM report_notices WHERE report_id = $1`, w.report).Scan(&dm); err != nil {
		t.Fatal(err)
	}
	notice := strings.TrimPrefix(dm, "http")
	w.must("bia", http.MethodGet, "/moderation-notices/"+notice, nil, http.StatusNotFound)
	w.has(w.must("ana", http.MethodGet, "/moderation-notices/"+notice, nil, http.StatusOK).body, "Troque o avatar.", `"can_explain":true`)
	w.must("ana", http.MethodPost, "/moderation-notices/"+notice+"/explanation", map[string]any{"text": "era meme"}, http.StatusOK)
	w.must("ana", http.MethodPost, "/moderation-notices/"+notice+"/explanation", map[string]any{"text": "de novo"}, http.StatusConflict)
	w.has(w.queue("open"), w.report, `"notice_state":"replied"`)
	w.has(w.must("time", http.MethodGet, "/salinha/reports/"+w.report+"/case", nil, http.StatusOK).body, "era meme", `"kind":"explicacao"`)

	w.act("clean", map[string]any{"items": []string{"avatar", "bio", "nota"}}, http.StatusNoContent)
	var left int
	if err := w.db.QueryRow(context.Background(), `SELECT count(*) FROM users WHERE id = $1 AND avatar_url IS NULL AND bio = '' AND status_text = '' AND note_music IS NULL`, w.ids["ana"]).Scan(&left); err != nil || left != 1 {
		t.Fatalf("perfil não foi limpo: %v", err)
	}
	for _, proof := range []string{"/uploads/profiles/prova.png", "/api/note-music/11111111-1111-4111-8111-111111111111"} {
		if used, err := report.NewRepository(w.db).MediaInUse(context.Background(), proof); err != nil || !used {
			t.Fatalf("a prova da denúncia seria apagada (%s, %v)", proof, err)
		}
	}
}

// O time vê se a pessoa abriu o aviso: pelo cartão (com a hora) ou, no app sem
// o cartão, por ter lido a DM do Salinha Bot.
func TestDBModeracaoAvisoVisto(t *testing.T) {
	w := newModeracaoWorld(t)
	notice := func() (id string) {
		w.act("notices", map[string]any{"rule": "violencia", "days": 3, "text": "Troque."}, http.StatusNoContent)
		if err := w.db.QueryRow(context.Background(), `SELECT id FROM report_notices WHERE report_id = $1 ORDER BY created_at DESC LIMIT 1`, w.report).Scan(&id); err != nil {
			t.Fatal(err)
		}
		return id
	}
	// O histórico, só com o que interessa: visto e se tem a hora, por aviso.
	seen := func() string {
		var c struct {
			Events []struct {
				Seen   *bool      `json:"seen"`
				SeenAt *time.Time `json:"seen_at"`
			} `json:"events"`
		}
		body := w.must("time", http.MethodGet, "/salinha/reports/"+w.report+"/case", nil, http.StatusOK).body
		if err := json.Unmarshal([]byte(body), &c); err != nil {
			t.Fatal(err)
		}
		out := ""
		for _, e := range c.Events {
			switch {
			case e.Seen == nil:
				out += "nada "
			case e.SeenAt != nil:
				out += "hora "
			case *e.Seen:
				out += "sim "
			default:
				out += "não "
			}
		}
		return strings.TrimSpace(out)
	}
	want := func(step, history string) {
		t.Helper()
		if got := seen(); got != history {
			t.Fatalf("%s: histórico = %q, quero %q", step, got, history)
		}
	}

	notice() // a DM do bot nasce agora: criar a conversa não conta como leitura
	want("recém-enviado", "não")
	w.exec(`UPDATE conversation_members SET last_read_at = (SELECT max(created_at) FROM messages m WHERE m.conversation_id = conversation_members.conversation_id) WHERE user_id = $1`, w.ids["ana"])
	want("leu a DM", "sim")

	second := notice()
	want("segundo aviso", "sim não")
	w.must("bia", http.MethodGet, "/moderation-notices/"+second, nil, http.StatusNotFound)
	want("outra conta tentou abrir", "sim não")
	w.must("ana", http.MethodGet, "/moderation-notices/"+second, nil, http.StatusOK)
	want("abriu o cartão", "sim hora")
	w.act("clean", map[string]any{"items": []string{"bio"}}, http.StatusNoContent)
	want("outra ação não tem visto", "sim hora nada")
}

// A denúncia do perfil de um servidor limpa também o perfil de lá.
func TestDBModeracaoLimpaOPerfilDoServidor(t *testing.T) {
	w := newModeracaoWorld(t)
	w.exec(`INSERT INTO server_member_profiles (server_id, user_id, avatar_url, bio) VALUES ($1, $2, '/uploads/profiles/local.png', 'ruim aqui')`, w.server, w.ids["ana"])
	w.report = w.must("dono", http.MethodPost, "/reports", map[string]any{
		"target_type": "profile", "destination": "salinha", "category": "explicit_avatar", "reported_user_id": w.ids["ana"], "server_id": w.server,
	}, http.StatusCreated).field("id")
	w.act("clean", map[string]any{"items": []string{"avatar", "banner", "bio", "digitando"}}, http.StatusNoContent)
	var left int
	if err := w.db.QueryRow(context.Background(), `SELECT count(*) FROM server_member_profiles WHERE server_id = $1 AND user_id = $2 AND (avatar_url IS NOT NULL OR bio IS NOT NULL)`, w.server, w.ids["ana"]).Scan(&left); err != nil || left != 0 {
		t.Fatalf("perfil do servidor não foi limpo (%v)", err)
	}
}

func TestDBModeracaoSuspensaoComPrazoVolta(t *testing.T) {
	w := newModeracaoWorld(t)
	w.act("suspend", map[string]any{"days": 1, "reason": "Alusão a assassinos"}, http.StatusNoContent)
	w.has(w.login(http.StatusForbidden), `"code":"account_suspended"`, "Alusão a assassinos", `"kind":"suspensao"`)
	w.has(w.queue("resolved"), w.report, `"punishment":"suspensao"`)
	w.exec(`UPDATE account_punishments SET ends_at = now() - interval '1 minute' WHERE user_id = $1`, w.ids["ana"])
	w.app.moderacao.ReleaseExpired(context.Background())
	w.login(http.StatusOK)
}

type caixa struct {
	sync.Mutex
	sent []mailer.Message
}

func (c *caixa) Send(_ context.Context, m mailer.Message) error {
	c.Lock()
	defer c.Unlock()
	c.sent = append(c.sent, m)
	return nil
}

func TestDBModeracaoBanimento(t *testing.T) {
	w := newModeracaoWorld(t)
	ctx := context.Background()
	own := map[string]string{}
	for _, name := range []string{"Fica", "Passa", "Some"} {
		s := &server.Server{Name: name, OwnerID: w.ids["ana"]}
		if err := w.app.serverService.Create(ctx, s); err != nil {
			t.Fatal(err)
		}
		own[name] = s.ID
		w.exec(`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, s.ID, w.ids["bia"])
	}
	w.has(w.must("time", http.MethodGet, "/salinha/reports/"+w.report+"/case", nil, http.StatusOK).body, `"name":"Passa"`, `"members":2`, w.ids["bia"])
	choices := []map[string]any{
		{"server_id": own["Passa"], "action": "passar", "new_owner_id": w.ids["bia"]}, {"server_id": own["Some"], "action": "apagar"},
	}
	w.act("ban", map[string]any{"reason": "Violência", "servers": choices}, http.StatusBadRequest)
	w.act("ban", map[string]any{"reason": "Violência", "servers": choices, "confirm_delete": true}, http.StatusNoContent)

	body := w.login(http.StatusForbidden)
	if !strings.Contains(body, `"kind":"banimento"`) {
		t.Fatal(body)
	}
	w.has(body, "Violência", `"action":"apagar"`)
	w.must("ana", http.MethodGet, "/users/me", nil, http.StatusUnauthorized)
	w.must("bia", http.MethodGet, "/users/"+w.ids["ana"]+"/profile", nil, http.StatusNotFound)
	var owner string
	if err := w.db.QueryRow(ctx, `SELECT owner_id FROM servers WHERE id = $1`, own["Passa"]).Scan(&owner); err != nil || owner != w.ids["bia"] {
		t.Fatalf("dono = %s (%v)", owner, err)
	}
	var left int
	if err := w.db.QueryRow(ctx, `SELECT count(*) FROM servers WHERE id = ANY($1)`, []string{own["Fica"], own["Some"]}).Scan(&left); err != nil || left != 1 {
		t.Fatalf("sobraram %d servidores (%v)", left, err)
	}

	w.act("reactivate", nil, http.StatusNoContent)
	w.login(http.StatusOK)
	w.has(w.queue("open"), w.report)
	w.must("bia", http.MethodGet, "/users/"+w.ids["ana"]+"/profile", nil, http.StatusOK)
}

func TestDBEmailDeBanimentoSoParaEnderecoConfirmado(t *testing.T) {
	w := newModeracaoWorld(t)
	box := &caixa{}
	m := banMailer{users: w.app.userService, mailer: box}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := m.send(ctx, w.ids["ana"], "Violência", ""); err != nil {
		t.Fatal(err)
	}
	w.exec(`UPDATE users SET email_verified_at = NULL WHERE id = $1`, w.ids["ana"])
	if err := m.send(ctx, w.ids["ana"], "Violência", ""); err != nil {
		t.Fatal(err)
	}
	if len(box.sent) != 1 || !strings.Contains(box.sent[0].Text, "Violência") {
		t.Fatalf("e-mails = %+v", box.sent)
	}
}
