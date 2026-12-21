package push

import (
	"context"
	"log"
)

// FriendNicknames: o apelido que cada destinatário deu ao autor (dono ->
// apelido, só entre amigos). É particular: cada um só recebe o seu.
type FriendNicknames interface {
	NicknamesFor(ctx context.Context, targetID string, ownerIDs []string) (map[string]string, error)
}

// namesFor devolve como cada destinatário vê a pessoa: o apelido que deu a ela
// ou o nome de exibição (também se a consulta falhar: o push sai assim mesmo).
func (n *Notifier) namesFor(ctx context.Context, personID, displayName string, recipients []string) func(userID string) string {
	var given map[string]string
	if n.Nicknames != nil {
		var err error
		if given, err = n.Nicknames.NicknamesFor(ctx, personID, recipients); err != nil {
			log.Printf("[push] apelidos de amigos: %v", err)
		}
	}
	return func(userID string) string {
		if nickname := given[userID]; nickname != "" {
			return nickname
		}
		return displayName
	}
}
