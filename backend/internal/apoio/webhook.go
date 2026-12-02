package apoio

import (
	"context"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/mercadopago"

	"github.com/gin-gonic/gin"
)

const webhookTimeout = 10 * time.Second

// Webhook recebe o aviso do Mercado Pago (tópico "order"). Só serve de
// gatilho: confere a assinatura e manda o serviço consultar a order na API.
// Erro na consulta dá 500, para o MP tentar de novo.
func (h *Handler) Webhook(c *gin.Context) {
	if h.secret == "" {
		c.Status(http.StatusServiceUnavailable)
		return
	}
	typ, id := webhookTarget(c)
	if typ != "order" || id == "" {
		c.Status(http.StatusOK)
		return
	}
	if !mercadopago.VerifySignature(h.secret, c.GetHeader("x-signature"), c.GetHeader("x-request-id"), id) {
		c.Status(http.StatusUnauthorized)
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), webhookTimeout)
	defer cancel()
	if err := h.service.Sync(ctx, id); err != nil {
		log.Printf("[apoio] webhook da order %s: %v", id, err)
		c.Status(http.StatusInternalServerError)
		return
	}
	c.Status(http.StatusOK)
}

// webhookTarget: tipo e id do aviso, da query (data.id, type) ou do corpo.
func webhookTarget(c *gin.Context) (typ, id string) {
	typ, id = c.Query("type"), c.Query("data.id")
	if typ != "" && id != "" {
		return typ, id
	}
	var body struct {
		Type string `json:"type"`
		Data struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	_ = c.ShouldBindJSON(&body)
	return body.Type, body.Data.ID
}
