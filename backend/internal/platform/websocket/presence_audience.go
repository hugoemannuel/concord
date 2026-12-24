package websocket

import (
	"context"
	"errors"
	"log"
	"time"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/user"
)

// Quem pode ver se alguém está online: amigos, quem divide servidor e quem está
// num grupo com a pessoa, sem quem bloqueou ou foi bloqueado. Vale igual para o
// aviso em tempo real, a consulta e o cartão de perfil. Na dúvida (banco fora),
// só a própria pessoa fica sabendo.

// PresenceAudience diz quem pode ver o status de userID (relações simétricas).
type PresenceAudience interface {
	PresenceAudience(ctx context.Context, userID string) ([]string, error)
}

func (h *Hub) SetPresenceAudience(a PresenceAudience) {
	h.mu.Lock()
	h.viewers = a
	h.mu.Unlock()
}

const presenceAudienceTimeout = 3 * time.Second

var errNoPresenceAudience = errors.New("ninguém disse quem pode ver o status")

// presenceViewers: quem pode ver o status de userID, com a própria pessoa. Com
// erro, só ela. Consulta o banco: chame fora do lock. Sem cache, de propósito:
// quem acabou de virar amigo ou de entrar no servidor já aparece certo.
func (h *Hub) presenceViewers(ctx context.Context, userID string) (map[string]struct{}, error) {
	allowed := map[string]struct{}{userID: {}}
	h.mu.RLock()
	provider := h.viewers
	h.mu.RUnlock()
	if provider == nil {
		return allowed, errNoPresenceAudience
	}
	ctx, cancel := context.WithTimeout(ctx, presenceAudienceTimeout)
	defer cancel()
	ids, err := provider.PresenceAudience(ctx, userID)
	for _, id := range ids {
		allowed[id] = struct{}{}
	}
	return allowed, err
}

// viewersOrSelf é o presenceViewers de quem avisa: a falha vai para o log e o
// aviso fica só com a própria pessoa.
func (h *Hub) viewersOrSelf(userID string) map[string]struct{} {
	allowed, err := h.presenceViewers(context.Background(), userID)
	if err != nil {
		log.Printf("[ws] quem vê o status de %s: %v", userID, err)
	}
	return allowed
}

// broadcastPick entrega a cada conexão o evento que pick escolher para a pessoa
// (nil = nenhum). Roda com o hub travado: pick não pode bloquear.
func (h *Hub) broadcastPick(pick func(userID string) []byte) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for client := range h.clients {
		if event := pick(client.userID); event != nil {
			client.trySend(event)
		}
	}
}

// PublishUserUpdate manda o perfil novo (nome, avatar, banner, bio...) para todo
// mundo, porque a pessoa aparece em mensagens e rankings. O status dentro dele só
// vai a quem pode vê-lo; para os outros, é o de quem está offline.
func (h *Hub) PublishUserUpdate(profile user.PublicProfile) {
	allowed := h.viewersOrSelf(profile.ID)
	full := userUpdateEvent(profile)
	profile.Status = user.StatusOffline
	hidden := userUpdateEvent(profile)
	h.broadcastPick(func(userID string) []byte {
		if _, ok := allowed[userID]; ok {
			return full
		}
		return hidden
	})
}

func userUpdateEvent(profile user.PublicProfile) []byte {
	return wsevent.Marshal("user:update", map[string]interface{}{"user": profile})
}

// PresenceFor é o PresenceMap do que viewerID pode ver: quem não conhece vem
// "offline", sem dizer que foi escondido.
func (h *Hub) PresenceFor(ctx context.Context, viewerID string, ids []string) (map[string]string, error) {
	allowed, err := h.presenceViewers(ctx, viewerID)
	if err != nil {
		return nil, err
	}
	result := h.PresenceMap(ids)
	for id := range result {
		if _, ok := allowed[id]; !ok && !bot.IsBot(id) {
			result[id] = user.StatusOffline
		}
	}
	return result, nil
}

// StatusFor é o status de uma pessoa como viewerID o vê.
func (h *Hub) StatusFor(ctx context.Context, viewerID, userID string) string {
	statuses, err := h.PresenceFor(ctx, viewerID, []string{userID})
	if err != nil {
		log.Printf("[ws] status de %s para %s: %v", userID, viewerID, err)
		return user.StatusOffline
	}
	return statuses[userID]
}
