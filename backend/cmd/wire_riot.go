package main

import (
	"os"
	"strings"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/previa"
	"gin-quickstart/backend/internal/platform/riotapi"
	"gin-quickstart/backend/internal/riot"

	"github.com/gin-gonic/gin"
)

// wireRiot: a conta da Riot que a pessoa informa (internal/riot, ADR 0081).
// Com RIOT_API_KEY, vincular confere o Riot ID na Riot e os palpites ganham
// o modo LoL automático; sem ela, GET /riot/conta responde enabled:false e
// o Resolver devolvido é nil (palpite manual segue funcionando). A conta
// da Riot segue os palpites na prévia do time (PREVIA_DO_TIME, previa.go).
func (a *app) wireRiot() palpite.Resolver {
	var api riot.API
	if key := strings.TrimSpace(os.Getenv("RIOT_API_KEY")); key != "" {
		api = riotapi.New(key)
	}
	service := riot.NewService(riot.NewRepository(a.db), api, time.Now).
		WithVisible(a.preview().Visible(previa.Palpites))
	handler := riot.NewHandler(service)
	a.route(func(_ *gin.Engine, apiGroup *gin.RouterGroup) {
		riot.Routes(apiGroup, handler, a.authMiddleware)
	})
	if !service.Enabled() {
		return nil
	}
	return service
}
