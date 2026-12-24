package message

import (
	"time"

	"gin-quickstart/backend/internal/namestyle"
)

type Author struct {
	ID          string          `json:"id"`
	Username    string          `json:"username"`
	DisplayName string          `json:"display_name"`
	AvatarURL   *string         `json:"avatar_url,omitempty"`
	NameStyle   namestyle.Style `json:"name_style"`
	// AvatarDecorationURL: a moldura do avatar (#482).
	AvatarDecorationURL *string `json:"avatar_decoration_url,omitempty"`
	// IsBot: bot ou webhook (o selo ao lado do nome).
	IsBot bool `json:"is_bot,omitempty"`
}

type ReplyPreview struct {
	ID       string  `json:"id"`
	AuthorID string  `json:"author_id"`
	Author   *Author `json:"author,omitempty"`
	Content  string  `json:"content"`
	// Fleeting: a mensagem citada é temporária (num canal) ou de visualização
	// única. O texto dela não vai a bot (bot_caller.go e botevent).
	Fleeting bool `json:"-"`
}

type ReactionSummary struct {
	Emoji   string   `json:"emoji"`
	Count   int      `json:"count"`
	UserIDs []string `json:"user_ids"`
	// Quem, dentre user_ids, mandou como super reação (ADR 0113). Só vai quando
	// há alguém: o app antigo ignora e vê a reação como normal.
	SuperUserIDs []string `json:"super_user_ids,omitempty"`
}

type ReactionRow struct {
	MessageID string
	UserID    string
	Emoji     string
	Super     bool
}

// ReactionInput: a reação pedida. Super nil (app antigo) não mexe na forma da
// reação que já existe: sem o campo, uma super não vira normal por acidente.
type ReactionInput struct {
	Emoji string `json:"emoji"`
	Super *bool  `json:"super"`
}

func (in ReactionInput) isSuper() bool { return in.Super != nil && *in.Super }

type Message struct {
	ID             string            `json:"id"`
	AuthorID       string            `json:"author_id"`
	Author         *Author           `json:"author,omitempty"`
	ChannelID      *string           `json:"channel_id,omitempty"`
	ConversationID *string           `json:"conversation_id,omitempty"`
	ReplyToID      *string           `json:"reply_to_id,omitempty"`
	ReplyTo        *ReplyPreview     `json:"reply_to,omitempty"`
	Reactions      []ReactionSummary `json:"reactions,omitempty"`
	Content        string            `json:"content"`
	// Mensagem do próprio servidor (ex.: "birthday"); nil = mensagem comum.
	SystemKind *string `json:"system_kind,omitempty"`
	// "all"/"here" quando a mensagem pinga o canal (só dono/moderador, com
	// anti-spam); nil = não pinga ninguém, mesmo com "@all" no texto.
	MentionEveryone *string `json:"mention_everyone"`
	// Cargos que a mensagem pinga, com o handle escrito no texto (ADR 0065);
	// nil = nenhum, mesmo com "@cargo" no texto.
	MentionRoles []RoleMention   `json:"mention_roles"`
	Poll         *Poll           `json:"poll,omitempty"`
	Attachments  []Attachment    `json:"attachments,omitempty"`
	StickerID    *string         `json:"sticker_id,omitempty"`
	Sticker      *StickerPreview `json:"sticker,omitempty"`
	// Figurinha apagada na origem: o nome, para mostrar :nome: (ADR 0054).
	DeletedStickerName *string      `json:"deleted_sticker_name,omitempty"`
	GifURL             *string      `json:"gif_url,omitempty"`
	GifMetadata        *GifMetadata `json:"gif_metadata,omitempty"`
	// Convite para a call de um canal de voz (cartão na DM); nil = mensagem comum.
	CallInvite *CallInvite `json:"call_invite,omitempty"`
	// Mensagem /tts: o app de quem está em call lê o texto em voz (tts.go).
	TTS bool `json:"tts,omitempty"`
	// Canal de voz cuja call ouve a TTS (tts.go); nil em DM e em TTS antiga:
	// ninguém ouve em canal sem ele.
	TTSVoiceChannelID *string   `json:"tts_voice_channel_id,omitempty"`
	CreatedAt         time.Time `json:"created_at"`
	// Quando a mensagem some (conversa com prazo); nil = não expira.
	ExpiresAt *time.Time `json:"expires_at,omitempty"`
	// Mídia de visualização única (view_once.go); nil = mensagem comum.
	ViewOnce *ViewOnceMedia `json:"view_once,omitempty"`
	// Quando o autor editou o texto pela última vez; nil = nunca editada.
	EditedAt *time.Time `json:"edited_at,omitempty"`
	// Quando a mensagem foi fixada no canal; nil = não fixada.
	PinnedAt *time.Time `json:"pinned_at,omitempty"`
	// O autor tirou as prévias de link (suppress_embeds.go): o app não pede cartão.
	EmbedsSuppressed bool `json:"embeds_suppressed,omitempty"`
	// Mensagem encaminhada (forward.go): de onde ela veio; nil = mensagem comum.
	ForwardedFrom *ForwardedFrom `json:"forwarded_from,omitempty"`
	// Tópico aberto a partir desta mensagem (topic_card.go); nil = nenhum.
	Topic *TopicCard `json:"topic,omitempty"`
	// Rich: embeds, botões e autoria de bot e webhook (rich.go).
	Rich
}

