package message

import (
	"context"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

// POST de mensagem no canal: comando, modo lento e a resposta de erro.

// tryCommand: comando reconhecido não é gravado como mensagem.
func (h *Handler) tryCommand(serverID, channelID, userID, content string, attachmentIDs []string) bool {
	if h.commands == nil || len(attachmentIDs) > 0 {
		return false
	}
	return h.commands.HandleCommand(serverID, channelID, userID, content)
}

// createMessageInput: o corpo do POST de mensagem no canal.
type createMessageInput struct {
	Content       string       `json:"content"`
	ReplyToID     *string      `json:"reply_to_id"`
	AttachmentIDs []string     `json:"attachment_ids"`
	StickerID     *string      `json:"sticker_id"`
	GifURL        *string      `json:"gif_url"`
	GifMetadata   *GifMetadata `json:"gif_metadata"`
	ViewOnce      bool         `json:"view_once"`
	// Cargos escolhidos na lista do "@" (ADR 0065); o serviço valida cada um.
	MentionRoleIDs []string `json:"mention_role_ids"`
	richInput
}

// textOnly: só texto (sem anexo, figurinha, GIF nem embed), o que pode ser comando.
func (in createMessageInput) textOnly() bool {
	return len(in.AttachmentIDs) == 0 && in.StickerID == nil && in.GifURL == nil && !in.rich()
}

func (h *Handler) CreateChannelMessage(c *gin.Context) {
	channelID := c.Param("channelId")

	var input createMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	userID, ok := h.getUserID(c)
	if !ok {
		return
	}

	want := permission.SendMessages
	if len(input.AttachmentIDs) > 0 {
		want |= permission.AttachFiles
	}
	if !h.requireChannel(c, channelID, userID, want) {
		return
	}

	// Depois do CanWrite: quem não escreve no canal não marca nada.
	if input.ViewOnce && !h.prepareViewOnce(c, Room{ChannelID: channelID}, userID, input.AttachmentIDs, input.StickerID, input.GifURL) {
		return
	}
	if !input.ViewOnce && !h.clearViewOnce(c, Room{ChannelID: channelID}, userID, input.AttachmentIDs) {
		return
	}

	if h.runChannelCommand(c, channelID, userID, input) {
		c.JSON(http.StatusAccepted, gin.H{"command": true})
		return
	}

	h.post(c, NewMessage{
		Room: Room{ChannelID: channelID}, AuthorID: userID, Content: input.Content, ReplyToID: input.ReplyToID, AttachmentIDs: input.AttachmentIDs,
		StickerID: input.StickerID, GifURL: input.GifURL, GifMetadata: input.GifMetadata, MentionRoleIDs: input.MentionRoleIDs,
	}, input.richInput)
}

// post envia a mensagem já autorizada e responde 201 com ela.
func (h *Handler) post(c *gin.Context, n NewMessage, rich richInput) {
	ctx := c.Request.Context()
	if err := h.service.readRich(ctx, &n, rich); err != nil {
		respondCreateError(c, err)
		return
	}
	msg, err := h.service.Post(ctx, n)
	if err != nil {
		respondCreateError(c, err)
		return
	}
	c.JSON(http.StatusCreated, forCaller(c, msg))
}

// runChannelCommand: texto puro reconhecido como comando (ex.: Maestro) não
// vira mensagem nem conta para o modo lento.
func (h *Handler) runChannelCommand(c *gin.Context, channelID, userID string, input createMessageInput) bool {
	ctx := c.Request.Context()
	return input.textOnly() && !h.service.isBotCommand(ctx, userID, input.Content) && h.RunCommand(ctx, channelID, userID, input.Content)
}

// RunCommand roda o texto se for um comando do canal; true = era comando (não
// vira mensagem). Também usado por quem envia fora do HTTP (RoomSender).
func (h *Handler) RunCommand(ctx context.Context, channelID, userID, content string) bool {
	if h.commands == nil {
		return false
	}
	ch, err := h.channelService.FindByID(ctx, channelID)
	return err == nil && h.tryCommand(ch.ServerID, channelID, userID, content, nil)
}

// respondCreateError: modo lento é 429 com retry_after (segundos, para cima);
// mensagem rica com erro, 400 com o caminho de cada campo; o resto é 400.
func respondCreateError(c *gin.Context, err error) {
	if !RespondSlowmode(c, err) && !RespondRichError(c, err) {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	}
}

// RespondSlowmode responde 429 se err é do modo lento e diz se respondeu (o
// pacote topic também usa).
func RespondSlowmode(c *gin.Context, err error) bool {
	var slow *SlowmodeError
	if !errors.As(err, &slow) {
		return false
	}
	c.JSON(http.StatusTooManyRequests, gin.H{"error": err.Error(), "code": "slowmode", "retry_after": retryAfterSeconds(slow.RetryAfter)})
	return true
}
