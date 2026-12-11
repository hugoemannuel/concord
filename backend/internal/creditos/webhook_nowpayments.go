package creditos

import (
	"context"
	"net/http"

	"gin-quickstart/backend/internal/platform/nowpayments"

	"github.com/gin-gonic/gin"
)

// NowPaymentsWebhook recebe o aviso (IPN) da NOWPayments. Só vale com a
// assinatura certa (x-nowpayments-sig); do corpo sai só o id do pagamento e
// o status vem de GET /payment/{id} (Service.sync).
func (h *Handler) NowPaymentsWebhook(c *gin.Context) {
	if h.ipnSecret == "" {
		c.Status(http.StatusServiceUnavailable)
		return
	}
	body, err := readBody(c)
	if err != nil || !nowpayments.SignatureOK(h.ipnSecret, c.GetHeader("x-nowpayments-sig"), body) {
		c.Status(http.StatusBadRequest)
		return
	}
	id, err := nowpayments.ParseIPN(body)
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), webhookTimeout)
	defer cancel()
	webhookDone(c, "NOWPayments "+id, h.service.SyncByProviderRef(ctx, ProviderNowPayments, id))
}
