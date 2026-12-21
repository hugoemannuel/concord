package permission

import (
	"context"
	"sync"
)

// Tópico (ADR 0115): canal filho que não entra no snapshot. A permissão dele é
// a do canal pai, resolvida por um índice em memória, então um fórum com
// milhares de posts não pesa no cache nem copia regra nenhuma.

// ChannelRef: o que se sabe de um canal sem ler as permissões. ParentID vazio =
// canal comum.
type ChannelRef struct {
	ServerID string
	ParentID string
	// Locked: tópico fechado por moderador; só quem modera escreve.
	Locked bool
}

// topicIndex guarda tópico -> referência. Um tópico nunca muda de pai; só
// Locked muda, e quem muda chama SetTopic.
type topicIndex struct{ refs sync.Map }

func (x *topicIndex) get(topicID string) (ChannelRef, bool) {
	if x == nil {
		return ChannelRef{}, false
	}
	v, ok := x.refs.Load(topicID)
	if !ok {
		return ChannelRef{}, false
	}
	return v.(ChannelRef), true
}

// learn guarda o que uma leitura do banco trouxe, sem passar por cima do que
// uma escrita (set) já gravou.
func (x *topicIndex) learn(topicID string, ref ChannelRef) ChannelRef {
	v, _ := x.refs.LoadOrStore(topicID, ref)
	return v.(ChannelRef)
}

func (x *topicIndex) set(topicID string, ref ChannelRef) { x.refs.Store(topicID, ref) }

func (x *topicIndex) forget(topicID string) { x.refs.Delete(topicID) }

// adoptTopics liga o snapshot ao índice do Service, levando os tópicos que um
// snapshot montado à mão já trazia.
func (s *Snapshot) adoptTopics(index *topicIndex) {
	if s.topics != nil && s.topics != index {
		s.topics.refs.Range(func(id, ref any) bool {
			index.learn(id.(string), ref.(ChannelRef))
			return true
		})
	}
	s.topics = index
}

// WithTopic põe um tópico no snapshot montado à mão (testes e fakes).
func (s *Snapshot) WithTopic(id, parentID string, locked bool) *Snapshot {
	if s.topics == nil {
		s.topics = &topicIndex{}
	}
	s.topics.set(id, ChannelRef{ServerID: s.ServerID, ParentID: parentID, Locked: locked})
	return s
}

// Topic: a referência do tópico, se ele é deste servidor e já é conhecido.
func (s *Snapshot) Topic(channelID string) (ChannelRef, bool) {
	ref, ok := s.topics.get(channelID)
	return ref, ok && ref.ServerID == s.ServerID
}

// Owns: o canal (ou tópico conhecido) é deste servidor.
func (s *Snapshot) Owns(channelID string) bool {
	if _, ok := s.Channels[channelID]; ok {
		return true
	}
	_, ok := s.Topic(channelID)
	return ok
}

// writing: o que se perde quando não se pode escrever na sala.
const writing = SendMessages | AttachFiles | MentionEveryone | SendTTSMessages

// calling: call só existe em canal, nunca em fórum nem em tópico.
const calling = Connect | Speak | Stream

// asRoom: o que sobra das permissões quando o canal é usado como sala de chat.
// No fórum ninguém escreve: lá só há posts, que são tópicos.
func asRoom(perms int64, channelType string) int64 {
	if channelType == ChannelForum {
		return perms &^ (writing | calling)
	}
	return perms
}

// inTopic: as permissões do pai vistas de dentro do tópico.
func inTopic(parentPerms int64, locked bool) int64 {
	perms := parentPerms &^ calling
	if locked && !Has(perms, ManageMessages) {
		return perms &^ (writing | AddReactions)
	}
	return perms
}

// SetTopic registra um tópico novo ou a troca de "fechado por moderador"
// (chamar depois do commit).
func (s *Service) SetTopic(topicID string, ref ChannelRef) { s.topics.set(topicID, ref) }

// ForgetTopic: o tópico foi apagado.
func (s *Service) ForgetTopic(topicID string) { s.topics.forget(topicID) }

// channelRef: o servidor (e o pai) do canal, da memória ou do banco.
func (s *Service) channelRef(ctx context.Context, channelID string) (ChannelRef, error) {
	if serverID, ok := s.cache.serverOf(channelID); ok {
		return ChannelRef{ServerID: serverID}, nil
	}
	if ref, ok := s.topics.get(channelID); ok {
		return ref, nil
	}
	ref, err := s.store.ChannelRef(ctx, channelID)
	if err != nil || ref.ParentID == "" {
		return ref, err
	}
	return s.topics.learn(channelID, ref), nil
}

// ParentChannel: o canal pai de um tópico, ou o próprio canal.
func (s *Service) ParentChannel(ctx context.Context, channelID string) string {
	ref, err := s.channelRef(ctx, channelID)
	if err != nil || ref.ParentID == "" {
		return channelID
	}
	return ref.ParentID
}
