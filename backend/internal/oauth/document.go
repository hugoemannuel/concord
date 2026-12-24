package oauth

import (
	"context"
	"encoding/json"
	"log"
	"net/url"
	"slices"
	"strings"
	"sync"
	"time"
)

// Client ID Metadata Document: o client_id é uma URL https e a ficha do
// programa está nela. Quem controla o endereço controla a ficha, então o
// domínio é a única parte conferida do que a pessoa vê.

const (
	maxDocument     = 32 << 10
	maxRedirectURIs = 20
	minDocumentTTL  = 5 * time.Minute
	maxDocumentTTL  = 24 * time.Hour
	// failureTTL: ficha que falhou não é pedida de novo a cada clique.
	failureTTL   = 30 * time.Second
	maxDocuments = 500
)

// jsonFetcher é o cliente blindado contra a rede interna (linkpreview.SafeClient).
type jsonFetcher interface {
	FetchJSON(ctx context.Context, raw string, limit int64) (body []byte, maxAge time.Duration, err error)
}

type cachedDocument struct {
	client Client
	err    error
	until  time.Time
}

// documents busca e guarda as fichas.
type documents struct {
	fetch   jsonFetcher
	now     func() time.Time
	mu      sync.Mutex
	entries map[string]cachedDocument
}

func newDocuments(fetch jsonFetcher) *documents {
	return &documents{fetch: fetch, now: time.Now, entries: map[string]cachedDocument{}}
}

func (d *documents) find(ctx context.Context, id string) (Client, error) {
	if !validDocumentURL(id) {
		return Client{}, ErrUnknownClient
	}
	if e, ok := d.cached(id); ok {
		return e.client, e.err
	}
	body, maxAge, err := d.fetch.FetchJSON(ctx, id, maxDocument)
	if err != nil {
		log.Printf("[oauth] ficha de %s: %v", clientHost(id), err)
		if ctx.Err() == nil {
			d.put(id, cachedDocument{err: ErrClientUnavailable, until: d.now().Add(failureTTL)})
		}
		return Client{}, ErrClientUnavailable
	}
	client, err := parseDocument(id, body)
	ttl := min(max(maxAge, minDocumentTTL), maxDocumentTTL)
	if err != nil {
		ttl = failureTTL
	}
	d.put(id, cachedDocument{client: client, err: err, until: d.now().Add(ttl)})
	return client, err
}

func (d *documents) cached(id string) (cachedDocument, bool) {
	d.mu.Lock()
	defer d.mu.Unlock()
	e, ok := d.entries[id]
	return e, ok && d.now().Before(e.until)
}

func (d *documents) put(id string, e cachedDocument) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if len(d.entries) >= maxDocuments {
		clear(d.entries)
	}
	d.entries[id] = e
}

// isDocumentID: o client_id é uma URL (e não um registro nosso).
func isDocumentID(id string) bool { return strings.HasPrefix(id, "https://") }

// validDocumentURL: https com caminho, sem usuário, fragmento nem "..".
func validDocumentURL(id string) bool {
	u, err := url.Parse(id)
	if err != nil || len(id) > maxURILength || u.Scheme != "https" || u.Host == "" || u.User != nil {
		return false
	}
	if strings.ContainsAny(id, "#\\") || strings.ContainsFunc(id, notVisible) || u.Path == "" || u.Path == "/" {
		return false
	}
	return !slices.ContainsFunc(strings.Split(u.Path, "/"), func(part string) bool { return part == "." || part == ".." })
}

// parseDocument confere a ficha. O client_id dela tem de ser a própria URL,
// letra por letra: senão qualquer site hospedaria a ficha de outro.
func parseDocument(id string, body []byte) (Client, error) {
	var doc struct {
		ClientID     string   `json:"client_id"`
		ClientName   string   `json:"client_name"`
		RedirectURIs []string `json:"redirect_uris"`
	}
	if err := json.Unmarshal(body, &doc); err != nil || doc.ClientID != id || strings.TrimSpace(doc.ClientName) == "" {
		return Client{}, ErrUnknownClient
	}
	uris := slices.DeleteFunc(doc.RedirectURIs, func(uri string) bool { return checkRedirectURI(uri) != nil })
	if len(uris) == 0 || len(uris) > maxRedirectURIs {
		return Client{}, ErrUnknownClient
	}
	return Client{ID: id, Name: cleanClientName(doc.ClientName), RedirectURIs: uris}, nil
}

// clientHost: o domínio conferido do programa; vazio no registro dinâmico, em
// que nome e tudo mais é o que ele disse.
func clientHost(id string) string {
	if !isDocumentID(id) {
		return ""
	}
	u, err := url.Parse(id)
	if err != nil {
		return ""
	}
	return u.Host
}
