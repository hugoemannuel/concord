package websocket

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// De quem é a presença pedida: ?ids=a,b,c ou, quando não cabem na URL (um servidor com
// centenas de pessoas), {"ids": [...]} num POST. Um pedido só consulta uma vez quem a
// pessoa pode ver; dividido em pedaços de 150, consultava uma vez por pedaço.

const (
	maxAskedIDs     = 20_000
	maxAskedIDsBody = 1 << 20
)

// askedIDs devolve os ids pedidos; false = já respondeu o erro.
func askedIDs(c *gin.Context) ([]string, bool) {
	if c.Request.Method != http.MethodPost {
		raw := c.Query("ids")
		if raw == "" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "ids query is required"})
			return nil, false
		}
		return strings.Split(raw, ","), true
	}
	var body struct {
		IDs []string `json:"ids"`
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxAskedIDsBody)
	if err := c.ShouldBindJSON(&body); err != nil || len(body.IDs) == 0 || len(body.IDs) > maxAskedIDs {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids is required"})
		return nil, false
	}
	return body.IDs, true
}