type PinnedMessage struct {
	Message
	PinnedBy   *Author   `json:"pinned_by,omitempty"`
	PinnedByID *string   `json:"pinned_by_id,omitempty"`
	PinnedAt   time.Time `json:"pinned_at"`
}

type CreateEvent struct {
	ChannelID      *string  `json:"channel_id,omitempty"`
	ConversationID *string  `json:"conversation_id,omitempty"`
	ServerID       string   `json:"server_id,omitempty"`
	UserIDs        []string `json:"user_ids,omitempty"`
	// AgeRestricted: mensagem de canal 18+; o aviso no app não mostra o texto.
	// O hub preenche ao publicar.
	AgeRestricted bool    `json:"age_restricted,omitempty"`
	Message       Message `json:"message"`
	// Topic: a mensagem é de um tópico (preenchido por topic.WrapMessages); o
	// hub e o push avisam só quem participa.
	Topic *TopicDelivery `json:"-"`
}

// TopicDelivery: a quem a mensagem de um tópico interessa e o que o app precisa
// saber do tópico para mostrá-la.
type TopicDelivery struct {
	ID       string
	ParentID string
	Name     string
	// MemberIDs: quem participa. MentionedIDs: quem um @all, @here ou cargo
	// marcou, participando ou não.
	MemberIDs    []string
	MentionedIDs []string
	// View é o tópico como a API o devolve (topic.Topic).
	View any
}

// UpdateEvent é o message:update (mensagem editada). Vai para as mesmas salas
// do message:create.
type UpdateEvent struct {
	ChannelID      *string  `json:"channel_id,omitempty"`
	ConversationID *string  `json:"conversation_id,omitempty"`
	ServerID       string   `json:"server_id,omitempty"`
	UserIDs        []string `json:"user_ids,omitempty"`
	Message        Message  `json:"message"`
}

type DeleteEvent struct {
	ChannelID      *string  `json:"channel_id,omitempty"`
	ConversationID *string  `json:"conversation_id,omitempty"`
	ServerID       string   `json:"server_id,omitempty"`
	UserIDs        []string `json:"user_ids,omitempty"`
	MessageID      string   `json:"message_id"`
	// Expired: quem apagou foi o prazo da conversa (ExpirySweeper), não alguém;
	// o cliente não mexe nas não lidas.
	Expired bool `json:"expired,omitempty"`
}

type ReactionEvent struct {
	ChannelID      *string `json:"channel_id,omitempty"`
	ConversationID *string `json:"conversation_id,omitempty"`
	MessageID      string  `json:"message_id"`
	UserID         string  `json:"user_id"`
	Emoji          string  `json:"emoji"`
	// Super: posta como super reação. Trocar de forma também sai como
	// message:reaction:add; quem já conta a pessoa só atualiza a forma.
	Super bool `json:"super,omitempty"`
}

type PinEvent struct {
	ChannelID string        `json:"channel_id"`
	ServerID  string        `json:"server_id,omitempty"`
	Message   PinnedMessage `json:"message"`
}

type StickerPreview struct {
	ID          string `json:"id"`
	ServerID    string `json:"server_id"`
	Name        string `json:"name"`
	ContentType string `json:"content_type"`
}

type GifMetadata struct {
	Width      int    `json:"width,omitempty"`
	Height     int    `json:"height,omitempty"`
	PreviewURL string `json:"preview_url,omitempty"`
}

type UnpinEvent struct {
	ChannelID string `json:"channel_id"`
	ServerID  string `json:"server_id,omitempty"`
	MessageID string `json:"message_id"`
}
