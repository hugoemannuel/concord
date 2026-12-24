package user

import (
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// ownAccount é a conta na resposta das rotas da própria pessoa: o app recebe tudo
// (Self); um token de API não vê o e-mail nem o que é da conta.
func ownAccount(c *gin.Context, u *User) any {
	if authctx.IsSession(c) {
		return u.Self()
	}
	return u
}
