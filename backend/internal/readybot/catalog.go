// Package readybot cria os bots prontos da Salinha: nascem uma vez, na conta dona do
// servidor oficial, já na vitrine e instalados no servidor oficial (ADR 0155). Depois
// disso são bots sem código como os outros: quem é dono edita, tira da vitrine ou apaga,
// e o servidor não mexe mais neles.
package readybot

import (
	_ "embed"
	"encoding/json"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/permission"
)

// spec é um bot pronto. key nunca muda: é por ela que se sabe que ele já nasceu.
type spec struct {
	key, name, description, bio, avatarURL, color string
	permissions                                   int64
	rules                                         json.RawMessage
}

//go:embed ticket.json
var ticketRules []byte

var catalog = []spec{{
	key:         "ticket",
	name:        "Ticket",
	description: "Atendimento em canal privado: a pessoa toca num botão e abre um canal que só ela e a equipe veem. Depois de adicionar, use /painel no canal em que o botão vai ficar.",
	bio:         "Use /painel para pôr o botão de abrir ticket num canal.",
	avatarURL:   bot.TicketAvatarURL,
	color:       "#5865f2",
	// Mencionar cargos: é como a equipe fica sabendo do ticket novo.
	permissions: botapp.DefaultPermissions | permission.ManageChannels | permission.ManageRoles | permission.MentionEveryone,
	rules:       ticketRules,
}}
