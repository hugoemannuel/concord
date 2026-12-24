package plugin

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// Services são as responsabilidades que as rotas usam.
type Services struct {
	Catalog  *Catalog
	Reviews  *Reviews
	Installs *Installs
}

type Handler struct {
	Services
}

func NewHandler(s Services) *Handler {
	return &Handler{Services: s}
}

// List: GET /plugins
func (h *Handler) List(c *gin.Context) {
	list, err := h.Catalog.List(c.Request.Context(), c.GetString("userID"))
	respond(c, http.StatusOK, list, err)
}

// Create: POST /plugins
func (h *Handler) Create(c *gin.Context) {
	var d Draft
	if err := c.ShouldBindJSON(&d); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "corpo da requisição inválido", "code": "invalid_body"})
		return
	}
	p, err := h.Catalog.Create(c.Request.Context(), c.GetString("userID"), d)
	respond(c, http.StatusCreated, p, err)
}
