package main

import (
	"os"
	"strings"

	"gin-quickstart/backend/internal/cs2"
	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/faceit"
	"gin-quickstart/backend/internal/platform/previa"

	"github.com/gin-gonic/gin"
)

// wireCS2: a conta de CS2 que a pessoa informa (o nickname da FACEIT,
// internal/cs2, ADR 0104) e o modo cs2 dos palpites, pelo histórico na
// FACEIT Data API. Com FACEIT_API_KEY; vazia, GET /cs2/conta responde
// enabled:false e o modo some. Segue a prévia do time dos palpites. nil se
// desligado.
func (a *app) wireCS2() palpite.Resolver {
	api := cs2API(os.Getenv("FACEIT_API_KEY"))
	service := cs2.NewService(cs2.NewRepository(a.db), api).WithVisible(a.preview().Visible(previa.Palpites))
	handler := cs2.NewHandler(service)
	a.route(func(_ *gin.Engine, apiGroup *gin.RouterGroup) {
		cs2.Routes(apiGroup, handler, a.authMiddleware)
	})
	if api == nil {
		return nil
	}
	return service
}

// cs2API: o cliente da FACEIT com a chave; nil sem ela.
func cs2API(key string) cs2.API {
	key = strings.TrimSpace(key)
	if key == "" {
		return nil
	}
	return faceit.New(key)
}
