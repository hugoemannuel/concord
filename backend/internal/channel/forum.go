package channel

import (
	"slices"

	"github.com/gin-gonic/gin"
)

// Canal de fórum nas rotas que já existiam (ADR 0115): os apps de antes dele não
// conhecem o tipo, então ele só entra na resposta de quem pede.

// WantsForum: o app disse que sabe mostrar canal de fórum (?include=forum).
func WantsForum(c *gin.Context) bool { return c.Query("include") == "forum" }

// creatableType: os tipos que a tela de criar canal oferece.
func creatableType(chType string) bool {
	return slices.Contains([]string{TypeText, TypeVoice, TypeForum}, chType)
}

// withoutForums tira os fóruns da lista, a não ser que include.
func withoutForums(channels []Channel, include bool) []Channel {
	if include {
		return channels
	}
	return slices.DeleteFunc(channels, func(ch Channel) bool { return ch.Type == TypeForum })
}
