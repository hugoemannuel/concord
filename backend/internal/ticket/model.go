// Package ticket cuida dos canais de atendimento que um bot abre a pedido de alguém:
// um canal privado para a pessoa e a equipe, que some quando é fechado (ADR 0154). Quem
// decide quando abrir e o que escrever nele é o bot (botrules).
//
// Tudo é feito com as permissões do bot: ele precisa de Ver canais, Enviar mensagens,
// Gerenciar canais e Gerenciar cargos, como qualquer membro que cria um canal, escolhe quem
// entra e escreve nele.
package ticket

import (
	"errors"

	"gin-quickstart/backend/internal/permission"
)

const (
	// MaxOpen: tickets abertos ao mesmo tempo por bot e servidor.
	MaxOpen = 100
	// perHour: tickets que a mesma pessoa abre por hora em cada bot e servidor.
	perHour = 5
	// maxTeam: cargos da equipe que entram num ticket.
	maxTeam = 20
	// namePrefix: o canal se chama "ticket-" mais o @ de quem abriu.
	namePrefix = "ticket-"
)

const (
	// needed: o que o bot precisa ter no servidor.
	needed = permission.ViewChannel | permission.SendMessages | permission.ManageChannels | permission.ManageRoles
	// access: o que a pessoa e a equipe fazem no ticket (o que o bot também pode).
	access = permission.ViewChannel | permission.SendMessages | permission.ReadHistory | permission.AttachFiles | permission.AddReactions
	// moderates: quem é a equipe quando ninguém disse quais cargos atendem.
	moderates = permission.Administrator | permission.ManageChannels | permission.ManageMessages
)

var (
	ErrMissingPermissions = errors.New("faltam ao bot permissões para abrir ou fechar tickets")
	ErrTooMany            = errors.New("há tickets demais abertos neste servidor")
	// ErrTooFast: a mesma pessoa abriu tickets demais em pouco tempo.
	ErrTooFast = errors.New("tickets demais em pouco tempo")
	// ErrBusy: o mesmo pedido já está sendo atendido (clique dobrado).
	ErrBusy = errors.New("o ticket já está sendo aberto")
	// ErrNotTicket: o canal não é um ticket aberto por este bot.
	ErrNotTicket = errors.New("este canal não é um ticket deste bot")
)

// AlreadyOpenError: a pessoa já tem um ticket aberto com este bot neste servidor.
type AlreadyOpenError struct{ Channel string }

func (e *AlreadyOpenError) Error() string { return "a pessoa já tem o ticket " + e.Channel }

// Request é o pedido de um ticket novo.
type Request struct {
	BotID, ServerID string
	// FromChannelID: onde está o botão ou o comando. O ticket nasce na mesma categoria.
	FromChannelID      string
	OpenerID, Username string
	// RoleIDs: quem atende. Vazio, ou só com cargo que não existe aqui: quem modera.
	RoleIDs []string
}

// Opened é o ticket que nasceu.
type Opened struct {
	ChannelID, Name string
	// Team: os cargos que atendem, do mais alto para o mais baixo.
	Team []permission.Role
}
