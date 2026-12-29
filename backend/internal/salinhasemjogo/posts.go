package salinhasemjogo

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
)

// PostKind: o messages.system_kind dos posts das partidas. O app desenha o
// cartão da partida (com "Tô dentro") a partir do link no texto.
const PostKind = "salinhas"

// Poster: o Salinha Bot escrevendo num canal de texto (message.PostSystemNotice).
// mentionAll marca @all e notifica o servidor inteiro.
type Poster interface {
	PostNotice(ctx context.Context, channelID, text string, mentionAll bool) error
}

// PostTarget: um servidor participante e o canal que ele escolheu (nulo = padrão).
type PostTarget struct {
	ServerID  string
	ChannelID *string
}

// checkPostChannel: o canal do post é de texto, do servidor da partida, e quem
// publica pode escrever nele. Vazio vale: usa o canal do servidor.
func (s *Service) checkPostChannel(ctx context.Context, userID string, in PublishInput) error {
	if in.PostChannelID == "" {
		return nil
	}
	if !s.isTextOf(ctx, in.PostChannelID, in.ServerID) {
		return ErrInvalidPostChannel
	}
	return mapPermErr(s.deps.Perms.RequireChannel(ctx, in.PostChannelID, userID, permission.ViewChannel|permission.SendMessages))
}

func (s *Service) isTextOf(ctx context.Context, channelID, serverID string) bool {
	ch, err := s.deps.Channels.FindByID(ctx, channelID)
	return err == nil && ch.ServerID == serverID && ch.Type == channel.TypeText
}

// announce chama o time no canal escolhido (com @all) e convida os outros
// servidores participantes (sem @all, para não notificar todo mundo de todos).
func (s *Service) announce(ctx context.Context, m Match, postChannelID string) {
	link := m.Origin + MatchPath + m.ID
	if postChannelID == "" {
		postChannelID = s.postChannelOf(ctx, m.ServerID)
	}
	if m.Audience == AudienceServer {
		text := serverOnlyCallText(m, s.userName(ctx, m.CreatedBy), link)
		s.post(ctx, postChannelID, text, false)
		return
	}
	s.post(ctx, postChannelID, teamCallText(m, s.userName(ctx, m.CreatedBy), link), true)

	targets, err := s.store.PostTargets(ctx, m.ServerID)
	if err != nil {
		log.Printf("[salinhas] servidores para convidar: %v", err)
		return
	}
	text := invitationText(m, s.serverName(ctx, m.ServerID), link)
	for _, t := range targets {
		s.post(ctx, s.resolvePostChannel(ctx, t), text, false)
	}
}

// announceAccepted chama o time de quem aceitou o desafio, no canal dele.
func (s *Service) announceAccepted(ctx context.Context, m Match, acceptorID, serverID string) {
	text := acceptedCallText(m, s.userName(ctx, acceptorID), s.serverName(ctx, m.ServerID), m.Origin+MatchPath+m.ID)
	s.post(ctx, s.postChannelOf(ctx, serverID), text, true)
}

// postChannelOf: o canal configurado do servidor ou o primeiro de texto.
func (s *Service) postChannelOf(ctx context.Context, serverID string) string {
	configured, err := s.store.PostChannel(ctx, serverID)
	if err != nil {
		log.Printf("[salinhas] canal de %s: %v", serverID, err)
	}
	return s.resolvePostChannel(ctx, PostTarget{ServerID: serverID, ChannelID: configured})
}

func (s *Service) resolvePostChannel(ctx context.Context, t PostTarget) string {
	if t.ChannelID != nil {
		return *t.ChannelID
	}
	list, err := s.deps.Channels.ListByServerID(ctx, t.ServerID)
	if err != nil {
		return ""
	}
	for _, ch := range list {
		if ch.Type == channel.TypeText && !ch.IsSystem && !ch.Managed {
			return ch.ID
		}
	}
	return ""
}

// post: falhar só vai para o log (a partida já existe e aparece no painel).
func (s *Service) post(ctx context.Context, channelID, text string, mentionAll bool) {
	if channelID == "" || s.deps.Post == nil {
		return
	}
	if err := s.deps.Post.PostNotice(ctx, channelID, text, mentionAll); err != nil {
		log.Printf("[salinhas] post em %s: %v", channelID, err)
	}
}

func (s *Service) userName(ctx context.Context, userID string) string {
	name, err := s.store.UserName(ctx, userID)
	if err != nil || name == "" {
		return "Alguém"
	}
	return name
}
