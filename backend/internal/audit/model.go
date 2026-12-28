// Package audit é o registro de auditoria de cada servidor, como no Discord:
// quem fez cada ação de moderação ou administração, em quem/onde, quando e o
// que mudou. Os domínios gravam pelo Recorder (cada um declara a interface
// pequena que usa); a leitura exige VIEW_AUDIT_LOG (o dono e o Administrador
// têm). Ver docs/adr/0036-registro-de-auditoria.md.
package audit

import "time"

// Action identifica a ação. O valor vai para o banco e para a API (o app tem
// a mesma lista em features/servers/lib/auditLog.ts): não renomear.
type Action string

const (
	ServerUpdate Action = "server.update"
	BotAdd       Action = "bot.add"
	BotRemove    Action = "bot.remove"

	InviteCreate Action = "invite.create"
	InviteReset  Action = "invite.reset"
	// Link próprio e convite com validade (docs/adr/0114).
	InviteName        Action = "invite.name"
	InviteLinkCreate  Action = "invite.link.create"
	InviteLinkDelete  Action = "invite.link.delete"
	GuestInviteCreate Action = "guest_invite.create"
	GuestInviteDelete Action = "guest_invite.delete"
	GuestRemove       Action = "guest.remove"

	ChannelCreate          Action = "channel.create"
	ChannelUpdate          Action = "channel.update"
	ChannelDelete          Action = "channel.delete"
	ChannelReorder         Action = "channel.reorder"
	ChannelOverwriteUpdate Action = "channel.overwrite.update"
	ChannelOverwriteDelete Action = "channel.overwrite.delete"
	ChannelSync            Action = "channel.sync"

	CategoryCreate Action = "category.create"
	CategoryUpdate Action = "category.update"
	CategoryDelete Action = "category.delete"

	RoleCreate       Action = "role.create"
	RoleUpdate       Action = "role.update"
	RoleDelete       Action = "role.delete"
	RoleReorder      Action = "role.reorder"
	MemberRoleAdd    Action = "member.role.add"
	MemberRoleRemove Action = "member.role.remove"

	MemberJoin     Action = "member.join"
	MemberLeave    Action = "member.leave"
	MemberKick     Action = "member.kick"
	MemberBan      Action = "member.ban"
	MemberUnban    Action = "member.unban"
	MemberNickname Action = "member.nickname"

	VoiceMute       Action = "voice.mute"
	VoiceDeafen     Action = "voice.deafen"
	VoiceMove       Action = "voice.move"
	VoiceDisconnect Action = "voice.disconnect"
	// Castigo nas calls (docs/adr/0063-castigo-na-call.md).
	VoiceCastigo     Action = "voice.castigo"
	VoiceCastigoLift Action = "voice.castigo.lift"

	MessageDelete Action = "message.delete"
	MessagePin    Action = "message.pin"
	MessageUnpin  Action = "message.unpin"
	// MessagePurge: a pessoa apagou as próprias mensagens em lote (docs/adr/0095).
	MessagePurge Action = "message.purge"

	EmojiCreate   Action = "emoji.create"
	EmojiUpdate   Action = "emoji.update"
	EmojiDelete   Action = "emoji.delete"
	StickerCreate Action = "sticker.create"
	StickerUpdate Action = "sticker.update"
	StickerDelete Action = "sticker.delete"
	SoundCreate   Action = "sound.create"
	SoundUpdate   Action = "sound.update"
	SoundDelete   Action = "sound.delete"

	EventCreate Action = "event.create"
	EventUpdate Action = "event.update"
	EventDelete Action = "event.delete"
	EventAccess Action = "event.access"

	// BoasVindasUpdate: a apresentação de quem entra mudou (docs/adr/0119).
	BoasVindasUpdate Action = "boasvindas.update"

	// Webhooks do canal; token: o endereço foi trocado.
	WebhookCreate Action = "webhook.create"
	WebhookUpdate Action = "webhook.update"
	WebhookToken  Action = "webhook.token"
	WebhookDelete Action = "webhook.delete"

	// Pedido de entrada pelo rank: quem aceitou ou recusou (internal/joinrequest).
	JoinRequestApprove Action = "join_request.approve"
	JoinRequestDecline Action = "join_request.decline"

	ReportResolve Action = "report.resolve"
	ReportDismiss Action = "report.dismiss"
)

