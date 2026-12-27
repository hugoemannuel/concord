package user

import "github.com/gin-gonic/gin"

func UserRoutes(router *gin.RouterGroup, handler *Handler, authMiddleware gin.HandlerFunc) {
	users := router.Group("/users")
	users.Use(authMiddleware)
	{
		users.GET("/me", handler.GetMe)
		users.GET("/me/birthday", handler.GetBirthday)
		users.PUT("/me/birthday", handler.SetBirthday)
		users.GET("/search", handler.SearchUsers)
		users.GET("/me/privacy", handler.GetPrivacy)
		users.PUT("/me/privacy", handler.UpdatePrivacy)
	}
}

// ProfileRoutes: edição do perfil (com login) e a mídia do perfil (pública,
// para o <img> e o overlay carregarem sem token).
func ProfileRoutes(router *gin.RouterGroup, handler *ProfileHandler, authMiddleware gin.HandlerFunc) {
	users := router.Group("/users")
	users.Use(authMiddleware)
	{
		users.GET("/:id/profile", handler.GetProfile)
		users.PUT("/me/profile", handler.UpdateProfile)
		users.PUT("/me/status", handler.SetStatus)
		users.PUT("/me/status-text", handler.SetStatusText)
		users.POST("/me/avatar", handler.UploadAvatar)
		users.DELETE("/me/avatar", handler.DeleteAvatar)
		users.POST("/me/banner", handler.UploadBanner)
		users.DELETE("/me/banner", handler.DeleteBanner)
		users.POST("/me/nameplate", handler.UploadNameplate)
		users.DELETE("/me/nameplate", handler.DeleteNameplate)
		users.PUT("/me/nameplate-mode", handler.SetNameplateMode)
		users.PUT("/me/decoration", handler.SetDecoration)
		users.DELETE("/me/decoration", handler.DeleteDecoration)
	}

	router.GET("/profile-media/:id", handler.ServeMedia)
	router.GET("/profile-media/:id/static", handler.ServeStaticMedia)
}

// SoundRoutes: um som do perfil da própria pessoa (com login) e o arquivo
// (público, para o <audio> carregar sem token).
func SoundRoutes(router *gin.RouterGroup, handler *SoundHandler, authMiddleware gin.HandlerFunc) {
	me := router.Group("/users/me")
	me.Use(authMiddleware)
	{
		me.POST("/"+handler.kind.route, handler.Upload)
		me.DELETE("/"+handler.kind.route, handler.Delete)
	}

	router.GET("/"+handler.kind.Dir+"/:id", handler.Serve)
}
