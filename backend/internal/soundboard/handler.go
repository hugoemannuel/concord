package soundboard

import (
	"context"
	"errors"
	"gin-quickstart/backend/internal/audit"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/platform/wsevent"

	"github.com/gin-gonic/gin"
)

type soundRepo interface {
	Update(ctx context.Context, serverID, id, name string, emoji *string) (*Sound, error)
	Create(ctx context.Context, s *Sound) error
	ListByServer(ctx context.Context, serverID string) ([]Sound, error)
	ListForUser(ctx context.Context, userID string) ([]ServerSounds, error)
	FindByID(ctx context.Context, id string) (*Sound, error)
	CountByServer(ctx context.Context, serverID string) (int, error)
	Delete(ctx context.Context, id string) error
}

type serverChecker interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
}

// permissionChecker devolve as permissões do membro no servidor
// (permission.Service).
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
	repo          soundRepo
	store         *media.Store
	space         spaceChecker
	servers       serverChecker
	permissions   permissionChecker
	publisher     eventPublisher
	visitors      visitorChecker
	maxSoundBytes int64
	maxPerServer  int
	audit         AuditRecorder
}

func NewHandler(
	repo soundRepo,
	store *media.Store,
	space spaceChecker,
	servers serverChecker,
	permissions permissionChecker,
	publisher eventPublisher,
) *Handler {
	return &Handler{
		repo:          repo,
		store:         store,
		space:         space,
		servers:       servers,
		permissions:   permissions,
		publisher:     publisher,
		maxSoundBytes: MaxSoundBytes,
		maxPerServer:  MaxSoundsPerServer,
	}
}

func (h *Handler) Delete(c *gin.Context) {
	actorID := c.GetString("userID")
	if actorID == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	serverID := c.Param("id")
	ctx := c.Request.Context()
	sound, status, err := h.manageable(ctx, serverID, c.Param("soundId"), actorID, ErrCannotDeleteSound)
	if err != nil {
		c.JSON(status, gin.H{"error": err.Error()})
		return
	}
	if err := h.repo.Delete(ctx, sound.ID); err != nil {
		status, msg := deleteError(err)
		c.JSON(status, gin.H{"error": msg})
		return
	}

	if err := h.store.Remove(sound.ID); err != nil {
		log.Printf("failed to remove sound file %s: %v", sound.ID, err)
	}

	if h.publisher != nil {
		h.publisher.BroadcastToRoom("server:"+serverID, wsevent.Marshal("soundboard:deleted", DeletedEvent{
			ServerID: serverID,
			SoundID:  sound.ID,
		}))
	}

	h.record(ctx, audit.SoundDelete, actorID, sound.ServerID, sound.ID, sound.Name)
	c.JSON(http.StatusOK, gin.H{"message": "sound deleted"})
}

func deleteError(err error) (int, string) {
	if errors.Is(err, ErrSoundNotFound) {
		return http.StatusNotFound, ErrSoundNotFound.Error()
	}
	return http.StatusInternalServerError, "failed to delete sound"
}
