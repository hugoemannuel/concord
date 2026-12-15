package admin

import (
	"net/http"
	"strings"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Team: quem entra no painel (TECH_TEAM_USER_IDS, a mesma lista dos Avisos).
type Team struct {
	ids map[string]bool
}

func NewTeam(ids []string) *Team {
	t := &Team{ids: make(map[string]bool, len(ids))}
	for _, id := range ids {
		if id = strings.TrimSpace(id); id != "" {
			t.ids[id] = true
		}
	}
	return t
}

// Has: a pessoa é do time.
func (t *Team) Has(userID string) bool { return t.ids[userID] }

// RequireTeam: quem não é do time recebe 404 (o painel nem existe para ela).
// Vem depois do authMiddleware.
func RequireTeam(team *Team) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !team.Has(c.GetString(authctx.UserIDKey)) {
			c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": "não encontrado"})
			return
		}
		c.Next()
	}
}
