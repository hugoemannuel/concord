package botgateway

import (
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

const socketPath = "/api/bots/gateway"

type Handler struct {
	gateway *Gateway
	// publicURL: endereço da API visto de fora (API_PUBLIC_URL); vazio = o do pedido.
	publicURL string
	// connects: cada conexão nova pode avisar a presença a todos os apps.
	connects *ratelimit.Limiter
}

// connectsPerMinute por bot: sobra para reconectar, não para ficar em laço.
const connectsPerMinute = 10

func NewHandler(gateway *Gateway, publicURL string) *Handler {
	return &Handler{gateway: gateway, publicURL: publicURL, connects: ratelimit.New(connectsPerMinute, time.Minute, 20000)}
}

// Ticket: GET /bots/@me/gateway, com o token do bot.
func (h *Handler) Ticket(c *gin.Context) {
	botID := c.GetString(authctx.UserIDKey)
	if retry, ok := h.connects.Allow(botID); !ok {
		tooMany(c, retry)
		return
	}
	value, ok := h.gateway.tickets.issue(botID, authctx.CredentialOf(c).ID)
	if !ok {
		tooMany(c, TicketTTL)
		return
	}
	c.JSON(http.StatusOK, gin.H{"url": h.socketURL(c.Request), "ticket": value, "expires_in": int(TicketTTL / time.Second)})
}

func tooMany(c *gin.Context, retry time.Duration) {
	seconds := ratelimit.RetryAfterSeconds(retry)
	c.Header("Retry-After", seconds)
	n, _ := strconv.Atoi(seconds)
	c.JSON(http.StatusTooManyRequests, gin.H{"error": "muitas conexões, espere um pouco", "code": "rate_limited", "retry_after": n})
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
