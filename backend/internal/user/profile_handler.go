package user

import (
	"context"
	"errors"
	"log"
	"net/http"
	"syscall"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type spaceChecker interface{ HasRoom(incoming int64) bool }

// ProfileHandler edita o perfil e serve avatar/banner. Os arquivos ficam em
// store; o quadro parado de um GIF fica em static com o mesmo nome.
type ProfileHandler struct {
	service  *ProfileService
	store    *media.Store
	static   *media.Store
	space    spaceChecker
	maxBytes int64 // MaxProfileImageBytes; testes diminuem
	// keeper: quem mais usa a mídia (perfis salvos). Nil = ninguém.
	keeper MediaKeeper
	// small: a versão pequena das fotos. Nil = só a original.
	small *SmallMedia
	// noteMusic: os trechos da nota (ver NewNoteMusicHandler). Nil = desligado.
	noteMusic *media.Store
}

func NewProfileHandler(service *ProfileService, store, static *media.Store, space spaceChecker) *ProfileHandler {
	return &ProfileHandler{
		service:  service,
		store:    store,
		static:   static,
		space:    space,
		maxBytes: MaxProfileImageBytes,
	}
}

func respondProfileError(c *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrInvalidProfile), errors.Is(err, ErrInvalidStatus):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, ErrUserNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
	default:
		log.Printf("[profile] %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update profile"})
	}
}

// GetProfile devolve o cartão de perfil de alguém.
func (h *ProfileHandler) GetProfile(c *gin.Context) {
	viewerID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}
	profile, err := h.service.Profile(c.Request.Context(), viewerID, id)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, profile)
}

func (h *ProfileHandler) UpdateProfile(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var input ProfileInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	u, err := h.service.UpdateProfile(c.Request.Context(), userID, input)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, ownAccount(c, u))
}

func (h *ProfileHandler) SetStatus(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var input struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	u, err := h.service.SetStatus(c.Request.Context(), userID, input.Status)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, ownAccount(c, u))
}

func (h *ProfileHandler) SetStatusText(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var input struct {
		StatusText *string `json:"status_text"`
	}
	if err := c.ShouldBindJSON(&input); err != nil || input.StatusText == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	u, err := h.service.SetStatusText(c.Request.Context(), userID, *input.StatusText)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	c.JSON(http.StatusOK, ownAccount(c, u))
}

func (h *ProfileHandler) UploadAvatar(c *gin.Context) { h.upload(c, h.service.SetAvatar) }
func (h *ProfileHandler) UploadBanner(c *gin.Context) { h.upload(c, h.service.SetBanner) }
func (h *ProfileHandler) DeleteAvatar(c *gin.Context) { h.remove(c, h.service.SetAvatar) }
func (h *ProfileHandler) DeleteBanner(c *gin.Context) { h.remove(c, h.service.SetBanner) }

type mediaSetter func(ctx context.Context, userID string, url *string) (*User, *string, error)

// Tipos aceitos: o arquivo pode ser GIF; o quadro parado, não.
var (
	profileImageTypes  = map[string]bool{"image/png": true, "image/jpeg": true, "image/gif": true, "image/webp": true}
	profileStaticTypes = map[string]bool{"image/png": true, "image/jpeg": true, "image/webp": true}
)

func sniffImage(head []byte, allowed map[string]bool) (string, bool) {
	kind, contentType, ok := media.Sniff(head, "")
	if !ok || kind != media.KindImage || !allowed[contentType] {
		return "", false
	}
	return contentType, true
}

func saveStatus(err error) (int, string) {
	var maxBytes *http.MaxBytesError
	switch {
	case errors.Is(err, media.ErrTooLarge), errors.As(err, &maxBytes):
		return http.StatusRequestEntityTooLarge, "file too large"
	case errors.Is(err, syscall.ENOSPC):
		return http.StatusInsufficientStorage, "server out of space"
	default:
		return http.StatusBadRequest, "invalid upload"
	}
}

func (h *ProfileHandler) upload(c *gin.Context, set mediaSetter) {
	h.UploadImage(c, func(ctx context.Context, userID string, url *string) (*string, bool) {
		u, old, err := set(ctx, userID, url)
		if err != nil {
			respondProfileError(c, err)
			return nil, false
		}
		c.JSON(http.StatusOK, ownAccount(c, u))
		return old, true
	})
}

// RemoveMediaURL apaga o arquivo de uma URL que deixou de ser usada.
func (h *ProfileHandler) RemoveMediaURL(url *string) {
	h.removeMedia(url)
}

func (h *ProfileHandler) remove(c *gin.Context, set mediaSetter) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	u, old, err := set(c.Request.Context(), userID, nil)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	h.removeMedia(old)
	c.JSON(http.StatusOK, ownAccount(c, u))
}

// removeMedia apaga o arquivo (e o quadro parado) de uma URL antiga: imagem do
// perfil ou música da nota.
func (h *ProfileHandler) removeMedia(url *string) {
	if h.removeNoteMusic(url) {
		return
	}
	id, ok := mediaIDFromURL(url)
	if !ok || h.inUse(*url) {
		return
	}
	h.removeFile(h.store, id)
	h.removeFile(h.static, id)
	if h.small != nil {
		h.small.remove(id)
	}
}

func (h *ProfileHandler) removeFile(store *media.Store, id string) {
	if err := store.Remove(id); err != nil {
		log.Printf("[profile] failed to remove media %s: %v", id, err)
	}
}
