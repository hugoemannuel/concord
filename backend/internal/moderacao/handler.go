package moderacao

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const maxBody = 64 << 10

type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

// Routes: as rotas do time respondem 404 a quem não é do time (requireTeam).
func Routes(api *gin.RouterGroup, h *Handler, authMiddleware, requireTeam gin.HandlerFunc) {
	team := api.Group("/salinha/reports/:reportId", authMiddleware, requireTeam)
	team.GET("/case", h.Case)
	team.POST("/notices", h.Notify)
	team.POST("/clean", h.Clean)
	team.POST("/suspend", h.Suspend)
	team.POST("/ban", h.Ban)
	team.POST("/reactivate", h.Reactivate)
	team.POST("/reopen", h.Reopen)

	mine := api.Group("/moderation-notices/:id", authMiddleware)
	mine.GET("", h.Notice)
	mine.POST("/explanation", h.Explain)
}

// target: quem chama e o id do caminho (false se já respondeu).
func target(c *gin.Context, param string) (userID, id string, ok bool) {
	if userID, ok = authctx.UserID(c); !ok {
		return "", "", false
	}
	id = c.Param(param)
	if uuid.Validate(id) != nil {
		respond(c, nil, ErrNotFound)
		return "", "", false
	}
	return userID, id, true
}

func bind(c *gin.Context, into any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBody)
	if err := c.ShouldBindJSON(into); err != nil {
		respond(c, nil, ErrInvalid)
		return false
	}
	return true
}

func (h *Handler) Case(c *gin.Context) {
	if _, id, ok := target(c, "reportId"); ok {
		out, err := h.svc.Case(c.Request.Context(), id)
		respond(c, out, err)
	}
}

func (h *Handler) Notify(c *gin.Context) {
	actor, id, ok := target(c, "reportId")
	var in NoticeInput
	if ok && bind(c, &in) {
		respond(c, nil, h.svc.Notify(c.Request.Context(), actor, id, requestOrigin(c.Request), in))
	}
}

func (h *Handler) Clean(c *gin.Context) {
	actor, id, ok := target(c, "reportId")
	var in struct {
		Items []string `json:"items"`
	}
	if ok && bind(c, &in) {
		respond(c, nil, h.svc.Clean(c.Request.Context(), actor, id, in.Items))
	}
}

func (h *Handler) Suspend(c *gin.Context) {
	actor, id, ok := target(c, "reportId")
	var in SuspendInput
	if ok && bind(c, &in) {
		respond(c, nil, h.svc.Suspend(c.Request.Context(), actor, id, in))
	}
}

func (h *Handler) Ban(c *gin.Context) {
	actor, id, ok := target(c, "reportId")
	var in BanInput
	if ok && bind(c, &in) {
		respond(c, nil, h.svc.Ban(c.Request.Context(), actor, id, in))
	}
}

func (h *Handler) Reactivate(c *gin.Context) {
	if actor, id, ok := target(c, "reportId"); ok {
		respond(c, nil, h.svc.Reactivate(c.Request.Context(), actor, id))
	}
}

func (h *Handler) Reopen(c *gin.Context) {
	if actor, id, ok := target(c, "reportId"); ok {
		respond(c, nil, h.svc.Reopen(c.Request.Context(), actor, id))
	}
}

func (h *Handler) Notice(c *gin.Context) {
	if userID, id, ok := target(c, "id"); ok {
		out, err := h.svc.Notice(c.Request.Context(), userID, id)
		respond(c, out, err)
	}
}

func (h *Handler) Explain(c *gin.Context) {
	userID, id, ok := target(c, "id")
	var in struct {
		Text string `json:"text"`
	}
	if ok && bind(c, &in) {
		out, err := h.svc.Explain(c.Request.Context(), userID, id, in.Text)
		respond(c, out, err)
	}
}

// requestOrigin: o endereço que o app usou (o Caddy repassa o Host e o
// X-Forwarded-Proto), para o link do aviso abrir no mesmo servidor.
func requestOrigin(r *http.Request) string {
	scheme := "http"
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	return scheme + "://" + r.Host
}

type refusal struct {
	err    error
	status int
	code   string
}

var refusals = []refusal{
	{ErrInvalid, http.StatusBadRequest, "invalid_input"},
	{ErrServerChoice, http.StatusBadRequest, "invalid_servers"},
	{ErrDeleteConfirm, http.StatusBadRequest, "confirm_delete"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrNoTarget, http.StatusConflict, "no_target"},
	{ErrProtected, http.StatusConflict, "protected_account"},
	{ErrClosed, http.StatusConflict, "already_resolved"},
	{ErrAnswered, http.StatusConflict, "already_answered"},
	{ErrDuplicate, http.StatusConflict, "already_reported"},
	{ErrNotPunished, http.StatusConflict, "not_punished"},
	{ErrSelf, http.StatusConflict, "own_account"},
	{ErrModerator, http.StatusConflict, "moderator_account"},
	{ErrTeamPunished, http.StatusConflict, "team_punishment"},
}

func refusalOf(err error) (refusal, bool) {
	for _, r := range refusals {
		if errors.Is(err, r.err) {
			return r, true
		}
	}
	return refusal{}, false
}

// respond: 204 sem corpo, 200 com ele, ou o erro de domínio.
func respond(c *gin.Context, body any, err error) {
	if r, ok := refusalOf(err); ok {
		c.JSON(r.status, gin.H{"error": r.err.Error(), "code": r.code})
		return
	}
	switch {
	case err != nil:
		log.Printf("[moderacao] %s %s: %v", c.Request.Method, c.FullPath(), err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível concluir"})
	case body == nil:
		c.Status(http.StatusNoContent)
	default:
		c.JSON(http.StatusOK, body)
	}
}