// Actions: todas as ações conhecidas (o filtro só aceita estas).
var Actions = []Action{
	ServerUpdate, BotAdd, BotRemove,
	InviteCreate, InviteReset, InviteName, InviteLinkCreate, InviteLinkDelete, GuestInviteCreate, GuestInviteDelete, GuestRemove,
	ChannelCreate, ChannelUpdate, ChannelDelete, ChannelReorder, ChannelOverwriteUpdate, ChannelOverwriteDelete, ChannelSync,
	CategoryCreate, CategoryUpdate, CategoryDelete,
	RoleCreate, RoleUpdate, RoleDelete, RoleReorder, MemberRoleAdd, MemberRoleRemove,
	MemberJoin, MemberLeave, MemberKick, MemberBan, MemberUnban, MemberNickname,
	JoinRequestApprove, JoinRequestDecline,
	VoiceMute, VoiceDeafen, VoiceMove, VoiceDisconnect, VoiceCastigo, VoiceCastigoLift,
	MessageDelete, MessagePin, MessageUnpin, MessagePurge,
	EmojiCreate, EmojiUpdate, EmojiDelete, StickerCreate, StickerUpdate, StickerDelete, SoundCreate, SoundUpdate, SoundDelete,
	EventCreate, EventUpdate, EventDelete, EventAccess,
	BoasVindasUpdate,
	WebhookCreate, WebhookUpdate, WebhookToken, WebhookDelete,
	ReportResolve, ReportDismiss,
}

// Tipos de alvo. Membro, canal e cargo sem nome têm o nome resolvido na
// gravação; o de membro é relido na consulta (fica o nome atual).
const (
	TargetServer   = "server"
	TargetMember   = "member"
	TargetChannel  = "channel"
	TargetCategory = "category"
	TargetRole     = "role"
	TargetInvite   = "invite"
	TargetEmoji    = "emoji"
	TargetSticker  = "sticker"
	TargetSound    = "sound"
	TargetEvent    = "event"
	TargetReport   = "report"
	TargetWebhook  = "webhook"
)

// Change é um campo que mudou: antes e depois (nil onde não se aplica).
type Change struct {
	Field  string `json:"field"`
	Before any    `json:"before,omitempty"`
	After  any    `json:"after,omitempty"`
}

// Event é o que um domínio manda gravar. ActorID vazio = o sistema.
type Event struct {
	ServerID   string
	ActorID    string
	Action     Action
	TargetType string
	TargetID   string
	// TargetName vazio: resolvido na gravação para membro, canal e cargo.
	TargetName string
	// ChannelID: onde aconteceu (mensagem, voz, permissão de canal); o nome
	// é resolvido na gravação.
	ChannelID string
	Changes   []Change
	Reason    string
}

// Entry é uma linha do registro como a API devolve.
type Entry struct {
	ID          int64     `json:"id"`
	Action      Action    `json:"action"`
	CreatedAt   time.Time `json:"created_at"`
	ActorID     string    `json:"actor_id"`
	ActorName   string    `json:"actor_name"`
	ActorAvatar *string   `json:"actor_avatar_url"`
	TargetType  string    `json:"target_type"`
	TargetID    string    `json:"target_id"`
	TargetName  string    `json:"target_name"`
	ChannelID   string    `json:"channel_id"`
	ChannelName string    `json:"channel_name"`
	Changes     []Change  `json:"changes"`
	Reason      string    `json:"reason"`
}

// Filter: ActorID e Action vazios não filtram; Before 0 começa do mais recente.
type Filter struct {
	ActorID string
	Action  Action
	Before  int64
	Limit   int
}

// Page é uma página do registro; NextBefore (nil na última) pede a próxima.
type Page struct {
	Entries    []Entry `json:"entries"`
	NextBefore *int64  `json:"next_before"`
}
