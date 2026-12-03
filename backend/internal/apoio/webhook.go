package apoio

import (
	"context"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"gin-quickstart/backend/internal/platform/abacatepay"

	"github.com/gin-gonic/gin"
)

const webhookTimeout = 10 * time.Second

// Webhook recebe o aviso da AbacatePay (eventos transparent.*). Só vale com o
// segredo certo (cabeçalho X-Webhook-Secret ou ?webhookSecret=) e só serve de
// gatilho: o status vem da consulta na API, nunca do corpo. Erro na consulta
// dá 500, para a AbacatePay tentar de novo.
func (h *Handler) Webhook(c *gin.Context) {
	if h.secret == "" {
		c.Status(http.StatusServiceUnavailable)
		return
	}
	got := c.GetHeader("X-Webhook-Secret")
	if got == "" {
		got = c.Query("webhookSecret")
	}
	if !abacatepay.SecretOK(h.secret, got) {
		c.Status(http.StatusUnauthorized)
		return
	}
	body, _ := io.ReadAll(io.LimitReader(c.Request.Body, 1<<20))
	event, id, err := abacatepay.ParseEvent(body)
	if err != nil || id == "" || !strings.HasPrefix(event, "transparent.") {
		c.Status(http.StatusOK)
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), webhookTimeout)
	defer cancel()
	if err := h.service.Sync(ctx, id); err != nil {
		log.Printf("[apoio] webhook do Pix %s: %v", id, err)
		c.Status(http.StatusInternalServerError)
		return
	}
	c.Status(http.StatusOK)
}
