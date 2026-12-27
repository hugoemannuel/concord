package main

import (
	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/profilecopy"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// wireProfileCopy: "Copiar perfil" (ADR 0140). Lê o perfil de quem aparece no
// cartão, com o que ele trocou no servidor aberto, e veste no da pessoa.
func (a *app) wireProfileCopy(profiles *user.ProfileService, members *memberprofile.Service) {
	handler := profilecopy.NewHandler(profilecopy.NewService(profiles, members), a.profileHandler)

	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		profilecopy.Routes(api, handler, a.authMiddleware)
	})
}
