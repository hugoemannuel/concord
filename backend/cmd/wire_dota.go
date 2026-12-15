package main

import (
	"os"
	"strings"

	"gin-quickstart/backend/internal/dota"
	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/opendota"
	"gin-quickstart/backend/internal/platform/previa"

	"github.com/gin-gonic/gin"
)

// wireDota: a conta do Dota 2 que a pessoa informa (internal/dota, ADR
// 0099) e o modo dota dos palpites, pelo histórico na OpenDota. Liga
// sozinho (API pública, plano grátis sem chave); OPENDOTA_API_KEY usa o
// plano pago; OPENDOTA_DESLIGADO=1 desliga (GET /dota/conta responde
// enabled:false e o modo some). Segue a prévia do time dos palpites. nil
// se desligado.
func (a *app) wireDota() palpite.Resolver {
	api := dotaAPI(os.Getenv("OPENDOTA_DESLIGADO"), os.Getenv("OPENDOTA_API_KEY"))
	service := dota.NewService(dota.NewRepository(a.db), api).WithVisible(a.preview().Visible(previa.Palpites))
	handler := dota.NewHandler(service)
	a.route(func(_ *gin.Engine, apiGroup *gin.RouterGroup) {
		dota.Routes(apiGroup, handler, a.authMiddleware)
	})
	if api == nil {
		return nil
	}
	return service
}

// dotaAPI: o cliente da OpenDota (com a chave, se houver); nil com
// OPENDOTA_DESLIGADO=1.
func dotaAPI(off, key string) dota.API {
	if strings.TrimSpace(off) == "1" {
		return nil
	}
	return opendota.New(strings.TrimSpace(key))
}
