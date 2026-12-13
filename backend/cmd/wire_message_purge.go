package main

import (
	"time"

	"gin-quickstart/backend/internal/auth"
	"gin-quickstart/backend/internal/messagepurge"

	"github.com/gin-gonic/gin"
)

// wireMessagePurge: apagar as próprias mensagens em lote (docs/adr/0095). A
// senha é conferida como em excluir conta; quem apaga é o ExpirySweeper do wireChat.
func (a *app) wireMessagePurge(passwords *auth.AccountHandler) {
	svc := messagepurge.NewService(messagepurge.NewRepository(a.db), a.audit, time.Now)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		messagepurge.Routes(api, messagepurge.NewHandler(passwords, svc), a.authMiddleware)
	})
}
