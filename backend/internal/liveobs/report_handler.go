package liveobs

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	defaultDays  = 7
	maxDays      = 14
	maxEventRows = 100
	// maxCallEventRows: teto das quedas e falhas da voz no período (poucas).
	maxCallEventRows = 300
)

var errDays = errors.New("days: de 1 a 14")

type devSource interface {
	IsDev(ctx context.Context, userID string) (bool, error)
}

type reportSource interface {
	devSource
	Sessions(ctx context.Context, from time.Time) ([]SessionStats, error)
	Events(ctx context.Context, from time.Time, limit int, only AppFilter) ([]EventRow, error)
	CallEvents(ctx context.Context, from time.Time, limit int, only AppFilter) ([]EventRow, error)
}

type seriesSource interface {
	ServerSeries(ctx context.Context, from, to time.Time) ([]ServerMinute, error)
}

// ReportHandler: o painel das lives, só para os devs.
type ReportHandler struct {
	reports reportSource
	series  seriesSource
	now     func() time.Time
}

func NewReportHandler(reports reportSource, series seriesSource) *ReportHandler {
	return &ReportHandler{reports: reports, series: series, now: time.Now}
}

// Lives: GET /obs/lives?days=N&target=&version= (1–14, padrão 7; sem target e version, todos).
func (h *ReportHandler) Lives(c *gin.Context) {
	from, to, ok := openPanel(c, h.reports, h.now())
	if !ok {
		return
	}
	only := AppFilter{Target: oneOf(c.Query("target"), targets), Version: cut(c.Query("version"), maxCodec*2)}
	report, err := h.load(c.Request.Context(), from, to, only)
	if err != nil {
		panelFailed(c, err)
		return
	}
	c.JSON(http.StatusOK, report)
}

// openPanel confere se quem pede é dev e lê o período até now; false = já respondeu.
func openPanel(c *gin.Context, source devSource, now time.Time) (from, to time.Time, ok bool) {
	dev, err := source.IsDev(c.Request.Context(), c.GetString("userID"))
	if err != nil {
		panelFailed(c, err)
		return from, to, false
	}
	if !dev {
		c.JSON(http.StatusForbidden, gin.H{"error": "devs only"})
		return from, to, false
	}
	days, err := parseDays(c.Query("days"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return from, to, false
	}
	return now.Add(-time.Duration(days) * 24 * time.Hour), now, true
}

func panelFailed(c *gin.Context, err error) {
	log.Printf("[liveobs] painel: %v", err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load"})
}

func parseDays(raw string) (int, error) {
	if raw == "" {
		return defaultDays, nil
	}
	days, err := strconv.Atoi(raw)
	if err != nil || days < 1 || days > maxDays {
		return 0, errDays
	}
	return days, nil
}

func (h *ReportHandler) load(ctx context.Context, from, to time.Time, only AppFilter) (LiveReport, error) {
	sessions, err := h.reports.Sessions(ctx, from)
	if err != nil {
		return LiveReport{}, err
	}
	events, err := h.reports.Events(ctx, from, maxEventRows, only)
	if err != nil {
		return LiveReport{}, err
	}
	callEvents, err := h.reports.CallEvents(ctx, from, maxCallEventRows, only)
	if err != nil {
		return LiveReport{}, err
	}
	minutes, err := h.series.ServerSeries(ctx, from, to)
	if err != nil {
		return LiveReport{}, fmt.Errorf("série do LiveKit: %w", err)
	}
	report := buildReport(from, to, only.apply(sessions), minutes, events)
	report.CallEvents = callEvents
	report.Apps, report.Truncated = appCounts(sessions), len(sessions) >= maxSessions
	return report, nil
}
