package oauth

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestDBRegistroDinamico(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	c, err := w.svc.Register(ctx, Registration{ClientName: "Cursor", RedirectURIs: []string{"http://127.0.0.1:1/cb"}})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { w.exec(`DELETE FROM oauth_clients WHERE id = $1`, c.ID) })
	req := goodRequest()
	req.ClientID, req.RedirectURI = c.ID, "http://127.0.0.1:51000/cb"
	p, err := w.svc.Describe(ctx, req)
	if err != nil || p.Client.Name != "Cursor" || p.Client.Host != "" || p.Redirect.Kind != RedirectLoopback {
		t.Fatalf("proposta = %+v, %v", p, err)
	}
	exchange := exchangeOf(w.approve(req))
	exchange.ClientID, exchange.RedirectURI = c.ID, req.RedirectURI
	if _, err := w.svc.Token(ctx, exchange); err != nil {
		t.Fatal(err)
	}
	for name, uris := range map[string][]string{"sem volta": nil, "javascript": {"javascript:alert(1)"}, "http de fora": {"https://ok.com/cb", "http://ex.com/cb"}, "demais": make([]string, 21), "grandes": {"https://ex.com/" + strings.Repeat("a", 2000), "https://ex.com/" + strings.Repeat("b", 2000), "https://ex.com/" + strings.Repeat("c", 200)}} {
		if _, err := w.svc.Register(ctx, Registration{RedirectURIs: uris}); codeOf(err) != "invalid_redirect_uri" {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestDBFaxina(t *testing.T) {
	w := newWorld(t)
	ctx := context.Background()
	repo := NewRepository(w.db)
	w.connect()
	dead := w.connect()
	issued, err := repo.FindGrantByToken(ctx, hashSecret(dead.RefreshToken))
	if err != nil {
		t.Fatal(err)
	}
	w.exec(`UPDATE oauth_refresh_tokens SET expires_at = now() - interval '1 second' WHERE grant_id = $1`, issued.ID)
	w.exec(`UPDATE oauth_codes SET expires_at = now() - interval '2 days' WHERE user_id = $1`, w.user)
	old, fresh := Client{ID: uuid.NewString(), Name: "velho", RedirectURIs: []string{"https://a.com/b"}}, Client{ID: uuid.NewString(), Name: "novo", RedirectURIs: []string{"https://a.com/b"}}
	for _, c := range []Client{old, fresh} {
		if err := repo.InsertClient(ctx, c); err != nil {
			t.Fatal(err)
		}
	}
	t.Cleanup(func() { w.exec(`DELETE FROM oauth_clients WHERE id = $1`, fresh.ID) })
	w.exec(`UPDATE oauth_clients SET created_at = now() - interval '25 hours' WHERE id = $1`, old.ID)
	cleaned, cancel := context.WithTimeout(ctx, 300*time.Millisecond)
	defer cancel()
	w.svc.RunCleanup(cleaned, time.Hour)

	var codes int
	if err := w.db.QueryRow(ctx, `SELECT count(*) FROM oauth_codes WHERE user_id = $1`, w.user).Scan(&codes); err != nil || codes != 0 {
		t.Errorf("códigos = %d, %v", codes, err)
	}
	if list, _ := w.svc.Connections(ctx, w.user); len(list) != 1 {
		t.Errorf("ligações = %d; quer 1", len(list))
	}
	if _, err := repo.FindClient(ctx, old.ID); !errors.Is(err, ErrUnknownClient) {
		t.Errorf("registro parado ficou: %v", err)
	}
	if _, err := repo.FindClient(ctx, fresh.ID); err != nil {
		t.Errorf("registro novo saiu: %v", err)
	}
}

func TestDBLimiteDeLigacoes(t *testing.T) {
	w := newWorld(t)
	first := w.connect()
	w.exec(`UPDATE oauth_grants SET last_used_at = now() - interval '1 day' WHERE user_id = $1`, w.user)
	w.exec(`INSERT INTO oauth_grants (user_id, client_id, client_name, scopes, resource, session_version)
		SELECT $1, 'x', 'x', '{}', 'x', 0 FROM generate_series(1, $2)`, w.user, MaxGrants-1)
	w.connect()
	if w.creds.Forget(w.user); w.works(first.AccessToken) {
		t.Error("a mais antiga continua")
	}
	if list, _ := w.svc.Connections(context.Background(), w.user); len(list) != MaxGrants {
		t.Errorf("ligações = %d", len(list))
	}
}
