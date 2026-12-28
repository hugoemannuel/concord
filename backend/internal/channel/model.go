package channel

import (
	"time"

	"gin-quickstart/backend/internal/permission"
)

const (
	TypeText  = "text"
	TypeVoice = "voice"
	// TypeForum: canal cuja tela é a lista de posts; TypeTopic: canal filho de um
	// canal de texto ou de um fórum (post). Ver docs/adr/0115.
	TypeForum = "forum"
	TypeTopic = "topic"

	// SystemChannelName: nome com que nasce o canal de sistema do Maestro.
	SystemChannelName = "musica"
	// NoticesChannelName: nome com que nasce o canal de sistema de avisos e boas-vindas.
	NoticesChannelName = "avisos"

	// SystemKindMaestro e SystemKindNotices: o tipo (channels.system_kind) que
	// identifica cada canal de sistema; o nome não decide nada (ADR 0059).
	SystemKindMaestro = "maestro"
	SystemKindNotices = "notices"
)

type Channel struct {
	ID       string `json:"id"`
	ServerID string `json:"server_id"`
	Name     string `json:"name"`
	Type     string `json:"type"`
	Position int    `json:"position"`
	// ParentID: canal onde o tópico está; nil em canal comum.
	ParentID *string `json:"parent_id,omitempty"`
	// CategoryID: destino opcional da criação; a organização é lida na API de categorias.
	CategoryID *string `json:"category_id,omitempty"`
	// IsSystem: canal de sistema ("musica", "avisos" e os de alerta); não pode ser
	// editado, só movido. Quais podem ser apagados: ver removable.
	IsSystem bool `json:"is_system"`
	// SystemKind: qual canal de sistema é ("maestro" ou "notices"); null nos demais.
	SystemKind *string `json:"system_kind"`
	// Managed: canal de uma sala de evento. Só o evento o cria e o apaga; o app não o edita.
	Managed bool `json:"managed"`
	// SlowmodeSeconds: modo lento, intervalo mínimo entre as mensagens de cada
	// membro (0 = desligado). Ver slowmode.go.
	SlowmodeSeconds int `json:"slowmode_seconds"`
	// DisappearingSeconds: prazo das mensagens temporárias do canal (nil = desativado).
	// Ver disappearing.go.
	DisappearingSeconds *int `json:"disappearing_seconds"`
	// AllowViewOnce: se o canal aceita mensagens de visualização única.
	AllowViewOnce bool `json:"allow_view_once"`
	// UserLimit: máximo de pessoas no canal de voz (0 = sem limite). Ver user_limit.go.
	UserLimit int `json:"user_limit"`
	// AgeRestricted: canal 18+. Fica na lista, mas só abre para quem confirmou a idade.
	AgeRestricted bool      `json:"age_restricted"`
	CreatedBy     string    `json:"created_by"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
	// Overwrites: sobrescritas de permissão do canal (canal privado = deny de
	// VIEW_CHANNEL no @everyone). Preenchido a partir do snapshot de permissões.
	Overwrites []permission.Overwrite `json:"overwrites"`
}

type CreateEvent struct {
	ServerID string  `json:"server_id"`
	Channel  Channel `json:"channel"`
}

type DeleteEvent struct {
	ServerID  string `json:"server_id"`
	ChannelID string `json:"channel_id"`
	// Viewers: quem via o canal antes de ele sumir (nil = avisar todos).
	Viewers func(userID string) bool `json:"-"`
}

// ReorderEvent: nova ordem dos canais de um tipo (texto ou voz) do servidor.
// RequestID é o que o cliente mandou no pedido: ele reconhece o próprio eco.
type ReorderEvent struct {
	ServerID   string   `json:"server_id"`
	Type       string   `json:"type"`
	ChannelIDs []string `json:"channel_ids"`
	RequestID  string   `json:"request_id,omitempty"`
}

// removable: canal comum, #avisos ou #musica (ADR 0141). Os outros de sistema
// são os de alerta (ADR 0071): o boot os recria, então apagar não adiantaria.
func (ch *Channel) removable() bool {
	if !ch.IsSystem {
		return true
	}
	return ch.SystemKind != nil && (*ch.SystemKind == SystemKindMaestro || *ch.SystemKind == SystemKindNotices)
}

// systemChannel: o canal de sistema (#musica ou #avisos) que nasce com o servidor.
func systemChannel(serverID, name, kind, createdBy string) *Channel {
	return &Channel{ServerID: serverID, Name: name, Type: TypeText, CreatedBy: createdBy, IsSystem: true, SystemKind: &kind}
}
