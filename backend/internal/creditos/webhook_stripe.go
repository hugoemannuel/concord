package creditos

import (
	"context"
	"io"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/platform/stripe"

	"github.com/gin-gonic/gin"
)

const (
	webhookTimeout = 10 * time.Second
	webhookMaxBody = 1 << 20
)

// readBody lê o corpo cru do aviso (até 1 MiB): a assinatura é sobre ele.
func readBody(c *gin.Context) ([]byte, error) {
	return io.ReadAll(io.LimitReader(c.Request.Body, webhookMaxBody))
}

// StripeWebhook recebe os avisos do Stripe. Só vale com a assinatura certa
// (Stripe-Signature) e só serve de gatilho: do corpo saem o id da sessão,
// do PaymentIntent (Pix no app) ou do pagamento estornado/contestado, e o
// estado vem da API (Service.sync). Erro na consulta dá
// 500, para o Stripe tentar de novo.
func (h *Handler) StripeWebhook(c *gin.Context) {
	if h.stripeSecret == "" {
		c.Status(http.StatusServiceUnavailable)
		return
	}
	body, err := readBody(c)
	if err != nil || !stripe.SignatureOK(h.stripeSecret, c.GetHeader("Stripe-Signature"), body, time.Now()) {
		c.Status(http.StatusBadRequest)
		return
	}
	ev, err := stripe.ParseEvent(body)
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), webhookTimeout)
	defer cancel()
	switch {
	case ev.SessionID != "":
		err = h.service.SyncByProviderRef(ctx, ProviderStripe, ev.SessionID)
	case ev.IntentID != "":
		err = h.service.SyncByPaymentIntent(ctx, ev.IntentID)
	case ev.PaymentIntentID != "":
		err = h.service.SyncByPaymentRef(ctx, ev.PaymentIntentID)
	}
	webhookDone(c, "Stripe "+ev.Type, err)
}

// webhookDone: 200, ou 500 com log para o provedor tentar de novo.
func webhookDone(c *gin.Context, what string, err error) {
	if err != nil {
		log.Printf("[creditos] aviso %s: %v", what, err)
		c.Status(http.StatusInternalServerError)
		return
	}
	c.Status(http.StatusOK)
}
