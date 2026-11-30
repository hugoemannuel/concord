package main

import (
	"gin-quickstart/backend/internal/cosmetics"

	"github.com/gin-gonic/gin"
)

func (a *app) wireCosmetics() {
	handler := cosmetics.NewDecorationHandler(findDecorationsDir())
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		cosmetics.Routes(api, handler)
	})
}
