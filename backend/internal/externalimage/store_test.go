package externalimage

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

var png = append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 64)...)

type fakeFetcher struct {
	mu    sync.Mutex
	calls int
	pages map[string][]byte
}

func (f *fakeFetcher) Open(_ context.Context, raw string) (io.ReadCloser, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls++
	body, ok := f.pages[raw]
	if !ok {
		return nil, errors.New("fora do ar")
	}
	return io.NopCloser(bytes.NewReader(body)), nil
}

type memImage struct {
	hash         string
	size         int64
	fetched, use time.Time
	used         bool
}

// memIndex é o banco em memória.
type memIndex struct {
	mu   sync.Mutex
	rows map[string]*memImage
	err  error
}

func (m *memIndex) Reuse(_ context.Context, hash []byte, since time.Time) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for id, row := range m.rows {
		if row.hash == string(hash) && row.fetched.After(since) {
			return id, m.err
		}
	}
	return "", m.err
}

func (m *memIndex) Add(_ context.Context, id, _ string, hash []byte, size int64) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.err != nil {
		return m.err
	}
	m.rows[id] = &memImage{hash: string(hash), size: size, fetched: time.Now(), use: time.Now()}
	return nil
}

func (m *memIndex) TotalBytes(context.Context) (int64, error) {
	var total int64
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, row := range m.rows {
		total += row.size
	}
	return total, m.err
}

func (m *memIndex) OwnerBytes(ctx context.Context, _ string) (int64, error) { return m.TotalBytes(ctx) }

func (m *memIndex) DropOverQuota(context.Context, time.Time, int64) ([]string, error) {
	return nil, m.err
}

func (m *memIndex) DropUnused(_ context.Context, before time.Time, _ int) ([]string, error) {
	return m.drop(func(row *memImage) bool { return !row.used && row.use.Before(before) })
}

func (m *memIndex) DropOldest(_ context.Context, before time.Time, _ int64) ([]string, error) {
	return m.drop(func(row *memImage) bool { return row.use.Before(before) })
}

func (m *memIndex) drop(match func(*memImage) bool) ([]string, error) {
	var out []string
	for id, row := range m.rows {
		if m.err == nil && match(row) {
			delete(m.rows, id)
			out = append(out, id)
		}
	}
	return out, m.err
}

func (m *memIndex) Known(_ context.Context, ids []string) (map[string]bool, error) {
	known := map[string]bool{}
	for _, id := range ids {
		known[id] = m.rows[id] != nil
	}
	return known, m.err
}

type room bool

func (r room) HasRoom(int64) bool { return bool(r) }

type rig struct {
	*Store
	fetch *fakeFetcher
	index *memIndex
	dir   string
}

func newRig(t *testing.T) *rig {
	t.Helper()
	dir := t.TempDir()
	files, err := media.NewStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	fetch := &fakeFetcher{pages: map[string][]byte{
		"https://ex.com/a.png":  png,
		"https://ex.com/pagina": []byte("<html>oi</html>"),
		"https://ex.com/grande": append(append([]byte{}, png...), make([]byte, maxBytes)...),
	}}
	index := &memIndex{rows: map[string]*memImage{}}
	return &rig{Store: New(Deps{Index: index, Fetch: fetch, Files: files, Space: room(true), MaxTotal: 100 << 20}), fetch: fetch, index: index, dir: dir}
}

func (r *rig) files(t *testing.T) int {
	t.Helper()
	list, err := r.Store.files.List()
	if err != nil {
		t.Fatal(err)
	}
	return len(list)
}

func TestLocalizeGuardaSoImagem(t *testing.T) {
	r := newRig(t)
	got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png", "https://ex.com/pagina", "https://ex.com/grande", "https://ex.com/sumiu"})
	if len(got) != 1 || !strings.HasPrefix(got["https://ex.com/a.png"], Path) {
		t.Fatalf("cópias = %v", got)
	}
	if n := r.files(t); n != 1 {
		t.Errorf("sobraram %d arquivos", n)
	}
	if ids := IDs([]string{got["https://ex.com/a.png"], "https://ex.com/a.png", Path + "../x"}); len(ids) != 1 {
		t.Errorf("ids = %v", ids)
	}
}

// O mesmo endereço (o avatar de um webhook) não é baixado a cada mensagem, e o
// que falhou não segura as próximas.
func TestLocalizeNaoRepeteDownload(t *testing.T) {
	r := newRig(t)
	urls := []string{"https://ex.com/a.png", "https://ex.com/sumiu"}
	first := r.Localize(context.Background(), "bot", urls)
	second := r.Localize(context.Background(), "bot", urls)
	if r.fetch.calls != 2 || first[urls[0]] != second[urls[0]] {
		t.Errorf("downloads = %d, cópias %v e %v", r.fetch.calls, first, second)
	}
	// Cada dono tem a sua cópia: a cota de um não apaga a imagem do outro.
	if other := r.Localize(context.Background(), "outro", urls); other[urls[0]] == first[urls[0]] {
		t.Error("dois donos dividem a mesma cópia")
	}
}

