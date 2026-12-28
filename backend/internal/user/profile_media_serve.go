package user

// Entrega do avatar, do banner e do quadro parado. Extraído do profile_handler.go.

import (
	"bytes"
	"errors"
	"io"
	"net/http"
	"os"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

const (
	// O nome é um UUID novo a cada upload: pode ficar em cache para sempre.
	cacheForever = "public, max-age=31536000, immutable"
	// A original no lugar da pequena que ainda não ficou pronta: pede de novo logo.
	cacheBriefly = "public, max-age=60"
)

func (h *ProfileHandler) ServeMedia(c *gin.Context)       { h.serve(c, false) }
func (h *ProfileHandler) ServeStaticMedia(c *gin.Context) { h.serve(c, true) }

// SetSmall liga a versão pequena das fotos (?size=96). Sem ela, sai sempre a original.
func (h *ProfileHandler) SetSmall(small *SmallMedia) { h.small = small }

// serve entrega avatar/banner sem token: <img> não manda Bearer e não dá para adivinhar o
// nome. /static entrega o quadro parado do GIF, ou o próprio arquivo quando a imagem não
// anima; ?size=96, a versão pequena (sempre parada).
func (h *ProfileHandler) serve(c *gin.Context, wantStatic bool) {
	id, ok := parseMediaID(c.Param("id"))
	if !ok {
		mediaNotFound(c)
		return
	}
	cache := cacheForever
	if h.small != nil && c.Query("size") == smallSize {
		small, err := h.small.Open(c.Request.Context(), id, func() (*os.File, error) { return h.openStill(id) })
		if err == nil {
			defer small.Close()
			serveMediaFile(c, small, cacheForever)
			return
		}
		if !errors.Is(err, media.ErrNoThumbnail) {
			cache = cacheBriefly
		}
	}
	open := h.store.Open
	if wantStatic {
		open = h.openStill
	}
	file, err := open(id)
	if err != nil {
		mediaNotFound(c)
		return
	}
	defer file.Close()
	serveMediaFile(c, file, cache)
}

func mediaNotFound(c *gin.Context) {
	c.JSON(http.StatusNotFound, gin.H{"error": "media not found"})
}

// openStill abre o quadro parado; quem não anima só tem a própria imagem.
func (h *ProfileHandler) openStill(id string) (*os.File, error) {
	if file, err := h.static.Open(id); err == nil {
		return file, nil
	}
	return h.store.Open(id)
}

// serveMediaFile manda o arquivo se os bytes forem mesmo de uma imagem aceita.
func serveMediaFile(c *gin.Context, file *os.File, cache string) {
	head := make([]byte, media.SniffLen)
	n, _ := io.ReadFull(file, head)
	contentType, ok := sniffImage(head[:n], profileImageTypes)
	info, err := file.Stat()
	if _, seekErr := file.Seek(0, io.SeekStart); !ok || err != nil || seekErr != nil {
		mediaNotFound(c)
		return
	}

	header := c.Writer.Header()
	header.Set("Content-Type", contentType)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Cache-Control", cache)
	var content io.ReadSeeker = file
	if contentType == "image/gif" && info.Size() <= maxGIFRewrite {
		// GIF com repetição finita congela no fim: força repetir para sempre.
		data, err := io.ReadAll(file)
		if err != nil {
			mediaNotFound(c)
			return
		}
		content = bytes.NewReader(loopForever(data))
	}
	http.ServeContent(c.Writer, c.Request, "", info.ModTime(), content)
}

// maxGIFRewrite limita o GIF lido na memória para ajustar a repetição.
const maxGIFRewrite = 16 << 20
