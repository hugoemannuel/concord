package message

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"runtime"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/media"
)

// zeros é um arquivo de n bytes gerado na hora, sem ocupar memória.
type zeros struct{}

func (zeros) Read(p []byte) (int, error) { clear(p); return len(p), nil }

// uploadStream manda head seguido de zeros até size, sem montar o corpo na memória.
func (e *attachmentEnv) uploadStream(t *testing.T, path, filename, head string, size int64) *httptest.ResponseRecorder {
	t.Helper()
	const boundary = "limite"
	start := "--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\nContent-Type: application/octet-stream\r\n\r\n" + head
	end := "\r\n--" + boundary + "--\r\n"
	rest := size - int64(len(head))
	req := httptest.NewRequest(http.MethodPost, path, io.MultiReader(strings.NewReader(start), io.LimitReader(zeros{}, rest), strings.NewReader(end)))
	req.ContentLength = int64(len(start)) + rest + int64(len(end))
	req.Header.Set("Content-Type", "multipart/form-data; boundary="+boundary)
	rec := httptest.NewRecorder()
	e.router.ServeHTTP(rec, req)
	return rec
}

const mp4Head = "\x00\x00\x00\x18ftypisom\x00\x00\x00\x00isommp42"

// O anexo de 100 MB passa direto para o disco: o servidor tem 3,9 GB para tudo.
func TestUploadDe100MBNaoPassaPelaMemoria(t *testing.T) {
	env := newAttachmentEnv(t, fakeAccess{}, fakeSpace{ok: true})
	var before, after runtime.MemStats
	runtime.ReadMemStats(&before)
	rec := env.uploadStream(t, "/api/channels/c1/attachments", "clipe.mp4", mp4Head, media.MaxFileBytes)
	runtime.ReadMemStats(&after)
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d, body = %s", rec.Code, rec.Body)
	}
	used := int64(after.TotalAlloc - before.TotalAlloc)
	t.Logf("memória alocada em 100 MB: %d KB", used>>10)
	if used > media.MaxFileBytes/10 {
		t.Errorf("alocou %d bytes: o arquivo está indo para a memória", used)
	}
	var got Attachment
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.SizeBytes != media.MaxFileBytes || got.Kind != "video" {
		t.Fatalf("anexo = %+v", got)
	}
}

func TestUploadAcimaDe100MBRecusado(t *testing.T) {
	env := newAttachmentEnv(t, fakeAccess{}, fakeSpace{ok: true})
	rec := env.uploadStream(t, "/api/channels/c1/attachments", "clipe.mp4", mp4Head, media.MaxFileBytes+1)
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("status = %d", rec.Code)
	}
	env.assertDiskEmpty(t)
}

// Imagem grande vira arquivo para baixar: a conversa não a abre sozinha.
func TestImagemGrandeViraArquivo(t *testing.T) {
	head := pngBytes(16)
	if kind, _ := classify(head, "", media.LargeFileBytes); kind != "image" {
		t.Errorf("no limite: %s", kind)
	}
	if kind, contentType := classify(head, "", media.LargeFileBytes+1); kind != "file" || contentType != "image/png" {
		t.Errorf("acima: %s %s", kind, contentType)
	}
}

func TestDiscoApertadoRecusaSoOGrande(t *testing.T) {
	env := newAttachmentEnv(t, fakeAccess{}, fakeSpace{ok: true, lowForLarge: true})
	const path = "/api/channels/c1/attachments"
	rec := env.uploadStream(t, path, "clipe.mp4", mp4Head, 40<<20)
	if rec.Code != http.StatusInsufficientStorage || !strings.Contains(rec.Body.String(), "large_uploads_paused") {
		t.Fatalf("grande: status = %d, body = %s", rec.Code, rec.Body)
	}
	env.assertDiskEmpty(t)
	if rec := env.uploadStream(t, path, "clipe.mp4", mp4Head, 1<<20); rec.Code != http.StatusCreated {
		t.Fatalf("pequeno: status = %d, body = %s", rec.Code, rec.Body)
	}
}

func TestLimiteDeAnexosGrandesPorPessoa(t *testing.T) {
	env := newAttachmentEnv(t, fakeAccess{}, fakeSpace{ok: true})
	const path = "/api/conversations/d1/attachments"
	for range largePerDay - 1 {
		env.h.large.sent.Hit("u1")
	}
	// O que não deu certo (passou do limite) não gasta a vez.
	if rec := env.uploadStream(t, path, "x.mp4", mp4Head, media.MaxFileBytes+1); rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("grande demais: status = %d", rec.Code)
	}
	if rec := env.uploadStream(t, path, "x.mp4", mp4Head, 30<<20); rec.Code != http.StatusCreated {
		t.Fatalf("o último do dia: status = %d, body = %s", rec.Code, rec.Body)
	}
	rec := env.uploadStream(t, path, "x.mp4", mp4Head, 30<<20)
	if rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") == "" || !strings.Contains(rec.Body.String(), "large_upload_limit") {
		t.Fatalf("acima do limite: status = %d, body = %s", rec.Code, rec.Body)
	}
	if rec := env.uploadStream(t, path, "x.mp4", mp4Head, 1<<20); rec.Code != http.StatusCreated {
		t.Fatalf("pequeno segue: status = %d", rec.Code)
	}
}

// Sem Content-Length não dá para saber: conta como grande.
func TestSemTamanhoContaComoGrande(t *testing.T) {
	if !isLargeUpload(-1) || isLargeUpload(media.LargeFileBytes) || !isLargeUpload(media.LargeFileBytes+multipartOverhead+1) {
		t.Fatal("isLargeUpload errado")
	}
}
