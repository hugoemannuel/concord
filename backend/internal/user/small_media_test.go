package user

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"math/rand/v2"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/media"
)

// photo: PNG de ruído (não comprime), bem acima do que dispensa a versão pequena.
func photo(t *testing.T, side int) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, side, side))
	random := rand.New(rand.NewPCG(1, 2))
	for i := range side * side {
		img.SetRGBA(i%side, i/side, color.RGBA{uint8(random.Uint32()), uint8(random.Uint32()), uint8(random.Uint32()), 255})
	}
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		t.Fatal(err)
	}
	return out.Bytes()
}

func newSmallEnv(t *testing.T) (*profileEnv, *media.Store) {
	t.Helper()
	e := newProfileEnv(t)
	e.h.maxBytes = 1 << 20
	store, err := media.NewStore(filepath.Join(e.dir, SmallMediaDir))
	if err != nil {
		t.Fatal(err)
	}
	e.h.SetSmall(NewSmallMedia(store))
	return e, store
}

func (e *profileEnv) avatarURL(t *testing.T, parts map[string][]byte) string {
	t.Helper()
	if rec := e.upload(t, "/api/users/me/avatar", parts); rec.Code != http.StatusOK {
		t.Fatalf("upload: %d %s", rec.Code, rec.Body)
	}
	return *e.repo.users[meID].AvatarURL
}

func TestSmallPhotoIsMadeOnceAndCached(t *testing.T) {
	e, store := newSmallEnv(t)
	original := photo(t, 300)
	url := e.avatarURL(t, map[string][]byte{"file": original})

	for range 2 {
		rec := e.do(t, http.MethodGet, url+"?size=96", nil, "")
		if rec.Code != http.StatusOK || rec.Header().Get("Content-Type") != "image/jpeg" {
			t.Fatalf("pequena: %d %s", rec.Code, rec.Header().Get("Content-Type"))
		}
		if rec.Body.Len()*10 > len(original) || !strings.Contains(rec.Header().Get("Cache-Control"), "immutable") {
			t.Fatalf("pequena: %d de %d bytes, cache %q", rec.Body.Len(), len(original), rec.Header().Get("Cache-Control"))
		}
	}
	if e.fileCount(t, store) != 1 {
		t.Fatal("a versão pequena devia ficar guardada")
	}
	if rec := e.do(t, http.MethodGet, url, nil, ""); !bytes.Equal(rec.Body.Bytes(), original) {
		t.Fatal("sem size a foto é a original")
	}
}

func TestSmallOfAnimatedPhotoIsTheStillFrame(t *testing.T) {
	e, _ := newSmallEnv(t)
	url := e.avatarURL(t, map[string][]byte{"file": gifData(), "static": photo(t, 300)})
	for _, path := range []string{url + "?size=96", url + "/static?size=96"} {
		if rec := e.do(t, http.MethodGet, path, nil, ""); rec.Header().Get("Content-Type") != "image/jpeg" {
			t.Errorf("%s: %s, esperado o quadro parado pequeno", path, rec.Header().Get("Content-Type"))
		}
	}
	if rec := e.do(t, http.MethodGet, url, nil, ""); rec.Header().Get("Content-Type") != "image/gif" {
		t.Error("sem size o GIF continua animado")
	}
}

func TestSmallFallsBackToTheOriginal(t *testing.T) {
	e, store := newSmallEnv(t)
	light := e.avatarURL(t, map[string][]byte{"file": pngData()})
	rec := e.do(t, http.MethodGet, light+"?size=96", nil, "")
	if !bytes.Equal(rec.Body.Bytes(), pngData()) || !strings.Contains(rec.Header().Get("Cache-Control"), "immutable") {
		t.Errorf("foto leve: a original, com cache longo (veio %q)", rec.Header().Get("Cache-Control"))
	}

	original := photo(t, 300)
	url := e.avatarURL(t, map[string][]byte{"file": original})
	e.h.small.wait = time.Millisecond
	e.h.small.turn <- struct{}{} // outra foto sendo feita
	rec = e.do(t, http.MethodGet, url+"?size=96", nil, "")
	if !bytes.Equal(rec.Body.Bytes(), original) || strings.Contains(rec.Header().Get("Cache-Control"), "immutable") {
		t.Errorf("servidor ocupado: a original, sem cache longo (veio %q)", rec.Header().Get("Cache-Control"))
	}
	if e.fileCount(t, store) != 0 {
		t.Error("nenhuma versão pequena devia existir")
	}
	if rec := e.do(t, http.MethodGet, url+"?size=4000", nil, ""); !bytes.Equal(rec.Body.Bytes(), original) {
		t.Error("outro tamanho é ignorado")
	}
}

func TestSmallGoesAwayWithThePhoto(t *testing.T) {
	e, store := newSmallEnv(t)
	url := e.avatarURL(t, map[string][]byte{"file": photo(t, 300)})
	e.do(t, http.MethodGet, url+"?size=96", nil, "")
	e.do(t, http.MethodDelete, "/api/users/me/avatar", nil, "")
	if e.fileCount(t, store) != 0 {
		t.Fatal("a versão pequena sobrou depois de tirar a foto")
	}
	if rec := e.do(t, http.MethodGet, url+"?size=96", nil, ""); rec.Code != http.StatusNotFound {
		t.Fatalf("foto tirada: %d, esperado 404", rec.Code)
	}
}
