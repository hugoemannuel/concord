package message

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/richmessage"
)

// Mensagem rica no envio e na edição: imagens de fora, texto de reserva e quem
// pode ser avisado. Quem publica em nome de um bot usa o RichSender.

// RichContent é o que bot e webhook mandam a mais que uma pessoa.
type RichContent struct {
	Embeds     []richmessage.Embed
	Components []richmessage.Row
	// Images: imagens que já estão guardadas (o "attachment://nome" de um envio com
	// arquivo): endereço -> cópia. As outras o servidor baixa.
	Images      map[string]string
	Persona     Persona
	Interaction *Interaction
	// Mentions: quem o texto pode avisar. nil = o autor é uma pessoa, e valem as
	// regras de sempre.
	Mentions *richmessage.Mentions
	// MentionAs: de quem é a permissão de @all e de cargo ("" = do autor). No
	// webhook, que não é membro do servidor, é quem o criou.
	MentionAs string
}

// ImageProxy guarda no servidor as imagens de fora (externalimage.Store).
type ImageProxy interface {
	Localize(ctx context.Context, owner string, urls []string) map[string]string
}

// BotLookup diz quais destes usuários são bots (Repository.BotIDs).
type BotLookup interface {
	BotIDs(ctx context.Context, ids []string) ([]string, error)
}

// richSupport é o que a mensagem rica usa além do resto do Service. Vazio (testes
// de outras regras): sem imagens, e todo autor é uma pessoa.
type richSupport struct {
	images ImageProxy
	bots   BotLookup
}

// SetRichMessages liga as mensagens ricas (no boot).
func (s *Service) SetRichMessages(images ImageProxy, bots BotLookup) {
	s.rich = richSupport{images: images, bots: bots}
}

func (r richSupport) isBot(ctx context.Context, userID string) (bool, error) {
	if r.bots == nil {
		return false, nil
	}
	found, err := r.bots.BotIDs(ctx, []string{userID})
	return len(found) > 0, err
}

// imageOwner: de quem é o espaço das imagens da mensagem: o servidor ou, numa DM, o
// autor.
func (s *Service) imageOwner(ctx context.Context, room Room, authorID string) string {
	if room.ChannelID == "" || s.channelResolver == nil {
		return authorID
	}
	serverID, err := s.channelResolver.ChannelServerID(ctx, room.ChannelID)
	if err != nil || serverID == "" {
		return authorID
	}
	return serverID
}

// localize troca as imagens de fora pelas cópias guardadas no servidor.
func (r richSupport) localize(ctx context.Context, owner string, c RichContent) RichContent {
	copies := map[string]string{}
	var outside []string
	for _, raw := range append(richmessage.ImageURLs(c.Embeds), c.Persona.AvatarURL) {
		if c.Images[raw] != "" {
			copies[raw] = c.Images[raw]
		} else if richmessage.IsWebURL(raw) {
			outside = append(outside, raw)
		}
	}
	if r.images != nil && len(outside) > 0 {
		for raw, proxied := range r.images.Localize(ctx, owner, outside) {
			copies[raw] = proxied
		}
	}
	c.Embeds = richmessage.WithProxies(c.Embeds, copies)
	c.Persona.AvatarURL = copies[c.Persona.AvatarURL]
	return c
}

// rich: o que vai para as colunas da mensagem.
func (c RichContent) rich() Rich {
	return Rich{
		Embeds: c.Embeds, Components: c.Components, Persona: c.Persona, Interaction: c.Interaction,
		SuppressMentions: c.Mentions != nil && !c.Mentions.Users,
	}
}

// withFallback: sem texto do autor, content é a reserva do embed, que não
// menciona ninguém.
func (r Rich) withFallback(content string) (string, Rich) {
	if strings.TrimSpace(content) != "" || len(r.Embeds) == 0 {
		return content, r
	}
	r.ContentIsFallback, r.SuppressMentions = true, true
	return richmessage.Fallback(r.Embeds), r
}

// allowedMassMention: das menções em massa do texto e dos cargos pedidos, o que o
// allowed_mentions deixa passar. Pessoa (Mentions nil) não é filtrada aqui.
func (s *Service) allowedMassMention(ctx context.Context, serverID string, n NewMessage) (kind string, roleIDs []string) {
	kind, roleIDs = DetectEveryoneMention(n.Content), n.MentionRoleIDs
	if n.Mentions == nil {
		return kind, roleIDs
	}
	if !n.Mentions.Everyone {
		kind = ""
	}
	if !n.Mentions.Roles || !strings.Contains(n.Content, "@") {
		return kind, nil
	}
	if len(n.MentionRoleIDs) > 0 {
		return kind, n.MentionRoleIDs
	}
	return kind, s.allRoleIDs(ctx, serverID)
}

// allRoleIDs: bot e webhook escrevem "@cargo" sem mandar o id, então todo cargo do
// servidor é candidato (quem confere se pode e se está no texto é roleMentions).
func (s *Service) allRoleIDs(ctx context.Context, serverID string) []string {
	if s.roles == nil {
		return nil
	}
	snap, err := s.roles.Snapshot(ctx, serverID)
	if err != nil {
		return nil
	}
	roles := make([]permission.Role, 0, len(snap.Roles))
	for _, role := range snap.Roles {
		roles = append(roles, role)
	}
	slices.SortFunc(roles, func(a, b permission.Role) int { return b.Position - a.Position })
	ids := make([]string, len(roles))
	for i, role := range roles {
		ids[i] = role.ID
	}
	return ids
}

// explain traduz os erros de conteúdo para quem escreve um bot: o campo e o que
// corrigir. Para uma pessoa, o erro de sempre.
func explain(err error, content string, isBot bool) error {
	switch {
	case err == nil || !isBot:
		return err
	case errors.Is(err, ErrContentRequired):
		return richmessage.Invalid("content", "escreva um texto ou mande ao menos um embed")
	case errors.Is(err, ErrContentTooLong):
		return richmessage.Invalid("content", fmt.Sprintf("tem %d letras; o máximo é %d", utf8.RuneCountInString(content), MaxMessageLength))
	}
	return err
}
