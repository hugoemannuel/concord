package main

import (
	"path/filepath"

	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/aviso"

	"github.com/gin-gonic/gin"
)

// wireAvisos: avisos que o time tech (TECH_TEAM_USER_IDS) envia a qualquer
// momento, sem publicar versão (ADR 0093). As imagens ficam numa subpasta de
// UPLOADS_DIR, que a limpeza dos anexos não varre.
func (a *app) wireAvisos() {
	images := mustStore(filepath.Join(a.uploadsDir, aviso.ImagesDir), "avisos dir")
	service := aviso.NewService(aviso.NewRepository(a.db), a.hub, envList("TECH_TEAM_USER_IDS")).
		WithAudit(admin.NewAuditLog(a.db))
	handler := aviso.NewHandler(service, images, a.uploadSpace)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		aviso.Routes(api, handler, a.authMiddleware)
	})
}
