package plugin

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

// Services são as responsabilidades que as rotas usam.
type Services struct {
	Catalog   *Catalog
	Authoring *Authoring
	Reviews   *Reviews
	Reports   *Reports
	Installs  *Installs
	Storage   *Storage
	Pages     *Pages
}

type Handler struct {
	Services
}

func NewHandler(s Services) *Handler {
	return &Handler{Services: s}
}

// bind lê o corpo JSON; inválido ou grande demais, responde 400 e devolve false.
func bind(c *gin.Context, body any) bool {
	if err := c.ShouldBindJSON(body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "corpo da requisição inválido", "code": "invalid_body"})
		return false
	}
	return true
}

// wantsHosted: o app que sabe mostrar plugin hospedado (?hosted=1).
func wantsHosted(c *gin.Context) bool { return c.Query("hosted") == "1" }

// List: GET /plugins
func (h *Handler) List(c *gin.Context) {
	list, err := h.Catalog.List(c.Request.Context(), c.GetString("userID"), wantsHosted(c))
	respond(c, http.StatusOK, list, err)
}

// Mine: GET /plugins/mine
func (h *Handler) Mine(c *gin.Context) {
	list, err := h.Catalog.Mine(c.Request.Context(), c.GetString("userID"))
	respond(c, http.StatusOK, list, err)
}

// Get: GET /plugins/:pluginId
func (h *Handler) Get(c *gin.Context) {
	p, err := h.Catalog.Get(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"))
	respond(c, http.StatusOK, p, err)
}

// Create: POST /plugins
func (h *Handler) Create(c *gin.Context) {
	var d Draft
	if !bind(c, &d) {
		return
	}
	p, err := h.Authoring.Create(c.Request.Context(), c.GetString("userID"), d)
	respond(c, http.StatusCreated, p, err)
}

// Update: PATCH /plugins/:pluginId
func (h *Handler) Update(c *gin.Context) {
	var body struct {
		LinkEnabled *bool `json:"link_enabled" binding:"required"`
	}
	if !bind(c, &body) {
		return
	}
	p, err := h.Authoring.SetLink(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"), *body.LinkEnabled)
	respond(c, http.StatusOK, p, err)
}

// Delete: DELETE /plugins/:pluginId
func (h *Handler) Delete(c *gin.Context) {
	respondEmpty(c, h.Authoring.Delete(c.Request.Context(), c.GetString("userID"), c.Param("pluginId")))
}

// Publish: POST /plugins/:pluginId/versions
func (h *Handler) Publish(c *gin.Context) {
	var d Draft
	if !bind(c, &d) {
		return
	}
	p, err := h.Authoring.Publish(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"), d)
	respond(c, http.StatusCreated, p, err)
}

// ListVersions: GET /plugins/:pluginId/versions
func (h *Handler) ListVersions(c *gin.Context) {
	list, err := h.Authoring.Versions(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"))
	respond(c, http.StatusOK, list, err)
}

// GetVersion: GET /plugins/:pluginId/versions/:version
func (h *Handler) GetVersion(c *gin.Context) {
	n, err := strconv.ParseInt(c.Param("version"), 10, 32)
	if err != nil {
		respondError(c, ErrNotFound)
		return
	}
	v, err := h.Authoring.Version(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"), int(n))
	respond(c, http.StatusOK, v, err)
}

// RequestListing: POST /plugins/:pluginId/listing
func (h *Handler) RequestListing(c *gin.Context) {
	p, err := h.Authoring.RequestListing(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"))
	respond(c, http.StatusOK, p, err)
}

// CancelListing: DELETE /plugins/:pluginId/listing
func (h *Handler) CancelListing(c *gin.Context) {
	p, err := h.Authoring.CancelListing(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"))
	respond(c, http.StatusOK, p, err)
}
