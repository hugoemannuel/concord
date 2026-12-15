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
		if id = normalID(id); id != "" {
			t.ids[id] = true
		}
	}
	return t
}

// Has: a pessoa é do time.
func (t *Team) Has(userID string) bool { return t.ids[normalID(userID)] }

// normalID: o uuid como o Postgres devolve (minúsculas, sem espaços). Toda
// comparação de id do painel passa por aqui: "ABC..." e "abc..." são a mesma
// conta para o banco.
func normalID(id string) string {
	return strings.ToLower(strings.TrimSpace(id))
}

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
