package level

import (
	"strings"
	"time"
	"unicode/utf8"
)

const (
	// ChatXPBase é o XP base ganho por mensagem elegível em conversa ativa.
	ChatXPBase int64 = 5
	// ChatCooldown é o intervalo mínimo entre dois ganhos de XP de chat da mesma pessoa.
	ChatCooldown = 30 * time.Second
	// ChatDailyBaseCap é o limite diário de XP base pelo chat (fuso de Brasília).
	ChatDailyBaseCap int64 = 300
	// ChatActiveWindow é por quanto tempo uma sala continua em conversa ativa
	// depois que outra conta real falou ali.
	ChatActiveWindow = 30 * time.Minute
	// ChatOpenerWindow é o prazo para outra conta real responder à abertura de
	// uma sala parada e destravar também o XP de quem puxou assunto.
	ChatOpenerWindow = 15 * time.Minute
	// ChatMinTextRunes é o tamanho mínimo de texto puro quando não há mídia.
	ChatMinTextRunes = 3
)

var brasiliaZone = time.FixedZone("BRT", -3*3600)

// ChatMessage é o recorte de uma mensagem necessário para avaliar XP de chat.
type ChatMessage struct {
	AuthorID       string
	IsBot          bool
	IsSystem       bool
	Content        string
	HasMedia       bool
	ChannelID      string
	ConversationID string
}

// ChatXPEvent vai para o autor da mensagem quando ele ganha XP no chat, para o
// cliente mostrar o feedback discreto ("+5 XP") na sala certa.
type ChatXPEvent struct {
	XP             int64  `json:"xp"`
	BaseXP         int64  `json:"base_xp"`
	ChannelID      string `json:"channel_id,omitempty"`
	ConversationID string `json:"conversation_id,omitempty"`
	DailyXP        int64  `json:"daily_xp"`
	DailyCap       int64  `json:"daily_cap"`
}

func chatRoomKey(channelID, conversationID string) string {
	if channelID != "" {
		return "channel:" + channelID
	}
	if conversationID != "" {
		return "conversation:" + conversationID
	}
	return ""
}

func normalizeChatContent(s string) string {
	return strings.ToLower(strings.Join(strings.Fields(s), " "))
}

func isEligibleChatMessage(msg ChatMessage) bool {
	if msg.IsBot || msg.IsSystem || msg.AuthorID == "" {
		return false
	}
	if chatRoomKey(msg.ChannelID, msg.ConversationID) == "" {
		return false
	}
	trimmed := strings.TrimSpace(msg.Content)
	if strings.HasPrefix(trimmed, "/") {
		return false
	}
	if msg.HasMedia {
		return true
	}
	return utf8.RuneCountInString(trimmed) >= ChatMinTextRunes
}

func scaleChatXP(base int64, percent int) int64 {
	if base <= 0 {
		return 0
	}
	if percent <= 0 {
		percent = 100
	}
	return (base*int64(percent) + 50) / 100
}

func brasiliaDay(now time.Time) string {
	return now.In(brasiliaZone).Format("2006-01-02")
}
