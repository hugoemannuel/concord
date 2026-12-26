package liveobs

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

type engineSource interface {
	devSource
	EngineUses(ctx context.Context, from time.Time) ([]EngineUse, error)
	EngineNotes(ctx context.Context, from time.Time) ([]EngineNote, error)
}

// EngineHandler: a aba "motor novo × Chromium" do painel (ADR 0136), só para os devs.
type EngineHandler struct {
	source engineSource
	now    func() time.Time
}

func NewEngineHandler(source engineSource) *EngineHandler {
	return &EngineHandler{source: source, now: time.Now}
}

// Engine: GET /obs/engine?days=N (1–14, padrão 7).
func (h *EngineHandler) Engine(c *gin.Context) {
	from, to, ok := openPanel(c, h.source, h.now())
	if !ok {
		return
	}
	ctx := c.Request.Context()
	uses, err := h.source.EngineUses(ctx, from)
	if err != nil {
		panelFailed(c, err)
		return
	}
	notes, err := h.source.EngineNotes(ctx, from)
	if err != nil {
		panelFailed(c, err)
		return
	}
	report := engineReport(uses)
	report.From, report.To, report.Notes = from, to, notes
	c.JSON(http.StatusOK, report)
}
