package conduta

import (
	"io"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/media"
)

// serveProof manda a imagem de prova conferindo pelos bytes que é imagem.
// Diferente das imagens públicas, não fica em cache compartilhado.
func serveProof(w http.ResponseWriter, r *http.Request, files media.ImageOpener, id string) bool {
	f, err := files.Open(id)
	if err != nil {
		return false
	}
	defer f.Close()
	head := make([]byte, media.SniffLen)
	n, _ := io.ReadFull(f, head)
	kind, contentType, ok := media.Sniff(head[:n], "")
	if _, err := f.Seek(0, io.SeekStart); err != nil || !ok || kind != media.KindImage {
		return false
	}
	header := w.Header()
	header.Set("Content-Type", contentType)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Content-Security-Policy", "default-src 'none'; sandbox")
	header.Set("Cache-Control", "private, no-store")
	http.ServeContent(w, r, "", time.Time{}, f)
	return true
}
