package apmobs

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

// reportTimeout: o painel nunca segura o banco da VPS por mais que isto.
const reportTimeout = 10 * time.Second

// reportSource monta cada resposta da aba (o Reports).
type reportSource interface {
	Summary(ctx context.Context, w Window) (Summary, error)
	Attention(ctx context.Context, w Window) ([]AttentionItem, error)
	Endpoints(ctx context.Context, w Window) (EndpointsOverview, error)
	EndpointDetail(ctx context.Context, w Window, route string) (EndpointDetail, error)
	Queries(ctx context.Context, w Window) (QueriesOverview, error)
	QueryDetail(ctx context.Context, w Window, id string) (QueryDetail, error)
	Render(ctx context.Context, w Window) (RenderOverview, error)
	RenderDetail(ctx context.Context, w Window, screen string) (RenderDetail, error)
}

// ReportHandler expõe os endpoints de leitura da aba Desempenho em
// /api/admin/desempenho. Todos aceitam range=6h e, para um trecho, from e to.
type ReportHandler struct {
	source reportSource
	now    func() time.Time
}

// NewReportHandler cria o handler de leitura.
func NewReportHandler(source reportSource) *ReportHandler {
	return &ReportHandler{source: source, now: time.Now}
}

// Summary responde GET /resumo.
func (h *ReportHandler) Summary(c *gin.Context) { respond(h, c, "resumo", h.source.Summary) }

// Attention responde GET /atencao.
func (h *ReportHandler) Attention(c *gin.Context) { respond(h, c, "atencao", h.source.Attention) }

// Endpoints responde GET /endpoints.
func (h *ReportHandler) Endpoints(c *gin.Context) { respond(h, c, "endpoints", h.source.Endpoints) }

// Queries responde GET /consultas.
func (h *ReportHandler) Queries(c *gin.Context) { respond(h, c, "consultas", h.source.Queries) }

// Render responde GET /render.
func (h *ReportHandler) Render(c *gin.Context) { respond(h, c, "render", h.source.Render) }

// EndpointDetail responde GET /endpoints/detalhe?route=...
func (h *ReportHandler) EndpointDetail(c *gin.Context) {
	route := c.Query("route")
	if route == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "route obrigatório"})
		return
	}
	respond(h, c, "detalhe endpoint", func(ctx context.Context, w Window) (EndpointDetail, error) {
		return h.source.EndpointDetail(ctx, w, route)
	})
}

// QueryDetail responde GET /consultas/detalhe?id=...
func (h *ReportHandler) QueryDetail(c *gin.Context) {
	respond(h, c, "detalhe consulta", func(ctx context.Context, w Window) (QueryDetail, error) {
		return h.source.QueryDetail(ctx, w, c.Query("id"))
	})
}

// RenderDetail responde GET /render/detalhe?screen=...
func (h *ReportHandler) RenderDetail(c *gin.Context) {
	screen := c.Query("screen")
	if !allowedScreens[screen] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "tela inválida"})
		return
	}
	respond(h, c, "detalhe render", func(ctx context.Context, w Window) (RenderDetail, error) {
		return h.source.RenderDetail(ctx, w, screen)
	})
}

// respond lê a janela, monta a resposta e traduz os erros.
func respond[T any](h *ReportHandler, c *gin.Context, what string, load func(context.Context, Window) (T, error)) {
	w, err := ParseWindow(c.Query("range"), c.Query("from"), c.Query("to"), h.now())
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), reportTimeout)
	defer cancel()
	out, err := load(ctx, w)
	switch {
	case errors.Is(err, ErrQueryNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case err != nil:
		log.Printf("[apmobs] %s: %v", what, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load"})
	default:
		c.JSON(http.StatusOK, out)
	}
}
