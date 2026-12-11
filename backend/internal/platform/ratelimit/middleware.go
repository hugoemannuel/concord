package ratelimit

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

// ByIP: no máximo o limite do limiter por IP (IPv6 por /64); passou, 429 com
// Retry-After e message no corpo.
func ByIP(limiter *Limiter, message string) gin.HandlerFunc {
	return byKey(limiter, message, func(c *gin.Context) string { return IPKey(c.ClientIP()) })
}

// ByUser: no máximo o limite do limiter por pessoa logada (userID do
// middleware de auth); passou, 429 com Retry-After e message no corpo. Vai
// depois do auth.
func ByUser(limiter *Limiter, message string) gin.HandlerFunc {
	return byKey(limiter, message, func(c *gin.Context) string { return "user:" + c.GetString("userID") })
}

func byKey(limiter *Limiter, message string, key func(*gin.Context) string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if retry, ok := limiter.Allow(key(c)); !ok {
			c.Header("Retry-After", RetryAfterSeconds(retry))
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{"error": message})
			return
		}
		c.Next()
	}
}
