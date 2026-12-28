package report

import (
	"errors"
	"net/http"
	"strconv"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// Create: POST /reports.
func (h *Handler) Create(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in CreateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body", "code": "invalid_input"})
		return
	}
	if !validOptionalUUIDs(in.MessageID, in.ReportedUserID, in.ServerID) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id", "code": "invalid_id"})
		return
	}
	rep, err := h.svc.Create(c.Request.Context(), userID, in)
	respond(c, http.StatusCreated, rep, err)
}

// ListServer: GET /servers/:id/reports.
func (h *Handler) ListServer(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	filter, ok := parseFilter(c)
	if !ok {
		return
	}
	list, err := h.svc.ListServer(c.Request.Context(), userID, serverID, filter)
	respond(c, http.StatusOK, nonNilReports(list), err)
}

// CountServer: GET /servers/:id/reports/count.
func (h *Handler) CountServer(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	count, err := h.svc.OpenCountServer(c.Request.Context(), userID, serverID)
	respond(c, http.StatusOK, gin.H{"open_count": count}, err)
}

// ResolveServer: POST /servers/:id/reports/:reportId/resolve.
func (h *Handler) ResolveServer(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	reportID, ok := parseUUIDParam(c, "reportId")
	if !ok {
		return
	}
	var in ResolveInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body", "code": "invalid_input"})
		return
	}
	rep, err := h.svc.ResolveServer(c.Request.Context(), userID, serverID, reportID, in)
	respond(c, http.StatusOK, rep, err)
}

// ListSalinha: GET /salinha/reports.
func (h *Handler) ListSalinha(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	filter, ok := parseFilter(c)
	if !ok {
		return
	}
	list, err := h.svc.ListSalinha(c.Request.Context(), userID, filter)
	respond(c, http.StatusOK, nonNilReports(list), err)
}

// SummarySalinha: GET /salinha/reports/summary.
func (h *Handler) SummarySalinha(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	sum, err := h.svc.SalinhaSummary(c.Request.Context(), userID)
	respond(c, http.StatusOK, sum, err)
}

// ResolveSalinha: POST /salinha/reports/:reportId/resolve.
func (h *Handler) ResolveSalinha(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	reportID, ok := parseUUIDParam(c, "reportId")
	if !ok {
		return
	}
	var in ResolveInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body", "code": "invalid_input"})
		return
	}
	rep, err := h.svc.ResolveSalinha(c.Request.Context(), userID, reportID, in)
	respond(c, http.StatusOK, rep, err)
}

func serverAndUser(c *gin.Context) (string, string, bool) {
	serverID, ok := parseUUIDParam(c, "id")
	if !ok {
		return "", "", false
	}
	userID, ok := authctx.UserID(c)
	return serverID, userID, ok
}

func parseUUIDParam(c *gin.Context, name string) (string, bool) {
	val := c.Param(name)
	if _, err := uuid.Parse(val); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id", "code": "invalid_id"})
		return "", false
	}
	return val, true
}

func validOptionalUUIDs(ids ...*string) bool {
	for _, id := range ids {
		if id == nil || *id == "" {
			continue
		}
		if _, err := uuid.Parse(*id); err != nil {
			return false
		}
	}
	return true
}

func parseFilter(c *gin.Context) (ListFilter, bool) {
	status, ok := parseStatusQuery(c.Query("status"))
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid status", "code": "invalid_input"})
		return ListFilter{}, false
	}
	targetType, ok := parseTargetQuery(c.Query("target_type"))
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid target_type", "code": "invalid_input"})
		return ListFilter{}, false
	}
	limit, ok := parseLimitQuery(c.Query("limit"))
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid limit", "code": "invalid_input"})
		return ListFilter{}, false
	}
	return ListFilter{Status: status, TargetType: targetType, Limit: limit}, true
}

func parseStatusQuery(s string) (Status, bool) {
	if s == "" {
		return "", true
	}
	st := Status(s)
	return st, st == StatusOpen || st == StatusWaiting || st == StatusResolved || st == StatusDismissed
}

func parseTargetQuery(t string) (TargetType, bool) {
	if t == "" {
		return "", true
	}
	tt := TargetType(t)
	return tt, tt == TargetMessage || tt == TargetProfile || tt == TargetServer
}

func parseLimitQuery(l string) (int, bool) {
	if l == "" {
		return 0, true
	}
	n, err := strconv.Atoi(l)
	return n, err == nil && n > 0
}

var errorStatus = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrForbidden, http.StatusForbidden, "forbidden"},
	{ErrInvalidInput, http.StatusBadRequest, "invalid_input"},
	{ErrInvalidDestination, http.StatusBadRequest, "invalid_destination"},
	{ErrCannotReportSelf, http.StatusBadRequest, "cannot_report_self"},
	{ErrCannotReportTarget, http.StatusBadRequest, "cannot_report_target"},
	{ErrOwnServer, http.StatusBadRequest, "own_server"},
	{ErrAlreadyReported, http.StatusConflict, "already_reported"},
	{ErrAlreadyResolved, http.StatusConflict, "already_resolved"},
}

func respond(c *gin.Context, status int, payload any, err error) {
	if err == nil {
		c.JSON(status, payload)
		return
	}
	for _, e := range errorStatus {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return
		}
	}
	c.JSON(http.StatusInternalServerError, gin.H{"error": "report failed"})
}

func nonNilReports(list []Report) []Report {
	if list == nil {
		return []Report{}
	}
	return list
}
