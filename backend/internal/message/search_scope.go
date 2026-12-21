package message

import (
	"sort"

	"gin-quickstart/backend/internal/permission"
)

// SearchScope: onde buscar. Canais de servidor (já filtrados pelo que a
// pessoa vê) ou uma conversa.
type SearchScope struct {
	ChannelIDs []string
	// TopicParentIDs: canais e fóruns cujos tópicos também entram na busca (só
	// para o app que pede: ?topics=1).
	TopicParentIDs []string
	ConversationID string
}

func (s SearchScope) empty() bool {
	return s.ConversationID == "" && len(s.ChannelIDs)+len(s.TopicParentIDs) == 0
}

// cond: a mensagem está na conversa, num dos canais ou num tópico deles.
func (s SearchScope) cond(args *sqlArgs) string {
	if s.ConversationID != "" {
		return "m.conversation_id = " + args.add(s.ConversationID) + "::uuid"
	}
	channels := args.add(s.ChannelIDs) + "::uuid[]"
	if len(s.TopicParentIDs) == 0 {
		return "m.channel_id = ANY(" + channels + ")"
	}
	// Uma subconsulta só (e não um OR sobre messages): o banco escolhe entre ir
	// canal por canal pelo índice ou varrer.
	return "m.channel_id IN (SELECT id FROM channels WHERE id = ANY(" + channels + ") OR parent_id = ANY(" + args.add(s.TopicParentIDs) + "::uuid[]))"
}

// serverScope: a busca no servidor inteiro, com ou sem os tópicos.
func serverScope(snap *permission.Snapshot, userID string, topics bool) SearchScope {
	scope := SearchScope{ChannelIDs: SearchableChannels(snap, userID)}
	if topics {
		scope.TopicParentIDs = append(searchable(snap, userID, permission.ChannelForum), scope.ChannelIDs...)
	}
	return scope
}

// SearchableChannels: canais de texto do servidor em que a pessoa vê o canal
// e lê o histórico (as mesmas regras de abrir o canal). Ordenados.
func SearchableChannels(snap *permission.Snapshot, userID string) []string {
	return searchable(snap, userID, permission.ChannelText)
}

func searchable(snap *permission.Snapshot, userID, chType string) []string {
	if snap == nil || !snap.IsMember(userID) {
		return nil
	}
	var ids []string
	for id, ch := range snap.Channels {
		if ch.Type != chType {
			continue
		}
		if permission.Has(snap.Channel(id, userID), permission.ViewChannel|permission.ReadHistory) {
			ids = append(ids, id)
		}
	}
	sort.Strings(ids)
	return ids
}
