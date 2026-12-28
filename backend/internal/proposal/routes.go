package proposal

import "github.com/gin-gonic/gin"

// ProposalRoutes: tudo exige login, menos as imagens e os anexos, servidos sem
// token (veja Handler.ServeImage).
func ProposalRoutes(router *gin.RouterGroup, handler *Handler, authMiddleware gin.HandlerFunc) {
	router.GET("/proposal-media/:id", handler.ServeImage)

	router.POST("/proposal-media", authMiddleware, handler.UploadImage)

	// Anexos dos comentários (imagem, vídeo e áudio): enviados por quem está
	// logado e servidos sem token, como as imagens das propostas.
	router.GET("/proposal-comment-media/:id", handler.ServeCommentMedia)
	router.POST("/proposal-comment-media", authMiddleware, handler.UploadCommentMedia)

	proposals := router.Group("/proposals")
	proposals.Use(authMiddleware)
	{
		proposals.GET("", handler.List)
		proposals.GET("/", handler.List)
		proposals.POST("", handler.Create)
		proposals.GET("/archived", handler.Archived)
		proposals.POST("/archive-all", handler.ArchiveAll)
		proposals.PUT("/:id/archive", handler.Archive)
		proposals.DELETE("/:id/archive", handler.Unarchive)
		proposals.GET("/mentions", handler.Mentions)
		proposals.POST("/mentions/seen", handler.MarkMentionsSeen)
		proposals.PUT("/github-username", handler.SetGithubUsername)
		proposals.PATCH("/:id", handler.Update)
		proposals.PUT("/:id/vote", handler.Vote)
		proposals.DELETE("/:id/vote", handler.RemoveVote)
		proposals.PATCH("/:id/status", handler.SetStatus)
		proposals.DELETE("/:id", handler.Delete)
		proposals.GET("/:id/comments", handler.Comments)
		proposals.POST("/:id/comments", handler.AddComment)
		proposals.PATCH("/:id/comments/:commentId", handler.EditComment)
		proposals.DELETE("/:id/comments/:commentId", handler.DeleteComment)
		proposals.POST("/:id/comments/:commentId/reactions", handler.React)
		proposals.DELETE("/:id/comments/:commentId/reactions", handler.Unreact)
	}
}
