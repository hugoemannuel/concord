package oauth

import (
	"context"
	"errors"
	"fmt"
	"testing"
	"time"
)

// fakeFetch responde as fichas de mentira e conta as buscas.
type fakeFetch struct {
	bodies map[string]string
	maxAge time.Duration
	calls  int
}

func (f *fakeFetch) FetchJSON(_ context.Context, raw string, _ int64) ([]byte, time.Duration, error) {
	f.calls++
	body, ok := f.bodies[raw]
	if !ok {
		return nil, 0, errors.New("fora do ar")
	}
	return []byte(body), f.maxAge, nil
}

const claudeID = "https://claude.ai/oauth/ficha.json"

func document(id, name, uri string) string {
	return fmt.Sprintf(`{"client_id":%q,"client_name":%q,"redirect_uris":[%q],"token_endpoint_auth_method":"none"}`, id, name, uri)
}

func TestFichaDoPrograma(t *testing.T) {
	fetch := &fakeFetch{bodies: map[string]string{
		claudeID:                        document(claudeID, "Claude", "https://claude.ai/cb"),
		"https://impostor.com/f.json":   document(claudeID, "Claude", "https://impostor.com/cb"),
		"https://sem-nome.com/f.json":   document("https://sem-nome.com/f.json", " ", "https://sem-nome.com/cb"),
		"https://uri-ruim.com/f.json":   document("https://uri-ruim.com/f.json", "X", "javascript:alert(1)"),
		"https://nao-e-json.com/f.json": "oi",
	}}
	d := newDocuments(fetch)
	c, err := d.find(context.Background(), claudeID)
	if err != nil || c.Name != "Claude" || c.ID != claudeID || len(c.RedirectURIs) != 1 {
		t.Fatalf("ficha = %+v, %v", c, err)
	}
	for _, id := range []string{"https://impostor.com/f.json", "https://sem-nome.com/f.json", "https://uri-ruim.com/f.json", "https://nao-e-json.com/f.json"} {
		if _, err := d.find(context.Background(), id); !errors.Is(err, ErrUnknownClient) {
			t.Errorf("%s: %v", id, err)
		}
	}
	calls := fetch.calls
	for _, id := range []string{"https://claude.ai", "https://claude.ai/", "http://claude.ai/f", "https://u@claude.ai/f", "https://claude.ai/a/../f", "https://claude.ai/f#x", "claude"} {
		if _, err := d.find(context.Background(), id); !errors.Is(err, ErrUnknownClient) {
			t.Errorf("%s: %v", id, err)
		}
	}
	if fetch.calls != calls {
		t.Error("endereço inválido foi buscado")
	}
}

func TestFichaFicaEmCache(t *testing.T) {
	now := time.Unix(1000, 0)
	fetch := &fakeFetch{bodies: map[string]string{claudeID: document(claudeID, "Claude", "https://claude.ai/cb")}, maxAge: time.Hour}
	d := newDocuments(fetch)
	d.now = func() time.Time { return now }
	find := func(id string) error { _, err := d.find(context.Background(), id); return err }

	for range 3 {
		if err := find(claudeID); err != nil {
			t.Fatal(err)
		}
	}
	if fetch.calls != 1 {
		t.Errorf("buscas = %d; quer 1", fetch.calls)
	}
	now = now.Add(time.Hour)
	_ = find(claudeID)
	if fetch.calls != 2 {
		t.Errorf("depois do prazo: %d buscas", fetch.calls)
	}
	// Fora do ar: não insiste a cada clique, mas tenta de novo logo.
	for range 2 {
		if err := find("https://caiu.com/f"); !errors.Is(err, ErrClientUnavailable) {
			t.Errorf("fora do ar: %v", err)
		}
	}
	if fetch.calls != 3 {
		t.Errorf("falha em cache: %d buscas", fetch.calls)
	}
	now = now.Add(failureTTL)
	_ = find("https://caiu.com/f")
	if fetch.calls != 4 {
		t.Errorf("depois da falha: %d buscas", fetch.calls)
	}
	for i := range maxDocuments + 5 {
		_ = find(fmt.Sprintf("https://x%d.com/f", i))
	}
	if len(d.entries) > maxDocuments {
		t.Errorf("cache com %d fichas", len(d.entries))
	}
}
