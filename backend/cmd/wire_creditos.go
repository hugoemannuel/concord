package main

import (
	"os"
	"strings"

	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/platform/previa"

	"github.com/gin-gonic/gin"
)

// wireCreditos: saldo pré-pago em reais (internal/creditos, ADR 0079 e
// 0080). Recarga por Pix e cartão com STRIPE_SECRET_KEY e por cripto com
// NOWPAYMENTS_API_KEY (NOWPAYMENTS_BASE_URL opcional, sandbox); sem nenhuma
// das duas, a recarga fica desligada e só o saldo e o extrato aparecem. Os
// webhooks só valem com STRIPE_WEBHOOK_SECRET e NOWPAYMENTS_IPN_SECRET.
// APP_URL é a base das páginas de volta do pagamento. Com "creditos" em
// PREVIA_DO_TIME, só o time vê e usa (previa.go); os webhooks seguem
// públicos.
func (a *app) wireCreditos() {
	repo := creditos.NewRepository(a.db)
	providers, mins := creditosProviders(os.Getenv("STRIPE_SECRET_KEY"), os.Getenv("NOWPAYMENTS_API_KEY"), os.Getenv("NOWPAYMENTS_BASE_URL"))
	opts := creditos.Options{
		AppURL:  envOr("APP_URL", "http://localhost:5173"),
		Mins:    mins,
		Visible: a.preview().Visible(previa.Creditos),
	}
	// Transferência e presente só entre amigos (amizade aceita).
	if a.friendshipService != nil {
		opts.Friends = a.friendshipService
	}
	service := creditos.NewService(repo, a.hub, providers, opts)
	go service.Run(a.ctx)
	handler := creditos.NewHandler(service,
		strings.TrimSpace(os.Getenv("STRIPE_WEBHOOK_SECRET")),
		strings.TrimSpace(os.Getenv("NOWPAYMENTS_IPN_SECRET")))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		creditos.Routes(api, handler, a.authMiddleware)
	})
}
