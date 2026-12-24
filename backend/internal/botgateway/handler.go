package botgateway

import (
	"net/http"
	"net/url"
	"strings"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

const socketPath = "/api/bots/gateway"

type Handler struct {
	gateway *Gateway
	// publicURL: endereço da API visto de fora (API_PUBLIC_URL); vazio = o do pedido.
	publicURL string
}

func NewHandler(gateway *Gateway, publicURL string) *Handler {
	return &Handler{gateway: gateway, publicURL: publicURL}
}

// Ticket: GET /bots/@me/gateway, com o token do bot.
func (h *Handler) Ticket(c *gin.Context) {
	value, ok := h.gateway.tickets.issue(c.GetString(authctx.UserIDKey), authctx.CredentialOf(c).ID)
	if !ok {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "muitos tickets em aberto, espere um pouco", "code": "rate_limited", "retry_after": int(TicketTTL / time.Second)})
		return
	}
	c.JSON(http.StatusOK, gin.H{"url": h.socketURL(c.Request), "ticket": value, "expires_in": int(TicketTTL / time.Second)})
}

// socketURL é o endereço do WebSocket, sem o ticket.
func (h *Handler) socketURL(r *http.Request) string {
	secure, host := r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https", r.Host
	if u, err := url.Parse(h.publicURL); err == nil && u.Host != "" {
		secure, host = strings.EqualFold(u.Scheme, "https"), u.Host
	}
	if secure {
		return "wss://" + host + socketPath
	}
	return "ws://" + host + socketPath
}

// Routes: o ticket com o token do bot; o WebSocket só com o ticket.
func Routes(router *gin.RouterGroup, h *Handler, authMiddleware, onlyBot gin.HandlerFunc) {
	router.GET("/bots/@me/gateway", authMiddleware, onlyBot, h.Ticket)
	router.GET("/bots/gateway", h.gateway.Serve)
}
