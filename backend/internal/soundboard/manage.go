package soundboard

import (
	"context"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/permission"
)

// manageable: o item do servidor, se quem pede ainda é membro e o enviou ou
// modera expressões. Som padrão da Salinha não é de servidor: ninguém edita nem
// apaga.
func (h *Handler) manageable(ctx context.Context, serverID, id, actorID string, denied error) (*Sound, int, error) {
	sound, err := h.repo.FindByID(ctx, id)
	if errors.Is(err, ErrSoundNotFound) || (sound != nil && (sound.ServerID != serverID || sound.IsDefault())) {
		return nil, http.StatusNotFound, ErrSoundNotFound
	}
	if err != nil {
		return nil, http.StatusInternalServerError, errors.New("Falha ao carregar som.")
	}
	perms, err := h.permissions.ServerPerms(ctx, serverID, actorID)
	if errors.Is(err, permission.ErrNotMember) {
		return nil, http.StatusForbidden, denied
	}
	if err != nil {
		return nil, http.StatusInternalServerError, errors.New("Falha ao verificar permissões.")
	}
	if sound.UploaderID == actorID || permission.Has(perms, permission.ManageExpressions) {
		return sound, 0, nil
	}
	return nil, http.StatusForbidden, denied
}
