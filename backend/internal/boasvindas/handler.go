package boasvindas

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// maxConfigBody: a configuração inteira cheia de texto cabe com folga.
const maxConfigBody = 64 << 10

// Guide é o que as rotas usam do Service.
type Guide interface {
	AdminConfig(ctx context.Context, serverID string) (AdminView, error)
	Save(ctx context.Context, serverID, actorID string, in Input) (AdminView, error)
	View(ctx context.Context, serverID, userID string) (View, error)
	Accept(ctx context.Context, serverID, userID string, version int) (View, error)
	Answer(ctx context.Context, serverID, userID string, raw Answers, done bool) (View, error)
}

// PermissionChecker confere as permissões do servidor (permission.Service).
type PermissionChecker interface {
	Require(ctx context.Context, serverID, userID string, want int64) error
}

type Handler struct {
	guide Guide
	perms PermissionChecker
}

func NewHandler(guide Guide, perms PermissionChecker) *Handler {
	return &Handler{guide: guide, perms: perms}
}

// GetConfig: GET /servers/:id/boas-vindas/config (Gerenciar servidor).
func (h *Handler) GetConfig(c *gin.Context) {
	serverID, _, ok := h.manager(c)
	if !ok {
		return
	}
	view, err := h.guide.AdminConfig(c.Request.Context(), serverID)
	respond(c, view, err)
}

// PutConfig: PUT /servers/:id/boas-vindas/config (Gerenciar servidor).
func (h *Handler) PutConfig(c *gin.Context) {
	serverID, userID, ok := h.manager(c)
	if !ok {
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxConfigBody)
	var in Input
	if !bind(c, &in) {
		return
	}
	view, err := h.guide.Save(c.Request.Context(), serverID, userID, in)
	respond(c, view, err)
}

// GetView: GET /servers/:id/boas-vindas, o que eu vejo e onde parei.
func (h *Handler) GetView(c *gin.Context) {
	serverID, userID, ok := member(c)
	if !ok {
		return
	}
	view, err := h.guide.View(c.Request.Context(), serverID, userID)
	respond(c, view, err)
}

// AcceptRules: POST /servers/:id/boas-vindas/regras {version}.
func (h *Handler) AcceptRules(c *gin.Context) {
	serverID, userID, ok := member(c)
	if !ok {
		return
	}
	var in struct {
		Version int `json:"version"`
	}
	if !bind(c, &in) {
		return
	}
	view, err := h.guide.Accept(c.Request.Context(), serverID, userID, in.Version)
	respond(c, view, err)
}

// PutAnswers: PUT /servers/:id/boas-vindas/respostas {answers, done}.
func (h *Handler) PutAnswers(c *gin.Context) {
	serverID, userID, ok := member(c)
	if !ok {
		return
	}
	var in struct {
		Answers Answers `json:"answers"`
		Done    bool    `json:"done"`
	}
	if !bind(c, &in) {
		return
	}
	view, err := h.guide.Answer(c.Request.Context(), serverID, userID, in.Answers, in.Done)
	respond(c, view, err)
}

// member: o servidor do caminho e quem chama (false se já respondeu). Ser membro
// quem confere é o serviço.
func member(c *gin.Context) (serverID, userID string, ok bool) {
	userID, ok = authctx.UserID(c)
	if !ok {
		return "", "", false
	}
	serverID = c.Param("id")
	if uuid.Validate(serverID) != nil {
		respond(c, nil, ErrNotMember)
		return "", "", false
	}
	return serverID, userID, true
}

// manager: como member, com Gerenciar servidor.
func (h *Handler) manager(c *gin.Context) (serverID, userID string, ok bool) {
	serverID, userID, ok = member(c)
	if !ok {
		return "", "", false
	}
	if err := h.perms.Require(c.Request.Context(), serverID, userID, permission.ManageServer); err != nil {
		respond(c, nil, err)
		return "", "", false
	}
	return serverID, userID, true
}

func bind(c *gin.Context, into any) bool {
	if err := c.ShouldBindJSON(into); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return false
	}
	return true
}

// refusals: a resposta de cada recusa; o app traduz pelo code.
var refusals = []struct {
	err    error
	status int
	code   string
}{
	{ErrEmpty, http.StatusBadRequest, "welcome_empty"},
	{ErrTooLong, http.StatusBadRequest, "welcome_text"},
	{ErrTooMany, http.StatusBadRequest, "welcome_limit"},
	{ErrNoOptions, http.StatusBadRequest, "welcome_options"},
	{ErrRolePower, http.StatusBadRequest, "welcome_role_power"},
	{ErrRoleHierarchy, http.StatusForbidden, "welcome_role_hierarchy"},
	{ErrRulesChanged, http.StatusConflict, "rules_changed"},
	{ErrDisabled, http.StatusConflict, "welcome_disabled"},
	{ErrInvalidAnswer, http.StatusBadRequest, "welcome_answer"},
	{ErrAnswerRequired, http.StatusBadRequest, "welcome_answer_required"},
}

func respond(c *gin.Context, body any, err error) {
	if err == nil {
		c.JSON(http.StatusOK, body)
		return
	}
	for _, r := range refusals {
		if errors.Is(err, r.err) {
			c.JSON(r.status, gin.H{"error": err.Error(), "code": r.code})
			return
		}
	}
	if status, code, ok := permission.HTTPError(err); ok {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
		return
	}
	log.Printf("[boasvindas] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
}
