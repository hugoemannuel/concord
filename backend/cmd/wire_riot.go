package main

import (
	"log"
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
// nenhum modo automático liga (palpite manual segue funcionando). O modo
// TFT pede também a RIOT_TFT_API_KEY (ADR 0103). A conta da Riot segue os
// palpites na prévia do time (PREVIA_DO_TIME, previa.go).
func (a *app) wireRiot() map[palpite.Mode]palpite.Resolver {
	key := strings.TrimSpace(os.Getenv("RIOT_API_KEY"))
	var client *riotapi.Client
	var api riot.API
	if key != "" {
		client = riotapi.New(key)
		api = client
	}
	service := riot.NewService(riot.NewRepository(a.db), api, time.Now).
		WithVisible(a.preview().Visible(previa.Palpites))
	handler := riot.NewHandler(service)
	a.route(func(_ *gin.Engine, apiGroup *gin.RouterGroup) {
		riot.Routes(apiGroup, handler, a.authMiddleware)
	})
	return riotResolvers(service, client, key, strings.TrimSpace(os.Getenv("RIOT_TFT_API_KEY")))
}

// riotResolvers: o Resolver de cada modo automático. LoL com a chave do LoL
// (lolClient); TFT com ela e a chave do TFT. Chaves iguais usam o mesmo
// cliente (um limitador só para a chave) e o PUUID gravado; diferentes, um
// cliente próprio e o PUUID do TFT pego na abertura do palpite.
func riotResolvers(lol *riot.Service, lolClient *riotapi.Client, lolKey, tftKey string) map[palpite.Mode]palpite.Resolver {
	out := map[palpite.Mode]palpite.Resolver{}
	if lolClient == nil {
		if tftKey != "" {
			log.Printf("[riot] RIOT_TFT_API_KEY sem RIOT_API_KEY: o modo TFT fica desligado (vincular a conta usa a chave do LoL)")
		}
		return out
	}
	out[palpite.ModeLoL] = lol
	if tftKey == "" {
		return out
	}
	tftClient := lolClient
	if tftKey != lolKey {
		tftClient = riotapi.New(tftKey)
	}
	out[palpite.ModeTFT] = riot.NewTFT(lol, tftClient, tftKey == lolKey, time.Now)
	return out
}
