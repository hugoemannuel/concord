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

// PresenceAudience diz quem pode ver o que é de userID (relações simétricas).
type PresenceAudience interface {
	// PresenceAudience: quem vê o status.
	PresenceAudience(ctx context.Context, userID string) ([]string, error)
	// Acquaintances: quem conhece a pessoa, e por isso vê o @ dela. São os do status
	// mais os bloqueados: na lista de membros do servidor eles continuam vendo o @.
	Acquaintances(ctx context.Context, userID string) ([]string, error)
}

func (h *Hub) SetPresenceAudience(a PresenceAudience) {
	h.mu.Lock()
	h.viewers = a
	h.mu.Unlock()
}

const presenceAudienceTimeout = 3 * time.Second

var errNoPresenceAudience = errors.New("ninguém disse quem pode ver o status")

// presenceViewers: quem pode ver o status de userID, com a própria pessoa. Com
// erro, só ela.
func (h *Hub) presenceViewers(ctx context.Context, userID string) (map[string]struct{}, error) {
	return h.peopleOf(ctx, userID, PresenceAudience.PresenceAudience)
}

// peopleOf: a própria pessoa e os de query; com erro, só ela. Consulta o banco:
// chame fora do lock. Sem cache, de propósito: quem acabou de virar amigo ou de
// entrar no servidor já aparece certo.
func (h *Hub) peopleOf(ctx context.Context, userID string, query func(PresenceAudience, context.Context, string) ([]string, error)) (map[string]struct{}, error) {
	people := map[string]struct{}{userID: {}}
	h.mu.RLock()
	provider := h.viewers
	h.mu.RUnlock()
	if provider == nil {
		return people, errNoPresenceAudience
	}
	ctx, cancel := context.WithTimeout(ctx, presenceAudienceTimeout)
	defer cancel()
	ids, err := query(provider, ctx, userID)
	for _, id := range ids {
		people[id] = struct{}{}
	}
	return people, err
}

// viewersOrSelf é o presenceViewers de quem avisa: a falha vai para o log e o
// aviso fica só com a própria pessoa.
func (h *Hub) viewersOrSelf(userID string) map[string]struct{} {
	return selfOnError(userID)(h.presenceViewers(context.Background(), userID))
}

func (h *Hub) acquaintancesOrSelf(userID string) map[string]struct{} {
	return selfOnError(userID)(h.peopleOf(context.Background(), userID, PresenceAudience.Acquaintances))
}

func selfOnError(userID string) func(people map[string]struct{}, err error) map[string]struct{} {
	return func(people map[string]struct{}, err error) map[string]struct{} {
		if err != nil {
			log.Printf("[ws] quem vê o status e o @ de %s: %v", userID, err)
		}
		return people
	}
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
// vai a quem pode vê-lo (para os outros, é o de quem está offline), e o @, a quem
// conhece a pessoa, como no cartão de perfil (user.forViewer).
func (h *Hub) PublishUserUpdate(profile user.PublicProfile) {
	viewers, known := h.viewersOrSelf(profile.ID), h.acquaintancesOrSelf(profile.ID)
	full := userUpdateEvent(profile)
	profile.Status = user.StatusOffline
	noStatus := userUpdateEvent(profile)
	profile.Username = ""
	stranger := userUpdateEvent(profile)
	h.broadcastPick(func(userID string) []byte {
		if _, ok := viewers[userID]; ok {
			return full
		}
		if _, ok := known[userID]; ok {
			return noStatus
		}
		return stranger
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
