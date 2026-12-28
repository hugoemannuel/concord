package xpevent

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type adminSource interface {
	AdminOverview(ctx context.Context) (AdminOverview, error)
	Schedule(ctx context.Context, actorID string, in ScheduleInput) (AdminEvent, error)
	Reschedule(ctx context.Context, actorID string, id int64, in RescheduleInput) (AdminEvent, error)
	CancelByID(ctx context.Context, actorID string, id int64) error
}

// AdminHandler atende /api/admin/xp-events (protegido por admin.RequireTeam).
type AdminHandler struct {
	service adminSource
}

func NewAdminHandler(service adminSource) *AdminHandler {
	return &AdminHandler{service: service}
}

func (h *AdminHandler) Overview(c *gin.Context) {
	view, err := h.service.AdminOverview(c.Request.Context())
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, view)
}

func (h *AdminHandler) Create(c *gin.Context) {
	var in struct {
		Kind     Kind    `json:"kind"`
		Title    string  `json:"title"`
		Percent  int     `json:"percent"`
		StartsAt *string `json:"starts_at"`
		Minutes  int     `json:"minutes"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	startsAt, err := parseOptionalTime(in.StartsAt)
	if err != nil {
		fail(c, err)
		return
	}
	duration, err := minutesDuration(in.Minutes)
	if err != nil {
		fail(c, err)
		return
	}
	ev, err := h.service.Schedule(c.Request.Context(), c.GetString("userID"), ScheduleInput{
		Kind:     in.Kind,
		Title:    in.Title,
		Percent:  in.Percent,
		StartsAt: startsAt,
		Duration: duration,
	})
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, ev)
}

func (h *AdminHandler) Update(c *gin.Context) {
	id, err := parseEventID(c.Param("id"))
	if err != nil {
		fail(c, err)
		return
	}
	var in struct {
		Kind     Kind   `json:"kind"`
		Title    string `json:"title"`
		Percent  int    `json:"percent"`
		StartsAt string `json:"starts_at"`
		Minutes  int    `json:"minutes"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	startsAt, err := time.Parse(time.RFC3339, strings.TrimSpace(in.StartsAt))
	if err != nil {
		fail(c, ErrInvalid)
		return
	}
	duration, err := minutesDuration(in.Minutes)
	if err != nil {
		fail(c, err)
		return
	}
	ev, err := h.service.Reschedule(c.Request.Context(), c.GetString("userID"), id, RescheduleInput{
		Kind:     in.Kind,
		Title:    in.Title,
		Percent:  in.Percent,
		StartsAt: startsAt,
		Duration: duration,
	})
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, ev)
}

func (h *AdminHandler) Cancel(c *gin.Context) {
	id, err := parseEventID(c.Param("id"))
	if err != nil {
		fail(c, err)
		return
	}
	if err := h.service.CancelByID(c.Request.Context(), c.GetString("userID"), id); err != nil {
		fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func parseEventID(raw string) (int64, error) {
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil {
		return 0, ErrInvalid
	}
	return id, nil
}

func parseOptionalTime(raw *string) (*time.Time, error) {
	if raw == nil || strings.TrimSpace(*raw) == "" {
		return nil, nil
	}
	t, err := time.Parse(time.RFC3339, strings.TrimSpace(*raw))
	if err != nil {
		return nil, ErrInvalid
	}
	return &t, nil
}

// minutesDuration valida o inteiro antes da multiplicação para evitar overflow de int64.
func minutesDuration(minutes int) (time.Duration, error) {
	if minutes <= 0 || minutes > int(maxManual/time.Minute) {
		return 0, ErrInvalid
	}
	return time.Duration(minutes) * time.Minute, nil
}
