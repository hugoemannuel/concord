// Package botevent é o barramento de eventos dos bots: o que acontece no app vira
// um evento num formato público, e cada bot recebe só o que veria no app. Quem
// publica nunca espera; quem consome devagar perde evento, e isso é contado.
// Alimenta o gateway WebSocket, as chamadas HTTP e o motor sem código.
package botevent

import (
	"encoding/json"
	"log"
	"sync"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
)

// Tipos de evento (contrato público: não renomear).
const (
	MessageCreate  = "message.create"
	MessageUpdate  = "message.update"
	MessageDelete  = "message.delete"
	ReactionAdd    = "reaction.add"
	ReactionRemove = "reaction.remove"
	MemberJoin     = "member.join"
	MemberLeave    = "member.leave"
	MemberUpdate   = "member.update"
	ChannelCreate  = "channel.create"
	ChannelUpdate  = "channel.update"
	ChannelDelete  = "channel.delete"
	RoleCreate     = "role.create"
	RoleUpdate     = "role.update"
	RoleDelete     = "role.delete"
	ServerJoin     = "server.join"
	ServerLeave    = "server.leave"
	ServerUpdate   = "server.update"
	Interaction    = "interaction.create"
)

// Event é um evento como um bot o recebe. Payload é um dos tipos deste arquivo;
// JSON devolve o mesmo, já codificado (uma vez só, mesmo indo para vários bots).
type Event struct {
	Type           string
	ServerID       string
	ChannelID      string
	ConversationID string
	// Addressed: a mensagem fala com este bot (menção, resposta a ele ou DM).
	Addressed bool
	Payload   any
	encoded   *encoded
}

type encoded struct {
	once sync.Once
	data json.RawMessage
}

// NewEvent monta um evento avulso (ex.: a interação, que vai a um bot só).
func NewEvent(typ string, payload any) Event {
	return Event{Type: typ, Payload: payload, encoded: &encoded{}}
}

// JSON é o "data" do evento.
func (e Event) JSON() json.RawMessage {
	if e.encoded == nil {
		return marshal(e.Type, e.Payload)
	}
	e.encoded.once.Do(func() { e.encoded.data = marshal(e.Type, e.Payload) })
	return e.encoded.data
}

func marshal(typ string, payload any) json.RawMessage {
	data, err := json.Marshal(payload)
	if err != nil {
		log.Printf("[botevent] codificar %s: %v", typ, err)
		return json.RawMessage("null")
	}
	return data
}

// Os objetos (mensagem, membro, canal, cargo, servidor) são os mesmos da API.

// MessageData é o data de message.create e message.update. Num tópico,
// channel_id é o do tópico e parent_id, o do canal dele.
type MessageData struct {
	ServerID       string          `json:"server_id,omitempty"`
	ChannelID      string          `json:"channel_id,omitempty"`
	ConversationID string          `json:"conversation_id,omitempty"`
	ParentID       string          `json:"parent_id,omitempty"`
	Message        message.Message `json:"message"`
}

type MessageDeleteData struct {
	ServerID       string `json:"server_id,omitempty"`
	ChannelID      string `json:"channel_id,omitempty"`
	ConversationID string `json:"conversation_id,omitempty"`
	MessageID      string `json:"message_id"`
}

type ReactionData struct {
	ServerID       string `json:"server_id,omitempty"`
	ChannelID      string `json:"channel_id,omitempty"`
	ConversationID string `json:"conversation_id,omitempty"`
	MessageID      string `json:"message_id"`
	UserID         string `json:"user_id"`
	Emoji          string `json:"emoji"`
}

// MemberData é o data de member.join e member.update.
type MemberData struct {
	ServerID string              `json:"server_id"`
	Member   server.ServerMember `json:"member"`
}

type MemberLeaveData struct {
	ServerID string `json:"server_id"`
	UserID   string `json:"user_id"`
}

// ChannelData é o data de channel.create e channel.update.
type ChannelData struct {
	ServerID string          `json:"server_id"`
	Channel  channel.Channel `json:"channel"`
}

type ChannelDeleteData struct {
	ServerID  string `json:"server_id"`
	ChannelID string `json:"channel_id"`
}

// RoleData é o data de role.create e role.update.
type RoleData struct {
	ServerID string    `json:"server_id"`
	Role     role.Role `json:"role"`
}

type RoleDeleteData struct {
	ServerID string `json:"server_id"`
	RoleID   string `json:"role_id"`
}

// ServerData é o data de server.join (o bot entrou) e server.update.
type ServerData struct {
	ServerID string        `json:"server_id"`
	Server   server.Server `json:"server"`
}

// ServerLeaveData: o bot saiu, foi tirado ou o servidor acabou.
type ServerLeaveData struct {
	ServerID string `json:"server_id"`
}
