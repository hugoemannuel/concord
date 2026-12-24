package plugin

import (
	"crypto/rand"
	"encoding/base64"
	"sync"
	"time"
)

const (
	// previewTTL conta da última vez que a página abriu.
	previewTTL = 15 * time.Minute
	// maxPreviews segura a memória: 40 × 512 KB, no pior caso, são 20 MB.
	maxPreviews = 40
)

// Page é uma página pronta para servir.
type Page struct {
	HTML        string
	Permissions []string
}

type preview struct {
	page    Page
	owner   string
	expires time.Time
}

// Previews guarda em memória a página que alguém está editando ou revisando, sem
// publicar nada. Uma por dono: a nova toma o lugar da anterior.
type Previews struct {
	mu    sync.Mutex
	pages map[string]preview
	now   func() time.Time
}

func NewPreviews() *Previews {
	return &Previews{pages: map[string]preview{}, now: time.Now}
}

// Put guarda a página e devolve o código para abri-la.
func (p *Previews) Put(owner string, page Page) (string, error) {
	perms, err := NormalizePermissions(page.Permissions)
	if err != nil {
		return "", err
	}
	if err := ValidateHTML(page.HTML); err != nil {
		return "", err
	}
	page.Permissions = perms
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(raw)

	p.mu.Lock()
	defer p.mu.Unlock()
	p.makeRoom(owner)
	p.pages[token] = preview{page: page, owner: owner, expires: p.now().Add(previewTTL)}
	return token, nil
}

// makeRoom tira a prévia anterior do dono e as vencidas; cheio, a que vence antes.
func (p *Previews) makeRoom(owner string) {
	oldest, now := "", p.now()
	for token, v := range p.pages {
		if v.owner == owner || !now.Before(v.expires) {
			delete(p.pages, token)
			continue
		}
		if oldest == "" || v.expires.Before(p.pages[oldest].expires) {
			oldest = token
		}
	}
	if len(p.pages) >= maxPreviews {
		delete(p.pages, oldest)
	}
}

// Get abre uma prévia que ainda vale.
func (p *Previews) Get(token string) (Page, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	v, ok := p.pages[token]
	if !ok || !p.now().Before(v.expires) {
		return Page{}, ErrNotFound
	}
	v.expires = p.now().Add(previewTTL)
	p.pages[token] = v
	return v.page, nil
}
