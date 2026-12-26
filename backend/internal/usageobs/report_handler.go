package usageobs

import (
	"context"
	"log"
	"net/http"
	"strconv"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type devChecker interface {
	IsDev(ctx context.Context, userID string) (bool, error)
}

type reportLoader interface {
	Load(ctx context.Context, days int) (reportData, error)
}

// ReportHandler: a aba Uso do painel, só para os devs.
type ReportHandler struct {
	devs    devChecker
	reports reportLoader
}

func NewReportHandler(devs devChecker, reports reportLoader) *ReportHandler {
	return &ReportHandler{devs: devs, reports: reports}
}

// Usage: GET /obs/usage?days=7|30 (padrão 30).
func (h *ReportHandler) Usage(c *gin.Context) {
	ctx := c.Request.Context()
	dev, err := h.devs.IsDev(ctx, c.GetString(authctx.UserIDKey))
	if err != nil {
		h.fail(c, err)
		return
	}
	if !dev {
		c.JSON(http.StatusForbidden, gin.H{"error": "devs only"})
		return
	}
	days, err := strconv.Atoi(c.DefaultQuery("days", "30"))
	if err != nil || (days != 7 && days != 30) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "days: 7 or 30"})
		return
	}
	in, err := h.reports.Load(ctx, days)
	if err != nil {
		h.fail(c, err)
		return
	}
	c.JSON(http.StatusOK, buildReport(in))
}

func (h *ReportHandler) fail(c *gin.Context, err error) {
	log.Printf("[uso] painel: %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load"})
}
