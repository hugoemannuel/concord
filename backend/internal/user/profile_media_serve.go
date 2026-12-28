package user

// Entrega do avatar, do banner e do quadro parado. Extraído do profile_handler.go.

import (
	"bytes"
	"io"
	"net/http"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

func (h *ProfileHandler) ServeMedia(c *gin.Context)       { h.serve(c, false) }
func (h *ProfileHandler) ServeStaticMedia(c *gin.Context) { h.serve(c, true) }

// serve entrega avatar/banner sem token: <img> não manda Bearer e o nome é um
// UUID novo a cada upload (não dá para adivinhar e pode ficar em cache para
// sempre). /static entrega o quadro parado do GIF, ou o próprio arquivo quando
// a imagem não anima.
func (h *ProfileHandler) serve(c *gin.Context, wantStatic bool) {
	notFound := func() { c.JSON(http.StatusNotFound, gin.H{"error": "media not found"}) }

	id, ok := parseMediaID(c.Param("id"))
	if !ok {
		notFound()
		return
	}

	allowed := profileImageTypes
	file, err := h.store.Open(id)
	if wantStatic {
		if staticFile, staticErr := h.static.Open(id); staticErr == nil {
			if file != nil {
				file.Close()
			}
			file, err, allowed = staticFile, nil, profileStaticTypes
		}
	}
	if err != nil {
		notFound()
		return
	}
	defer file.Close()

	head := make([]byte, media.SniffLen)
	n, _ := io.ReadFull(file, head)
	contentType, ok := sniffImage(head[:n], allowed)
	if !ok {
		notFound()
		return
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		notFound()
		return
	}
	info, err := file.Stat()
	if err != nil {
		notFound()
		return
	}

	header := c.Writer.Header()
	header.Set("Content-Type", contentType)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Cache-Control", "public, max-age=31536000, immutable")
	if contentType == "image/gif" && info.Size() <= maxGIFRewrite {
		// GIF com repetição finita congela no fim: força repetir para sempre.
		if data, err := io.ReadAll(file); err == nil {
			http.ServeContent(c.Writer, c.Request, "", info.ModTime(), bytes.NewReader(loopForever(data)))
			return
		}
		if _, err := file.Seek(0, io.SeekStart); err != nil {
			notFound()
			return
		}
	}
	http.ServeContent(c.Writer, c.Request, "", info.ModTime(), file)
}

// maxGIFRewrite limita o GIF lido na memória para ajustar a repetição.
const maxGIFRewrite = 16 << 20
