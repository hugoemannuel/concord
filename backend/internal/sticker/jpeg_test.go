package sticker

import (
	"bytes"
	"encoding/json"
	"image"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"testing"
)

// photoWithPlace: um JPEG com EXIF, como sai da câmera.
func photoWithPlace(t *testing.T) []byte {
	t.Helper()
	var out bytes.Buffer
	if err := jpeg.Encode(&out, image.NewRGBA(image.Rect(0, 0, 16, 16)), nil); err != nil {
		t.Fatal(err)
	}
	exif := "\xff\xd8\xff\xe1\x00\x0dExif\x00\x00GPS!!"
	return append([]byte(exif), out.Bytes()[2:]...)
}

func TestStickerAcceptsJPEGWithoutThePlace(t *testing.T) {
	t.Parallel()
	r, _, _, _ := buildStickerRouter(t)
	send := func(file []byte) *httptest.ResponseRecorder {
		req := makeMultipartReq(t, "/api/servers/srv-1/stickers", "praia", "image/jpeg", file)
		req.Header.Set("X-User", "ana")
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)
		return rec
	}

	rec := send(photoWithPlace(t))
	if rec.Code != http.StatusCreated {
		t.Fatalf("esperado 201, veio %d: %s", rec.Code, rec.Body)
	}
	var created Sticker
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}
	file := httptest.NewRecorder()
	r.ServeHTTP(file, httptest.NewRequest(http.MethodGet, "/api/stickers/"+created.ID+"/file?token=tok-ana", nil))
	if got := file.Header().Get("Content-Type"); file.Code != http.StatusOK || got != "image/jpeg" {
		t.Fatalf("arquivo: %d %q", file.Code, got)
	}
	if bytes.Contains(file.Body.Bytes(), []byte("GPS")) {
		t.Error("a figurinha foi com o lugar da foto")
	}
	if int64(file.Body.Len()) != created.SizeBytes {
		t.Errorf("tamanho gravado %d, arquivo com %d", created.SizeBytes, file.Body.Len())
	}

	if rec := send([]byte("\xff\xd8\xff\xe0 quebrado")); rec.Code != http.StatusUnsupportedMediaType {
		t.Errorf("JPEG quebrado: esperado 415, veio %d", rec.Code)
	}
}
