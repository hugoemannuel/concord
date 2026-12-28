// Package botrules é o bot sem código: regras "quando isto acontecer, faça
// aquilo" que o próprio servidor roda. O modelo e a leitura estão em model.go e
// parse*.go; as variáveis dos textos, em template.go e vars.go; o motor, que ouve
// o barramento e responde às interações, em engine.go, run.go e actions.go; a
// agenda, em schedule.go e scheduler.go (ADR 0131).
//
// O motor age sempre com as permissões do bot, nunca com as de quem escreveu a
// regra, e nenhum bot ou webhook dispara regra.
package botrules

import (
	"errors"
	"time"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/richmessage"
)

const (
	MaxRules   = 50
	MaxActions = 5
	// MaxSchedules: regras de horário por bot (a agenda é uma só para todos).
	MaxSchedules = 10
	// MaxCooldown e MaxEveryMinutes: um dia e uma semana.
	MaxCooldown     = 24 * 60 * 60
	MinEveryMinutes = 5
	MaxEveryMinutes = 7 * 24 * 60

	maxName       = 80
	maxContent    = 4000
	maxMatchText  = 200
	maxChoices    = 25
	maxTargets    = 50
	maxCustomID   = 100
	maxRulesBytes = 128 << 10
)

// Gatilhos (contrato público, como o resto dos nomes deste arquivo).
const (
	OnCommand     = "command"
	OnMessage     = "message"
	OnMention     = "mention"
	OnMemberJoin  = "member_join"
	OnMemberLeave = "member_leave"
	OnReaction    = "reaction"
	OnButton      = "button"
	OnSchedule    = "schedule"
)

var triggerTypes = []string{OnCommand, OnMessage, OnMention, OnMemberJoin, OnMemberLeave, OnReaction, OnButton, OnSchedule}

// Como o texto de message é comparado.
const (
	MatchContains   = "contains"
	MatchEquals     = "equals"
	MatchStartsWith = "starts_with"
)

var matchKinds = []string{MatchContains, MatchEquals, MatchStartsWith}

// Ações.
const (
	DoReply         = "reply"
	DoSendMessage   = "send_message"
	DoDM            = "dm"
	DoReact         = "react"
	DoAddRole       = "add_role"
	DoRemoveRole    = "remove_role"
	DoToggleRole    = "toggle_role"
	DoDeleteMessage = "delete_message"
	DoRandomReply   = "random_reply"
	DoOpenTicket    = "open_ticket"
	DoCloseTicket   = "close_ticket"
)

var actionTypes = []string{
	DoReply, DoSendMessage, DoDM, DoReact, DoAddRole, DoRemoveRole, DoToggleRole, DoDeleteMessage, DoRandomReply, DoOpenTicket, DoCloseTicket,
}

// Rule é uma regra como a API a mostra e recebe.
type Rule struct {
	ID         string     `json:"id,omitempty"`
	Name       string     `json:"name"`
	Enabled    bool       `json:"enabled"`
	Trigger    Trigger    `json:"trigger"`
	Conditions Conditions `json:"conditions"`
	Actions    []Action   `json:"actions"`
	// Status: só leitura.
	Status *Status `json:"status,omitempty"`
}

// Trigger é o que dispara a regra; cada tipo usa só os campos dele.
type Trigger struct {
	Type string `json:"type"`

	Name        string              `json:"name,omitempty"`
	Description string              `json:"description,omitempty"`
	Options     []botcommand.Option `json:"options,omitempty"`

	Match string `json:"match,omitempty"`
	Text  string `json:"text,omitempty"`

	Emoji     string `json:"emoji,omitempty"`
	MessageID string `json:"message_id,omitempty"`

	CustomID string `json:"custom_id,omitempty"`

	EveryMinutes int    `json:"every_minutes,omitempty"`
	DailyAt      string `json:"daily_at,omitempty"`
	// Weekdays: 0 = domingo a 6 = sábado; vazio = todo dia. Só com DailyAt.
	Weekdays []int `json:"weekdays,omitempty"`
}

// Conditions limita onde e para quem vale (vazio = todos).
type Conditions struct {
	ChannelIDs []string `json:"channel_ids"`
	RoleIDs    []string `json:"role_ids"`
	// ManagersOnly: só quem tem Gerenciar servidor. Vale em qualquer servidor, sem
	// depender do id de um cargo.
	ManagersOnly bool `json:"managers_only,omitempty"`
	// CooldownSeconds: a espera entre um uso e outro da regra no mesmo servidor.
	CooldownSeconds int `json:"cooldown_seconds"`
}

// Action é uma coisa que o bot faz; cada tipo usa só os campos dele.
type Action struct {
	Type       string              `json:"type"`
	ChannelID  string              `json:"channel_id,omitempty"`
	Content    string              `json:"content,omitempty"`
	Embeds     []richmessage.Embed `json:"embeds,omitempty"`
	Components []richmessage.Row   `json:"components,omitempty"`
	Ephemeral  bool                `json:"ephemeral,omitempty"`
	Emoji      string              `json:"emoji,omitempty"`
	RoleID     string              `json:"role_id,omitempty"`
	Options    []string            `json:"options,omitempty"`
	// RoleIDs: quem atende o ticket. Vazio: os cargos que moderam o servidor.
	RoleIDs []string `json:"role_ids,omitempty"`
}

// answers: é a resposta a quem disparou.
func (a Action) answers() bool { return a.Type == DoReply || a.Type == DoRandomReply }

// Status é como a regra tem se saído.
type Status struct {
	LastRunAt *time.Time `json:"last_run_at"`
	// LastError: por que ela parou no meio da última vez; nulo se deu certo.
	LastError   *string    `json:"last_error"`
	LastErrorAt *time.Time `json:"last_error_at"`
}

var (
	// ErrBotGone: o bot foi apagado enquanto a regra era salva.
	ErrBotGone = errors.New("bot não encontrado")
	// ErrSuspended: o bot ou o dono dele está suspenso.
	ErrSuspended = errors.New("Este bot está suspenso.")
	// ErrNotThere: quem testa ou o bot não está no servidor escolhido.
	ErrNotThere = errors.New("O bot e você precisam estar no servidor escolhido.")
)
