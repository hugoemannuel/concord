package plugin

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// ReviewQueue: GET /plugins/review: o que espera decisão e as denúncias em aberto.
func (h *Handler) ReviewQueue(c *gin.Context) {
	ctx, userID := c.Request.Context(), c.GetString("userID")
	pending, err := h.Reviews.Queue(ctx, userID)
	if err != nil {
		respondError(c, err)
		return
	}
	reports, err := h.Reports.Open(ctx, userID)
	respond(c, http.StatusOK, gin.H{"pending": pending, "reports": reports}, err)
}

// SearchAll: GET /plugins/review/search?q=
func (h *Handler) SearchAll(c *gin.Context) {
	list, err := h.Reviews.Search(c.Request.Context(), c.GetString("userID"), c.Query("q"))
	respond(c, http.StatusOK, list, err)
}

// Review: PATCH /plugins/:pluginId/review
func (h *Handler) Review(c *gin.Context) {
	var d Decision
	if !bind(c, &d) {
		return
	}
	p, err := h.Reviews.Review(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"), d)
	respond(c, http.StatusOK, p, err)
}

// Report: POST /plugins/:pluginId/reports
func (h *Handler) Report(c *gin.Context) {
	var in ReportInput
	if !bind(c, &in) {
		return
	}
	respondEmpty(c, h.Reports.Create(c.Request.Context(), c.GetString("userID"), c.Param("pluginId"), in))
}

// ResolveReports: POST /plugins/:pluginId/reports/resolve
func (h *Handler) ResolveReports(c *gin.Context) {
	respondEmpty(c, h.Reports.Resolve(c.Request.Context(), c.GetString("userID"), c.Param("pluginId")))
}
