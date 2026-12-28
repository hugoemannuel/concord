package admin

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type serversReader interface {
	Search(ctx context.Context, s search, page int) ([]ServerRow, bool, error)
	Detail(ctx context.Context, id string) (ServerDetail, error)
}

type auditReader interface {
	List(ctx context.Context, f AuditFilter) (AuditPage, error)
	Filters(ctx context.Context) (AuditFilters, error)
}

// Handler: as rotas /api/admin (o RequireTeam já barrou quem não é do time).
type Handler struct {
	dashboard     *Dashboard
	accounts      *Accounts
	actions       *Actions
	serverActions *ServerActions
	servers       serversReader
	audit         auditReader
}

func NewHandler(dashboard *Dashboard, accounts *Accounts, actions *Actions, serverActions *ServerActions, servers serversReader, audit auditReader) *Handler {
	return &Handler{dashboard: dashboard, accounts: accounts, actions: actions, serverActions: serverActions, servers: servers, audit: audit}
}

var errorStatus = []struct {
	err    error
	status int
}{
	{ErrNotFound, http.StatusNotFound},
	{ErrInvalid, http.StatusBadRequest},
	{ErrConflict, http.StatusConflict},
	{ErrBot, http.StatusForbidden},
	{ErrRemoved, http.StatusForbidden},
	{ErrSelf, http.StatusForbidden},
	{ErrTeamTarget, http.StatusForbidden},
	{ErrTeamEmailTarget, http.StatusForbidden},
	{ErrOfficialServer, http.StatusForbidden},
}

// fail traduz o erro do domínio; o resto é 500 (e vai para o log).
func fail(c *gin.Context, err error) {
	var ce *clientError
	for _, e := range errorStatus {
		if errors.Is(err, e.err) {
			msg := e.err.Error()
			if errors.As(err, &ce) {
				msg = ce.Error()
			}
			c.JSON(e.status, gin.H{"error": msg})
			return
		}
	}
	log.Printf("[admin] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

// reply responde o valor ou o erro.
func reply[T any](c *gin.Context, v T, err error) {
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, v)
}

// idParam: o :id da rota, normalizado; fora do formato de uuid, 404 (não existe).
func idParam(c *gin.Context) (string, bool) {
	id := normalID(c.Param("id"))
	if !uuidRE.MatchString(id) {
		fail(c, ErrNotFound)
		return "", false
	}
	return id, true
}

func actorID(c *gin.Context) string { return normalID(c.GetString(authctx.UserIDKey)) }

// Access: GET /admin/acesso. Chegar aqui já é ser do time.
func (h *Handler) Access(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"ok": true})
}

// Overview: GET /admin/visao-geral.
func (h *Handler) Overview(c *gin.Context) {
	o, err := h.dashboard.Get(c.Request.Context())
	reply(c, o, err)
}
