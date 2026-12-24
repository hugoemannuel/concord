package message

import (
	"context"

	"gin-quickstart/backend/internal/richmessage"
)

// RichSender é a porta para mandar e editar mensagem em nome de um bot ou de um
// webhook sem passar pelo HTTP: o webhook, a resposta a um comando e o motor do
// bot sem código usam esta. (O bot que fala pela API REST entra pelo POST de
// mensagem de sempre, que faz o mesmo.)
//
// Como usar:
//
//	embeds, err := richmessage.ParseEmbeds(raw)          // valida e diz o que corrigir
//	msg, err := sender.Publish(ctx, message.RichPost{
//		Room: message.Room{ChannelID: canal}, AuthorID: botID,
//		Content: "oi", Embeds: embeds, Mentions: richmessage.DefaultMentions(),
//	})
//	msg, err = sender.Edit(ctx, message.RichEdit{Room: sala, MessageID: msg.ID, AuthorID: botID, Content: &novo})
//
// O que ela garante, para quem chama não repetir:
//   - o autor pode escrever na sala (ErrNoRoomAccess, ErrRoomNotFound...), a não
//     ser com Trusted;
//   - as imagens de fora viram cópias no servidor (a que falhar some do embed);
//   - modo lento, tamanho, @all e cargo só com permissão;
//   - a mensagem nunca é lida como comando (/play), então bot não dispara bot.
//
// Erro de conteúdo é *richmessage.Error (RespondRichError o traduz para 400).
type RichSender struct {
	messages richWriter
	access   sendAccess
	images   ImageProxy
}

// richWriter é o que o RichSender usa do Service.
type richWriter interface {
	Post(ctx context.Context, n NewMessage) (*Message, error)
	Edit(ctx context.Context, e MessageEdit) (*Message, error)
	deleteOwn(ctx context.Context, room Room, messageID, authorID string) error
}

func NewRichSender(messages *Service, access *ForwardRooms, images ImageProxy) *RichSender {
	return &RichSender{messages: messages, access: access, images: images}
}

// RichPost é uma mensagem de bot ou webhook. Embeds e Components já validados
// (richmessage.ParseEmbeds e ParseComponents).
type RichPost struct {
	Room          Room
	AuthorID      string
	Content       string
	Embeds        []richmessage.Embed
	Components    []richmessage.Row
	ReplyToID     *string
	AttachmentIDs []string
	// Images: cópias que quem chama já guardou (endereço -> cópia).
	Images map[string]string
	// Mentions: quem o texto pode avisar. O valor zero não avisa ninguém; o padrão
	// da API é richmessage.DefaultMentions().
	Mentions richmessage.Mentions
	// MentionRoleIDs: com Mentions.Roles, só estes cargos (vazio = qualquer um que
	// esteja no texto). É para quem junta ao texto o que veio de outra pessoa.
	MentionRoleIDs []string
	// MentionAs: de quem é a permissão de @all e de cargo ("" = do autor).
	MentionAs string
	// Persona: nome e foto só desta mensagem (webhook).
	Persona Persona
	// Interaction: a resposta de um comando mostra quem o usou.
	Interaction *Interaction
	// NoSlowmode: não passa pelo modo lento (webhook e resposta a comando, que têm
	// o próprio limite).
	NoSlowmode bool
	// Trusted: quem chama já decidiu que o autor pode escrever aqui. É o caso do
	// webhook (o token é a autorização) e de quem não é membro do servidor.
	Trusted bool
}

// Publish grava e publica a mensagem.
func (s *RichSender) Publish(ctx context.Context, p RichPost) (*Message, error) {
	if !p.Trusted {
		if err := s.access.CanSend(ctx, p.Room, p.AuthorID, len(p.AttachmentIDs) > 0); err != nil {
			return nil, err
		}
	}
	return s.messages.Post(ctx, NewMessage{
		Room: p.Room, AuthorID: p.AuthorID, Content: p.Content, ReplyToID: p.ReplyToID, AttachmentIDs: p.AttachmentIDs,
		NoSlowmode: p.NoSlowmode, MentionRoleIDs: p.MentionRoleIDs,
		RichContent: RichContent{
			Embeds: p.Embeds, Components: p.Components, Images: p.Images, Persona: p.Persona,
			Interaction: p.Interaction, Mentions: &p.Mentions, MentionAs: p.MentionAs,
		},
	})
}

// RichEdit é a edição de uma mensagem do bot ou do webhook. O que é nil fica como
// está; lista vazia tira. Editar nunca avisa ninguém.
type RichEdit struct {
	Room       Room
	MessageID  string
	AuthorID   string
	Content    *string
	Embeds     *[]richmessage.Embed
	Components *[]richmessage.Row
	Images     map[string]string
	Mentions   *richmessage.Mentions
	// Trusted: como em RichPost.
	Trusted bool
}

// Edit troca a mensagem e avisa a sala.
func (s *RichSender) Edit(ctx context.Context, e RichEdit) (*Message, error) {
	if !e.Trusted {
		if err := s.access.CanSend(ctx, e.Room, e.AuthorID, false); err != nil {
			return nil, err
		}
	}
	return s.messages.Edit(ctx, MessageEdit{
		Room: e.Room, MessageID: e.MessageID, AuthorID: e.AuthorID,
		Content: e.Content, Embeds: e.Embeds, Components: e.Components, Images: e.Images, Mentions: e.Mentions,
	})
}

// Delete apaga uma mensagem do próprio autor, no canal ou na DM, e avisa a sala. A de outro
// autor, ou de outra sala, é ErrMessageNotFound.
func (s *RichSender) Delete(ctx context.Context, room Room, messageID, authorID string) error {
	return s.messages.deleteOwn(ctx, room, messageID, authorID)
}

// LocalizeEmbeds devolve os embeds com as imagens de fora já trocadas pelas
// cópias, para quem mostra um embed sem gravar mensagem (a resposta efêmera). As
// cópias que nenhuma mensagem usa somem em algumas horas. ownerID é de quem é o
// espaço: o servidor ou, numa DM, o bot.
func (s *RichSender) LocalizeEmbeds(ctx context.Context, ownerID string, embeds []richmessage.Embed) []richmessage.Embed {
	return richSupport{images: s.images}.localize(ctx, ownerID, RichContent{Embeds: embeds}).Embeds
}
