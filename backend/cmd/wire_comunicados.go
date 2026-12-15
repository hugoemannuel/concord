package main

import (
	"log"
	"os"

	"gin-quickstart/backend/internal/comunicado"
	"gin-quickstart/backend/internal/message"

	"github.com/gin-gonic/gin"
)

// wireComunicados: DM do Salinha Bot a todas as contas, ou a algumas, pedida
// de dentro da VPS (POST /internal/comunicados, ADR 0096). Sem
// COMUNICADO_TOKEN a rota não existe.
func (a *app) wireComunicados() {
	token, err := comunicado.ParseToken(os.Getenv("COMUNICADO_TOKEN"))
	if err != nil {
		log.Printf("[comunicado] rota desligada: %v (mínimo de %d caracteres)", err, comunicado.MinTokenLength)
	}
	if token == "" {
		return
	}
	salinhaBot := salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService}
	// a.ctx fecha no SIGTERM: o envio em andamento para e devolve quem faltou
	// enquanto o desligamento ainda espera os pedidos abertos.
	service := comunicado.NewService(comunicado.NewRepository(a.db), salinhaBot, message.MaxMessageLength).StopOn(a.ctx.Done())
	handler := comunicado.NewHandler(service, token)
	a.route(func(router *gin.Engine, _ *gin.RouterGroup) { comunicado.Routes(router, handler) })
}
