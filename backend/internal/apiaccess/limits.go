package apiaccess

import (
	"time"

	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/gin-gonic/gin"
)

// Limites por credencial.
const (
	perSecond       = 20
	perMinute       = 600
	sendsPerChannel = 5
	sendsWindow     = 5 * time.Second
	limiterKeys     = 20000
)

type limits struct {
	second, minute, sends *ratelimit.Limiter
}

func newLimits() *limits {
	return &limits{
		second: ratelimit.New(perSecond, time.Second, limiterKeys),
		minute: ratelimit.New(perMinute, time.Minute, limiterKeys),
		sends:  ratelimit.New(sendsPerChannel, sendsWindow, limiterKeys),
	}
}

func (l *limits) setClock(now func() time.Time) {
	for _, limiter := range []*ratelimit.Limiter{l.second, l.minute, l.sends} {
		limiter.SetClock(now)
	}
}

// take conta o pedido; false = passou do limite, e quanto falta para liberar.
func (l *limits) take(c *gin.Context, credentialID string, route Route) (time.Duration, bool) {
	if retry, ok := l.second.Allow(credentialID); !ok {
		return retry, false
	}
	if retry, ok := l.minute.Allow(credentialID); !ok {
		return retry, false
	}
	if !route.Sends {
		return 0, true
	}
	return l.sends.Allow(credentialID + "|" + room(c))
}

// room é o canal ou a conversa da rota de envio.
func room(c *gin.Context) string {
	if id := c.Param("channelId"); id != "" {
		return id
	}
	return c.Param("id")
}