func TestLocalizeRespeitaOsLimites(t *testing.T) {
	r := newRig(t)
	r.space = room(false)
	if got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"}); len(got) != 0 {
		t.Errorf("sem espaço no disco, guardou %v", got)
	}
	r = newRig(t)
	r.maxTotal = maxBytes - 1
	if got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"}); len(got) != 0 {
		t.Errorf("pasta cheia, guardou %v", got)
	}
	r = newRig(t)
	r.ownerQuota = maxBytes - 1
	if got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"}); len(got) != 0 {
		t.Errorf("autor na cota, guardou %v", got)
	}
	r = newRig(t)
	for range perOwner {
		r.byOwner.Hit("bot")
	}
	if got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"}); len(got) != 0 {
		t.Errorf("autor no limite, guardou %v", got)
	}
	if got := r.Localize(context.Background(), "outro", []string{"https://ex.com/a.png"}); len(got) != 1 {
		t.Error("o limite é por autor")
	}
	many := make([]string, maxPerMessage+5)
	for i := range many {
		many[i] = "https://ex.com/" + uuid.NewString()
	}
	r = newRig(t)
	r.Localize(context.Background(), "bot", many)
	if r.fetch.calls != maxPerMessage {
		t.Errorf("baixou %d", r.fetch.calls)
	}
}

func TestLocalizeComOBancoForaNaoDeixaArquivo(t *testing.T) {
	r := newRig(t)
	r.index.err = errors.New("banco fora")
	if got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"}); len(got) != 0 || r.files(t) != 0 {
		t.Errorf("guardou %v", got)
	}
	if got := r.Adopt(context.Background(), "bot", bytes.NewReader(png)); got != "" || r.files(t) != 0 {
		t.Errorf("adotou %q", got)
	}
}

func TestLocalizeSemVagaDesiste(t *testing.T) {
	r := newRig(t)
	for range maxDownloads {
		r.slots <- struct{}{}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if got := r.Localize(ctx, "bot", []string{"https://ex.com/a.png"}); len(got) != 0 || r.fetch.calls != 0 {
		t.Errorf("guardou %v", got)
	}
	// Não foi o site que falhou: a próxima mensagem tenta de novo.
	for range maxDownloads {
		<-r.slots
	}
	if got := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"}); len(got) != 1 {
		t.Error("o endereço bom ficou marcado como falho")
	}
}

func TestAdopt(t *testing.T) {
	r := newRig(t)
	if got := r.Adopt(context.Background(), "bot", bytes.NewReader(png)); !strings.HasPrefix(got, Path) {
		t.Errorf("cópia = %q", got)
	}
	if got := r.Adopt(context.Background(), "bot", strings.NewReader("texto")); got != "" {
		t.Errorf("texto virou imagem: %q", got)
	}
	r.space = room(false)
	if got := r.Adopt(context.Background(), "bot", bytes.NewReader(png)); got != "" {
		t.Errorf("sem espaço: %q", got)
	}
}

// A rota só entrega cópia guardada: endereço de fora não passa.
func TestRotaNaoEProxyAberto(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := newRig(t)
	router := gin.New()
	Routes(router.Group("/api"), r.Store)
	url := r.Localize(context.Background(), "bot", []string{"https://ex.com/a.png"})["https://ex.com/a.png"]
	cases := map[string]int{
		url:                      http.StatusOK,
		Path + uuid.NewString():  http.StatusNotFound,
		Path + "..%2f..%2fetc":   http.StatusNotFound,
		Path + "https:%2f%2fx.y": http.StatusNotFound,
		Path + "x?url=https://e": http.StatusNotFound,
	}
	for path, want := range cases {
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		if rec.Code != want {
			t.Errorf("%s: %d, quer %d", path, rec.Code, want)
		}
	}
	if r.fetch.calls != 1 {
		t.Errorf("a rota buscou na internet: %d", r.fetch.calls)
	}
}

func TestSweep(t *testing.T) {
	r := newRig(t)
	ctx := context.Background()
	r.Localize(ctx, "bot", []string{"https://ex.com/a.png"})
	orphan := filepath.Join(r.dir, uuid.NewString())
	if err := os.WriteFile(orphan, png, 0o600); err != nil {
		t.Fatal(err)
	}
	if n, err := r.Sweep(ctx); n != 0 || err != nil {
		t.Fatalf("apagou o que é novo: %d, %v", n, err)
	}
	r.now = func() time.Time { return time.Now().Add(3 * time.Hour) }
	for _, row := range r.index.rows {
		row.used = true
	}
	if n, err := r.Sweep(ctx); n != 1 || err != nil || r.files(t) != 1 {
		t.Fatalf("só o órfão sai: %d, %v", n, err)
	}
	r.maxTotal = 1
	if n, err := r.Sweep(ctx); n != 1 || err != nil || r.files(t) != 0 || r.used.Load() != 0 {
		t.Fatalf("passou do teto e ficou: %d, %v", n, err)
	}
	r.index.err = errors.New("banco fora")
	if n, err := r.Sweep(ctx); n != 0 || err == nil {
		t.Errorf("sem banco: %d, %v", n, err)
	}
}

func TestRunParaComOContexto(t *testing.T) {
	r := newRig(t)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	r.Run(ctx)
	r.index.err = errors.New("banco fora")
	r.Run(ctx)
}
