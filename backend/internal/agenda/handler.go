package agenda

import (
	"errors"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type Handler struct {
	scheduled *ScheduledService
	reminders *ReminderService
}

func NewHandler(scheduled *ScheduledService, reminders *ReminderService) *Handler {
	return &Handler{scheduled: scheduled, reminders: reminders}
}

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	me := router.Group("/users/me", authMiddleware)
	me.GET("/scheduled-messages", h.listScheduled)
	me.POST("/scheduled-messages", h.createScheduled)
	me.POST("/scheduled-messages/seen", h.seeScheduled)
	me.PATCH("/scheduled-messages/:id", h.updateScheduled)
	me.DELETE("/scheduled-messages/:id", h.deleteScheduled)
	me.POST("/scheduled-messages/:id/send", h.sendScheduled)
	me.GET("/message-reminders", h.listReminders)
	me.POST("/message-reminders/seen", h.seeReminders)
	// :id é o da mensagem no PUT (um lembrete por mensagem) e o do lembrete no
	// PATCH e no DELETE (que valem mesmo com a mensagem apagada).
	me.PUT("/message-reminders/:id", h.setReminder)
	me.PATCH("/message-reminders/:id", h.moveReminder)
	me.DELETE("/message-reminders/:id", h.deleteReminder)
}

func (h *Handler) listScheduled(c *gin.Context) {
	if userID, ok := authctx.UserID(c); ok {
		list, err := h.scheduled.List(c.Request.Context(), userID)
		respond(c, http.StatusOK, list, err)
	}
}

type createInput struct {
	ChannelID      string    `json:"channel_id"`
	ConversationID string    `json:"conversation_id"`
	Content        string    `json:"content"`
	ReplyToID      *string   `json:"reply_to_id"`
	MentionRoleIDs []string  `json:"mention_role_ids"`
	SendAt         time.Time `json:"send_at"`
	// Anexo não dá para agendar (ADR 0116): recusa em vez de sumir com ele.
	AttachmentIDs []string `json:"attachment_ids"`
}

func (h *Handler) createScheduled(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in createInput
	if err := c.ShouldBindJSON(&in); err != nil || len(in.AttachmentIDs) > 0 {
		respond(c, 0, nil, ErrInvalidInput)
		return
	}
	m, err := h.scheduled.Create(c.Request.Context(), userID, NewScheduled{
		ChannelID: in.ChannelID, ConversationID: in.ConversationID, Content: in.Content,
		ReplyToID: in.ReplyToID, MentionRoleIDs: in.MentionRoleIDs, SendAt: in.SendAt,
	})
	respond(c, http.StatusCreated, m, err)
}

func (h *Handler) updateScheduled(c *gin.Context) {
	userID, id, ok := target(c)
	if !ok {
		return
	}
	var in struct {
		Content *string    `json:"content"`
		SendAt  *time.Time `json:"send_at"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		respond(c, 0, nil, ErrInvalidInput)
		return
	}
	done(c, h.scheduled.Update(c.Request.Context(), userID, id, in.Content, in.SendAt))
}

func (h *Handler) deleteScheduled(c *gin.Context) {
	if userID, id, ok := target(c); ok {
		done(c, h.scheduled.Delete(c.Request.Context(), userID, id))
	}
}

func (h *Handler) sendScheduled(c *gin.Context) {
	if userID, id, ok := target(c); ok {
		done(c, h.scheduled.SendNow(c.Request.Context(), userID, id))
	}
}

func (h *Handler) seeScheduled(c *gin.Context) {
	if userID, ok := authctx.UserID(c); ok {
		done(c, h.scheduled.See(c.Request.Context(), userID))
	}
}

func (h *Handler) listReminders(c *gin.Context) {
	if userID, ok := authctx.UserID(c); ok {
		list, err := h.reminders.List(c.Request.Context(), userID)
		respond(c, http.StatusOK, list, err)
	}
}

func (h *Handler) setReminder(c *gin.Context) {
	if userID, id, at, ok := reminderInput(c); ok {
		done(c, h.reminders.Set(c.Request.Context(), userID, id, at))
	}
}

func (h *Handler) moveReminder(c *gin.Context) {
	if userID, id, at, ok := reminderInput(c); ok {
		done(c, h.reminders.Move(c.Request.Context(), userID, id, at))
	}
}

func (h *Handler) deleteReminder(c *gin.Context) {
	if userID, id, ok := target(c); ok {
		done(c, h.reminders.Delete(c.Request.Context(), userID, id))
	}
}

func (h *Handler) seeReminders(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in struct {
		IDs []string `json:"ids"`
	}
	if err := c.ShouldBindJSON(&in); err != nil || !validIDs(in.IDs) {
		respond(c, 0, nil, ErrInvalidInput)
		return
	}
	done(c, h.reminders.See(c.Request.Context(), userID, in.IDs))
}

func validIDs(ids []string) bool {
	for _, id := range ids {
		if uuid.Validate(id) != nil {
			return false
		}
	}
	return len(ids) <= listLimit
}

// target: quem pede e o :id; id que não é UUID já dá 404.
func target(c *gin.Context) (string, string, bool) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return "", "", false
	}
	id := c.Param("id")
	if uuid.Validate(id) != nil {
		respond(c, 0, nil, ErrNotFound)
		return "", "", false
	}
	return userID, id, true
}

func reminderInput(c *gin.Context) (userID, id string, at time.Time, ok bool) {
	if userID, id, ok = target(c); !ok {
		return
	}
	var in struct {
		RemindAt time.Time `json:"remind_at"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		respond(c, 0, nil, ErrInvalidInput)
		return userID, id, at, false
	}
	return userID, id, in.RemindAt, true
}

var statusByError = []struct {
	err    error
	status int
	code   string
}{
	{ErrInvalidTime, http.StatusBadRequest, "invalid_time"},
	{ErrInvalidInput, http.StatusBadRequest, "invalid_request"},
	{ErrFull, http.StatusConflict, "agenda_full"},
	{ErrSending, http.StatusConflict, "sending"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
}

func done(c *gin.Context, err error) {
	if err == nil {
		c.Status(http.StatusNoContent)
		return
	}
	respond(c, 0, nil, err)
}

// respond: o corpo, ou o erro com o código que o app traduz.
func respond(c *gin.Context, status int, body any, err error) {
	if err == nil {
		c.JSON(status, body)
		return
	}
	var no *RefusedError
	if errors.As(err, &no) {
		c.JSON(http.StatusForbidden, gin.H{"error": no.Error(), "code": no.Reason})
		return
	}
	for _, e := range statusByError {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[agenda] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
}
