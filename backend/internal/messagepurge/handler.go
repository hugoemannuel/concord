package messagepurge

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"

	"gin-quickstart/backend/internal/platform/authctx"
)

const maxBodyBytes = 4 << 10

// passwordConfirmer confere a senha atual (auth.AccountHandler: limite de
// tentativas e as vagas do bcrypt do login). false = já respondeu.
type passwordConfirmer interface {
	ConfirmPassword(c *gin.Context, password string) (string, bool)
}

type purger interface {
	Targets(ctx context.Context, userID string) (Targets, error)
	Count(ctx context.Context, userID string, sc Scope) (int, error)
	Start(ctx context.Context, userID string, sc Scope) (int, error)
	Progress(ctx context.Context, userID string) (Progress, error)
}

type Handler struct {
	confirm passwordConfirmer
	svc     purger
}

func NewHandler(confirm passwordConfirmer, svc purger) *Handler {
	return &Handler{confirm: confirm, svc: svc}
}

type startRequest struct {
	Where    Where  `json:"where"`
	TargetID string `json:"target_id"`
	Since    Since  `json:"since"`
	Password string `json:"password"`
	// Confirm: a pessoa marcou que entende que não dá para desfazer.
	Confirm bool `json:"confirm"`
}

// Start: POST /users/me/message-purge. 202 {total}.
func (h *Handler) Start(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
	var in startRequest
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	if !in.Confirm {
		c.JSON(http.StatusBadRequest, gin.H{"error": "confirme que entende que não dá para desfazer", "code": "confirm_required"})
		return
	}
	userID, ok := h.confirm.ConfirmPassword(c, in.Password)
	if !ok {
		return
	}
	total, err := h.svc.Start(c.Request.Context(), userID, Scope{Where: in.Where, TargetID: in.TargetID, Since: in.Since})
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusAccepted, gin.H{"total": total})
}

// Count: GET /users/me/message-purge/count?where&target_id&since.
func (h *Handler) Count(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	sc := Scope{Where: Where(c.Query("where")), TargetID: c.Query("target_id"), Since: Since(c.Query("since"))}
	n, err := h.svc.Count(c.Request.Context(), userID, sc)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"count": n})
}

// Targets: GET /users/me/message-purge/targets.
func (h *Handler) Targets(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	t, err := h.svc.Targets(c.Request.Context(), userID)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, t)
}

// Progress: GET /users/me/message-purge/progress.
func (h *Handler) Progress(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	p, err := h.svc.Progress(c.Request.Context(), userID)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, p)
}

var errorCodes = []struct {
	err    error
	status int
	code   string
}{
	{ErrInvalidScope, http.StatusBadRequest, "invalid_scope"},
	{ErrEmptyScope, http.StatusBadRequest, "empty_scope"},
	{ErrRunning, http.StatusConflict, "purge_running"},
}

func respondError(c *gin.Context, err error) {
	for _, e := range errorCodes {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[limpeza] %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "não foi possível concluir a limpeza"})
}
