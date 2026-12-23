package sticker

import (
	"context"
	"errors"
	"gin-quickstart/backend/internal/audit"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/wsevent"

	"github.com/gin-gonic/gin"
)

type stickerRepo interface {
	Update(ctx context.Context, serverID, id, name string) (*Sticker, error)
	Create(ctx context.Context, s *Sticker) error
	ListByServer(ctx context.Context, serverID string) ([]Sticker, error)
	ListForUser(ctx context.Context, userID string) ([]ServerStickers, error)
	FindByID(ctx context.Context, id string) (*Sticker, error)
	CountByServer(ctx context.Context, serverID string) (int, error)
	Delete(ctx context.Context, id string) error
}

type serverChecker interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
}

type permissionChecker interface {
	ServerPerms(ctx context.Context, serverID, userID string) (int64, error)
}

type spaceChecker interface {
	HasRoom(incoming int64) bool
}

type eventPublisher interface {
	BroadcastToRoom(room string, event []byte)
}

type Handler struct {
	repo            stickerRepo
	store           *media.Store
	space           spaceChecker
	servers         serverChecker
	permissions     permissionChecker
	publisher       eventPublisher
	maxPerServer    int
	maxStickerBytes int64
	audit           AuditRecorder
}

func NewHandler(
	repo stickerRepo,
	store *media.Store,
	space spaceChecker,
	servers serverChecker,
	permissions permissionChecker,
	publisher eventPublisher,
) *Handler {
	return &Handler{
		repo:            repo,
		store:           store,
		space:           space,
		servers:         servers,
		permissions:     permissions,
		publisher:       publisher,
		maxPerServer:    MaxStickersPerServer,
		maxStickerBytes: MaxStickerBytes,
	}
}

func (h *Handler) List(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	serverID := c.Param("id")
	ctx := c.Request.Context()

	isMember, err := h.servers.IsMember(ctx, serverID, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check membership"})
		return
	}
	if !isMember {
		c.JSON(http.StatusForbidden, gin.H{"error": ErrNotServerMember.Error()})
		return
	}

	stickers, err := h.repo.ListByServer(ctx, serverID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list stickers"})
		return
	}
	c.JSON(http.StatusOK, stickers)
}

// ListMine: as figurinhas de todos os servidores de quem pede (uma consulta).
func (h *Handler) ListMine(c *gin.Context) {
	userID := c.GetString("userID")
	if userID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	groups, err := h.repo.ListForUser(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list stickers"})
		return
	}
	c.JSON(http.StatusOK, groups)
}

func (h *Handler) Delete(c *gin.Context) {
	actorID := c.GetString("userID")
	if actorID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	serverID := c.Param("id")
	ctx := c.Request.Context()
	stk, status, err := h.manageable(ctx, serverID, c.Param("stickerId"), actorID, ErrCannotDeleteSticker)
	if err != nil {
		c.JSON(status, gin.H{"error": err.Error()})
		return
	}
	if err := h.repo.Delete(ctx, stk.ID); err != nil {
		status, msg := deleteError(err)
		c.JSON(status, gin.H{"error": msg})
		return
	}

	if err := h.store.Remove(stk.ID); err != nil {
		log.Printf("failed to remove sticker file %s: %v", stk.ID, err)
	}

	if h.publisher != nil {
		h.publisher.BroadcastToRoom("server:"+serverID, wsevent.Marshal("sticker:deleted", DeletedEvent{
			ServerID:  serverID,
			StickerID: stk.ID,
		}))
	}

	h.record(ctx, audit.StickerDelete, actorID, stk.ServerID, stk.ID, stk.Name)
	c.JSON(http.StatusOK, gin.H{"message": "sticker deleted"})
}

func deleteError(err error) (int, string) {
	if errors.Is(err, ErrStickerNotFound) {
		return http.StatusNotFound, ErrStickerNotFound.Error()
	}
	return http.StatusInternalServerError, "failed to delete sticker"
}
