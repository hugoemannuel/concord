package main

import (
	"gin-quickstart/backend/internal/personalnote"

	"github.com/gin-gonic/gin"
)

// wirePersonalNotes: o apelido que a pessoa dá a um amigo e a nota sobre
// alguém, só para ela. Os eventos vão só para as sessões dela.
func (a *app) wirePersonalNotes() {
	service := personalnote.NewService(personalnote.NewRepository(a.db), a.friendshipService, a.hub)
	handler := personalnote.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		personalnote.Routes(api, handler, a.authMiddleware)
	})
}
