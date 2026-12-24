// Package externalimage guarda no servidor as imagens de fora que aparecem nas
// mensagens de bots e webhooks. Se o app as carregasse direto, o site de fora
// receberia o IP de cada um que abre o canal (pixel de rastreio). O servidor
// baixa uma vez, pelo cliente blindado contra SSRF, e serve a cópia de
// Path<uuid>. A rota só entrega o que já foi guardado: não é um proxy aberto.
package externalimage

import (
	"context"
	"crypto/sha256"
	"io"
	"log"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Path é o começo do endereço de uma cópia (o app soma a origem da API).
const Path = "/api/external-images/"

const (
	maxBytes int64 = 5 << 20
	// fetchTimeout: quanto a mensagem espera pelas imagens dela, todas juntas.
	fetchTimeout = 5 * time.Second
	// maxPerMessage: imagens diferentes numa mensagem; as outras não entram.
	maxPerMessage = 20
	// maxDownloads: quantas baixam ao mesmo tempo, somando todas as mensagens.
	maxDownloads = 6
	// reuseFor: por quanto tempo o mesmo endereço não é baixado de novo.
	reuseFor = 24 * time.Hour
	// Downloads por autor (bot ou webhook); a cópia que já existe não conta.
	perOwner       = 60
	perOwnerWindow = time.Minute
	// failedFor: endereço que falhou não segura as próximas mensagens.
	failedFor = 5 * time.Minute
)

// Fetcher busca a imagem de fora (linkpreview.SafeClient).
type Fetcher interface {
	Open(ctx context.Context, raw string) (io.ReadCloser, error)
}

// Files é a pasta das cópias (media.Store).
type Files interface {
	media.ImageOpener
	Save(id string, r io.Reader, limit int64) (int64, []byte, error)
	Remove(name string) error
	List() ([]media.FileInfo, error)
}

// Space diz se ainda cabe no disco (media.Space).
type Space interface{ HasRoom(incoming int64) bool }

type index interface {
	// Reuse acha uma cópia do mesmo endereço baixada depois de since ("" = não há)
	// e marca que ela acabou de ser usada.
	Reuse(ctx context.Context, sourceHash []byte, since time.Time) (string, error)
	Add(ctx context.Context, id string, sourceHash []byte, size int64) error
	TotalBytes(ctx context.Context) (int64, error)
	// DropUnused e DropOldest tiram linhas e devolvem os ids, para apagar os arquivos.
	DropUnused(ctx context.Context, before time.Time, limit int) ([]string, error)
	DropOldest(ctx context.Context, before time.Time, excess int64) ([]string, error)
	Known(ctx context.Context, ids []string) (map[string]bool, error)
}

type Deps struct {
	Index index
	Fetch Fetcher
	Files Files
	Space Space
	// MaxTotal: quanto a pasta pode ocupar; passou, não guarda mais até a faxina.
	MaxTotal int64
}

type Store struct {
	index    index
	fetch    Fetcher
	files    Files
	space    Space
	maxTotal int64
	byOwner  *ratelimit.Limiter
	failed   *ratelimit.Limiter
	slots    chan struct{}
	now      func() time.Time
	// used: o tamanho da pasta, acertado a cada faxina.
	used atomic.Int64
}

func New(d Deps) *Store {
	return &Store{
		index: d.Index, fetch: d.Fetch, files: d.Files, space: d.Space, maxTotal: d.MaxTotal,
		byOwner: ratelimit.New(perOwner, perOwnerWindow, 5000),
		failed:  ratelimit.New(1, failedFor, 5000),
		slots:   make(chan struct{}, maxDownloads),
		now:     time.Now,
	}
}

// Localize guarda as imagens e devolve endereço -> cópia. A que não deu (site
// fora do ar, não é imagem, grande demais, sem espaço, limite do autor) não vem:
// a mensagem sai sem ela. owner é o autor da mensagem.
func (s *Store) Localize(ctx context.Context, owner string, urls []string) map[string]string {
	out := map[string]string{}
	ctx, cancel := context.WithTimeout(ctx, fetchTimeout)
	defer cancel()
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, raw := range urls[:min(len(urls), maxPerMessage)] {
		wg.Go(func() {
			if id := s.copyOf(ctx, owner, raw); id != "" {
				mu.Lock()
				out[raw] = Path + id
				mu.Unlock()
			}
		})
	}
	wg.Wait()
	return out
}

// copyOf: a cópia que já existe ou uma nova ("" se não deu).
func (s *Store) copyOf(ctx context.Context, owner, raw string) string {
	hash := sha256.Sum256([]byte(raw))
	id, err := s.index.Reuse(ctx, hash[:], s.now().Add(-reuseFor))
	if err != nil {
		log.Printf("[imagem de fora] procurar cópia: %v", err)
		return ""
	}
	if id != "" {
		return id
	}
	key := string(hash[:])
	if _, failed := s.failed.Blocked(key); failed {
		return ""
	}
	if _, ok := s.byOwner.Allow(owner); !ok {
		return ""
	}
	if id = s.download(ctx, raw, hash[:]); id == "" {
		s.failed.Hit(key)
	}
	return id
}

func (s *Store) download(ctx context.Context, raw string, hash []byte) string {
	select {
	case s.slots <- struct{}{}:
		defer func() { <-s.slots }()
	case <-ctx.Done():
		return ""
	}
	if !s.hasRoom() {
		return ""
	}
	body, err := s.fetch.Open(ctx, raw)
	if err != nil {
		return ""
	}
	defer body.Close()
	return s.save(ctx, body, hash)
}

// Adopt guarda uma imagem que veio no próprio envio ("attachment://foto.png") e
// devolve o endereço da cópia ("" se não é imagem ou não cabe).
func (s *Store) Adopt(ctx context.Context, r io.Reader) string {
	if !s.hasRoom() {
		return ""
	}
	hash := sha256.Sum256([]byte("envio:" + uuid.NewString()))
	if id := s.save(ctx, r, hash[:]); id != "" {
		return Path + id
	}
	return ""
}

func (s *Store) hasRoom() bool {
	return s.used.Load()+maxBytes <= s.maxTotal && s.space.HasRoom(maxBytes)
}

func (s *Store) save(ctx context.Context, r io.Reader, hash []byte) string {
	id := uuid.NewString()
	size, head, err := s.files.Save(id, r, maxBytes)
	if err != nil {
		return ""
	}
	if kind, _, ok := media.Sniff(head, ""); !ok || kind != media.KindImage {
		s.remove(id)
		return ""
	}
	if err := s.index.Add(ctx, id, hash, size); err != nil {
		log.Printf("[imagem de fora] registrar cópia: %v", err)
		s.remove(id)
		return ""
	}
	s.used.Add(size)
	return id
}

func (s *Store) remove(name string) {
	if err := s.files.Remove(name); err != nil {
		log.Printf("[imagem de fora] apagar %s: %v", name, err)
	}
}

// IDs: os ids das cópias destes endereços (o que não é cópia é ignorado).
func IDs(urls []string) []string {
	var out []string
	for _, raw := range urls {
		if id, ok := strings.CutPrefix(raw, Path); ok && uuid.Validate(id) == nil {
			out = append(out, id)
		}
	}
	return out
}

// Routes: GET /external-images/:id, sem login (um <img> não manda Authorization).
// Só entrega o que já foi guardado, e o id é um UUID aleatório.
func Routes(api *gin.RouterGroup, s *Store) {
	api.GET("/external-images/:id", func(c *gin.Context) {
		if !media.ServeImmutableImage(c.Writer, c.Request, s.files, c.Param("id")) {
			c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
		}
	})
}
