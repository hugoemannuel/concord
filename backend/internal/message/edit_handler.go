package message

import (
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

// PATCH de mensagem, no canal e na DM.

type editInput struct {
	Content *string `json:"content"`
	richInput
}

// bindEdit lê o corpo do PATCH; sem embeds nem components, content é obrigatório
// (pode vir vazio).
func bindEdit(c *gin.Context) (editInput, bool) {
	var input editInput
	if err := c.ShouldBindJSON(&input); err != nil || (input.Content == nil && !present(input.Embeds) && !present(input.Components)) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return editInput{}, false
	}
	return input, true
}

func respondEditError(c *gin.Context, err error) {
	if RespondRichError(c, err) {
		return
	}
	switch {
	case errors.Is(err, ErrNotEditAuthor):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "not_author"})
	case errors.Is(err, ErrMessageNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, ErrContentRequired), errors.Is(err, ErrContentTooLong), errors.Is(err, ErrNotEditable):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	default:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to edit message"})
	}
}

// EditChannelMessage: PATCH /channels/:channelId/messages/:messageId {content}.
// Só o autor, e só se ainda pode escrever no canal.
func (h *Handler) EditChannelMessage(c *gin.Context) {
	channelID := c.Param("channelId")

	input, ok := bindEdit(c)
	if !ok {
		return
	}

	userID, ok := h.getUserID(c)
	if !ok {
		return
	}

	if !h.requireChannel(c, channelID, userID, permission.SendMessages) {
		return
	}

	h.edit(c, MessageEdit{Room: Room{ChannelID: channelID}, MessageID: c.Param("messageId"), AuthorID: userID, Content: input.Content}, input.richInput)
}

// EditConversationMessage: PATCH /conversations/:id/messages/:messageId
// {content}. Só o autor, e só se ainda pode escrever na DM.
func (h *Handler) EditConversationMessage(c *gin.Context) {
	conversationID := c.Param("id")

	input, ok := bindEdit(c)
	if !ok {
		return
	}

	userID, ok := h.getUserID(c)
	if !ok {
		return
	}

	if !h.canSendToConversation(c, conversationID, userID) {
		return
	}

	h.edit(c, MessageEdit{Room: Room{ConversationID: conversationID}, MessageID: c.Param("messageId"), AuthorID: userID, Content: input.Content}, input.richInput)
}

func (h *Handler) edit(c *gin.Context, e MessageEdit, rich richInput) {
	if err := h.service.readRichEdit(c.Request.Context(), &e, rich); err != nil {
		respondEditError(c, err)
		return
	}
	msg, err := h.service.Edit(c.Request.Context(), e)
	if err != nil {
		respondEditError(c, err)
		return
	}
	c.JSON(http.StatusOK, forCaller(c, msg))
}
