package salinhasemjogo

import (
	"errors"
	"log"
	"net/http"
	"strconv"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// AdminHandler atende /api/admin/salinhas (protegido por admin.RequireTeam).
type AdminHandler struct {
	svc *AdminService
}

func NewAdminHandler(svc *AdminService) *AdminHandler {
	return &AdminHandler{svc: svc}
}

// AdminRoutes registra as rotas de moderação no painel do time.
func AdminRoutes(api *gin.RouterGroup, h *AdminHandler, authMiddleware, requireTeam gin.HandlerFunc) {
	g := api.Group("/admin/salinhas", authMiddleware, requireTeam)
	g.GET("", h.List)
	g.GET("/:id", h.Detail)
	g.POST("/:id/cancelar", h.Cancel)
	g.DELETE("/:id", h.Delete)
}

// List: GET /api/admin/salinhas?q=&status=&kind=&pagina=1.
func (h *AdminHandler) List(c *gin.Context) {
	page, _ := strconv.Atoi(c.Query("pagina"))
	res, err := h.svc.List(c.Request.Context(), AdminFilter{
		Query:  c.Query("q"),
		Status: c.Query("status"),
		Kind:   c.Query("kind"),
		Page:   page,
	})
	adminRespond(c, http.StatusOK, res, err)
}

// Detail: GET /api/admin/salinhas/:id.
func (h *AdminHandler) Detail(c *gin.Context) {
	id, ok := parseAdminMatchID(c)
	if !ok {
		return
	}
	res, err := h.svc.Detail(c.Request.Context(), id)
	adminRespond(c, http.StatusOK, res, err)
}

// Cancel: POST /api/admin/salinhas/:id/cancelar {motivo, apagar_posts?}.
func (h *AdminHandler) Cancel(c *gin.Context) {
	id, ok := parseAdminMatchID(c)
	if !ok {
		return
	}
	var in struct {
		Motivo      string `json:"motivo"`
		ApagarPosts bool   `json:"apagar_posts"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	actorID, _ := authctx.UserID(c)
	res, err := h.svc.Cancel(c.Request.Context(), actorID, id, in.Motivo, in.ApagarPosts)
	adminRespond(c, http.StatusOK, res, err)
}

// Delete: DELETE /api/admin/salinhas/:id {motivo}.
func (h *AdminHandler) Delete(c *gin.Context) {
	id, ok := parseAdminMatchID(c)
	if !ok {
		return
	}
	var in struct {
		Motivo string `json:"motivo"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	actorID, _ := authctx.UserID(c)
	res, err := h.svc.Delete(c.Request.Context(), actorID, id, in.Motivo)
	adminRespond(c, http.StatusOK, res, err)
}

func parseAdminMatchID(c *gin.Context) (string, bool) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error()})
		return "", false
	}
	return id, true
}

func adminRespond(c *gin.Context, status int, payload any, err error) {
	if err == nil {
		c.JSON(status, payload)
		return
	}
	switch {
	case errors.Is(err, ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrGone):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.Is(err, ErrInvalidReason):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		log.Printf("[salinhas-admin] %s %s: %v", c.Request.Method, c.FullPath(), err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
	}
}
