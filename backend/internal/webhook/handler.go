package webhook

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// Avatars recebe a foto pelo mesmo caminho do perfil (user.ProfileHandler).
type Avatars interface {
	UploadImage(c *gin.Context, apply user.ImageApply)
	RemoveMediaURL(url *string)
}

// Handler é o lado de quem gerencia o servidor (com login).
type Handler struct {
	service *Service
	avatars Avatars
}

func NewHandler(service *Service, avatars Avatars) *Handler {
	return &Handler{service: service, avatars: avatars}
}

// refusals: o status e o código de cada recusa conhecida.
var refusals = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotFound, http.StatusNotFound, "webhook_not_found"},
	{ErrForbidden, http.StatusForbidden, "missing_permission"},
	{ErrChannel, http.StatusBadRequest, "webhook_channel"},
	{ErrOtherServer, http.StatusBadRequest, "webhook_channel"},
	{ErrLimit, http.StatusBadRequest, "webhook_limit"},
	{ErrName, http.StatusBadRequest, "invalid_name"},
	{ErrThreadNotFound, http.StatusNotFound, "thread_not_found"},
	{ErrThreadLocked, http.StatusForbidden, "thread_locked"},
}

// respondRefusal responde uma recusa conhecida e diz se respondeu.
func respondRefusal(c *gin.Context, err error) bool {
	for _, r := range refusals {
		if errors.Is(err, r.err) {
			c.JSON(r.status, gin.H{"error": r.err.Error(), "code": r.code})
			return true
		}
	}
	return false
}

func fail(c *gin.Context, err error) {
	if respondRefusal(c, err) {
		return
	}
	// FullPath: o padrão da rota, sem o token.
	log.Printf("[webhook] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "Não deu certo agora. Tente de novo."})
}

// answer chama do com quem está logado e responde o resultado.
func answer[T any](c *gin.Context, status int, do func(ctx context.Context, userID string) (T, error)) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	result, err := do(c.Request.Context(), userID)
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(status, result)
}

func (h *Handler) ListChannel(c *gin.Context) {
	answer(c, http.StatusOK, func(ctx context.Context, userID string) ([]Webhook, error) {
		return h.service.ListChannel(ctx, c.Param("channelId"), userID)
	})
}

func (h *Handler) ListServer(c *gin.Context) {
	answer(c, http.StatusOK, func(ctx context.Context, userID string) ([]Webhook, error) {
		return h.service.ListServer(ctx, c.Param("id"), userID)
	})
}

func (h *Handler) Create(c *gin.Context) {
	var in struct {
		Name string `json:"name"`
	}
	if !bind(c, &in) {
		return
	}
	answer(c, http.StatusCreated, func(ctx context.Context, userID string) (*Webhook, error) {
		return h.service.Create(ctx, c.Param("channelId"), userID, in.Name)
	})
}

func (h *Handler) Update(c *gin.Context) {
	var in Change
	if !bind(c, &in) {
		return
	}
	answer(c, http.StatusOK, func(ctx context.Context, userID string) (*Webhook, error) {
		return h.service.Update(ctx, c.Param("id"), userID, in)
	})
}

func bind(c *gin.Context, in any) bool {
	if err := c.ShouldBindJSON(in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return false
	}
	return true
}

func (h *Handler) RotateToken(c *gin.Context) {
	answer(c, http.StatusOK, func(ctx context.Context, userID string) (*Webhook, error) {
		return h.service.RotateToken(ctx, c.Param("id"), userID)
	})
}

func (h *Handler) Delete(c *gin.Context) {
	answer(c, http.StatusOK, func(ctx context.Context, userID string) (gin.H, error) {
		return gin.H{"ok": true}, h.service.Delete(ctx, c.Param("id"), userID)
	})
}

// UploadAvatar: multipart com "file" (e "static", o quadro parado de um GIF).
func (h *Handler) UploadAvatar(c *gin.Context) {
	h.avatars.UploadImage(c, func(ctx context.Context, userID string, url *string) (*string, bool) {
		w, old, err := h.service.SetAvatar(ctx, c.Param("id"), userID, url)
		if err != nil {
			fail(c, err)
			return nil, false
		}
		c.JSON(http.StatusOK, w)
		return old, true
	})
}

func (h *Handler) DeleteAvatar(c *gin.Context) {
	answer(c, http.StatusOK, func(ctx context.Context, userID string) (*Webhook, error) {
		w, old, err := h.service.SetAvatar(ctx, c.Param("id"), userID, nil)
		if err == nil {
			h.avatars.RemoveMediaURL(old)
		}
		return w, err
	})
}
