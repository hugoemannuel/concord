package palpite

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

func perMinute(n int, message string) gin.HandlerFunc {
	return ratelimit.ByIP(ratelimit.New(n, time.Minute, 10000), message)
}

// Routes: todas com login. auth é o memberOrGuest da call: o visitante vê
// os palpites da call em que está e, ao tentar abrir ou palpitar, recebe o
// motivo (not_eligible, guest) em vez de um 401. Fora da prévia do time, as
// leituras respondem enabled:false e as ações 404 disabled.
func Routes(router *gin.RouterGroup, h *Handler, auth gin.HandlerFunc) {
	router.GET("/palpites/pontos", auth, h.Points)
	router.GET("/calls/:id/palpites", auth, h.List)
	router.POST("/calls/:id/palpites", auth, h.requireVisible, perMinute(20, "muitos palpites abertos, espere um pouco"), h.Open)
	g := router.Group("/palpites/:id", auth, h.requireVisible, perMinute(120, "muitas ações, espere um pouco"))
	g.POST("/apostas", h.Stake)
	g.POST("/excedente", h.SetExcess)
	g.POST("/travar", h.Lock)
	g.POST("/resolver", h.Resolve)
	g.POST("/cancelar", h.Cancel)
	g.POST("/cancelar/aceitar", h.AcceptCancel)
	g.POST("/cancelar/recusar", h.RefuseCancel)
}
