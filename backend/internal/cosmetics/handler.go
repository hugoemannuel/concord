package cosmetics

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/gin-gonic/gin"
)

// DecorationHandler entrega os WebPs das molduras do catálogo fechado.
type DecorationHandler struct {
	dir string
}

// NewDecorationHandler cria o handler apontando para a pasta com os arquivos .webp.
func NewDecorationHandler(dir string) *DecorationHandler {
	return &DecorationHandler{dir: dir}
}

// Serve entrega a versão principal (<id>.webp: animada ou estática).
func (h *DecorationHandler) Serve(c *gin.Context) {
	h.serve(c, false)
}

// ServeStatic entrega o quadro estático (<id>-still.webp nas animadas; <id>.webp nas estáticas).
func (h *DecorationHandler) ServeStatic(c *gin.Context) {
	h.serve(c, true)
}

func (h *DecorationHandler) serve(c *gin.Context, staticOnly bool) {
	preset, ok := resolveAsset(c.Param("asset"))
	if !ok {
		c.Status(http.StatusNotFound)
		return
	}
	filename := preset.ID + ".webp"
	if staticOnly && preset.Animated {
		filename = preset.ID + "-still.webp"
	}
	path := filepath.Join(h.dir, filename)
	if _, err := os.Stat(path); err != nil {
		c.Status(http.StatusNotFound)
		return
	}
	c.Header("Content-Type", "image/webp")
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.Header("ETag", fmt.Sprintf(`"dec-%s-%s-%v"`, preset.ID, DecorationVersion, staticOnly && preset.Animated))
	c.File(path)
}

func resolveAsset(raw string) (Preset, bool) {
	id := strings.TrimPrefix(raw, "a_")
	p, ok := LookupDecoration(id)
	if !ok {
		return Preset{}, false
	}
	// Exige o prefixo "a_" exatamente para presets animados e proíbe nos estáticos.
	if p.Animated != strings.HasPrefix(raw, "a_") {
		return Preset{}, false
	}
	return p, true
}
