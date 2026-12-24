package message

import (
	"encoding/json"

	"gin-quickstart/backend/internal/namestyle"
)

// Leitura das linhas de messages (colunas de messageColumns) para Message.

type scannable interface {
	Scan(dest ...any) error
}

type rowScanner interface {
	Next() bool
	Scan(dest ...any) error
}

// populateMedia: a figurinha de um pacote do app não tem servidor (server_id vazio).
func populateMedia(msg *Message, stickerServerID, stickerName, stickerContentType *string, rawGifMeta []byte) {
	if msg.StickerID != nil && stickerName != nil && stickerContentType != nil {
		msg.Sticker = &StickerPreview{
			ID:          *msg.StickerID,
			Name:        *stickerName,
			ContentType: *stickerContentType,
		}
		if stickerServerID != nil {
			msg.Sticker.ServerID = *stickerServerID
		}
	}
	if len(rawGifMeta) > 0 {
		var gm GifMetadata
		if err := json.Unmarshal(rawGifMeta, &gm); err == nil {
			msg.GifMetadata = &gm
		}
	}
}

func scanMessages(rows rowScanner) ([]Message, error) {
	var messages []Message
	for rows.Next() {
		msg, err := scanMessageRow(rows)
		if err != nil {
			return nil, err
		}
		messages = append(messages, msg)
	}

	if messages == nil {
		messages = []Message{}
	}

	return messages, nil
}

// messageRow são as colunas de messageColumns que precisam de tradução.
type messageRow struct {
	msg Message

	replyID, replyAuthorID, replyUsername, replyDisplayName, replyContent *string
	replyAvatarURL, replyDecorationURL                                    *string
	replyStyle                                                            namestyle.Style
	replyIsBot, replyFleeting                                             *bool

	stickerServerID, stickerName, stickerContentType *string

	gifMeta, callInvite, forwarded, mentionRoles []byte
	embeds, components, interaction              []byte
}

// dest: onde cada coluna de messageColumns cai, na ordem.
func (r *messageRow) dest() []any {
	msg := &r.msg
	msg.Author = &Author{}
	return []any{
		&msg.ID,
		&msg.AuthorID,
		&msg.Author.Username,
		&msg.Author.DisplayName,
		&msg.Author.AvatarURL,
		&msg.Author.NameStyle,
		&msg.Author.AvatarDecorationURL,
		&msg.ChannelID,
		&msg.ConversationID,
		&msg.ReplyToID,
		&msg.Content,
		&msg.SystemKind,
		&msg.MentionEveryone,
		&r.mentionRoles,
		&msg.CreatedAt,
		&msg.EditedAt,
		&r.replyID,
		&r.replyAuthorID,
		&r.replyUsername,
		&r.replyDisplayName,
		&r.replyAvatarURL,
		&r.replyStyle,
		&r.replyDecorationURL,
		&r.replyContent,
		&r.replyFleeting,
		&msg.Author.IsBot,
		&r.replyIsBot,
		&msg.WebhookID,
		&r.embeds,
		&r.components,
		&r.interaction,
		&msg.ContentIsFallback,
		&msg.SuppressMentions,
		&msg.StickerID,
		&r.stickerServerID,
		&r.stickerName,
		&r.stickerContentType,
		&msg.DeletedStickerName,
		&msg.GifURL,
		&r.gifMeta,
		&r.forwarded,
		&msg.TTS,
		&msg.TTSVoiceChannelID,
		&r.callInvite,
		&msg.EmbedsSuppressed,
		&msg.ExpiresAt,
	}
}

// message monta a mensagem depois do Scan.
func (r *messageRow) message() Message {
	msg := &r.msg
	msg.Author.ID = msg.AuthorID
	msg.ReplyTo = r.reply()
	populateMedia(msg, r.stickerServerID, r.stickerName, r.stickerContentType, r.gifMeta)
	msg.CallInvite = parseCallInvite(r.callInvite)
	msg.ForwardedFrom = parseForwardedFrom(r.forwarded)
	msg.MentionRoles = parseMentionRoles(r.mentionRoles)
	msg.Rich.parse(r.embeds, r.components, r.interaction)
	return *msg
}

// reply: a prévia da mensagem respondida (nil se não há ou ela sumiu).
func (r *messageRow) reply() *ReplyPreview {
	if r.replyID == nil || r.replyAuthorID == nil {
		return nil
	}
	return &ReplyPreview{
		ID:       *r.replyID,
		AuthorID: *r.replyAuthorID,
		Author: &Author{
			ID:                  *r.replyAuthorID,
			Username:            orEmpty(r.replyUsername),
			DisplayName:         orEmpty(r.replyDisplayName),
			AvatarURL:           r.replyAvatarURL,
			NameStyle:           r.replyStyle,
			AvatarDecorationURL: r.replyDecorationURL,
			IsBot:               r.replyIsBot != nil && *r.replyIsBot,
		},
		Content:  orEmpty(r.replyContent),
		Fleeting: r.replyFleeting != nil && *r.replyFleeting,
	}
}

// scanMessageRow lê uma linha de messageColumns; extra recebe as colunas
// que vierem depois delas.
func scanMessageRow(row scannable, extra ...any) (Message, error) {
	var r messageRow
	if err := row.Scan(append(r.dest(), extra...)...); err != nil {
		return Message{}, err
	}
	return r.message(), nil
}
