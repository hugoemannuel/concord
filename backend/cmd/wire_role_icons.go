package main

import (
	"path/filepath"

	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/serverprofile"

	"github.com/gin-gonic/gin"
)

// wireRoleIcons: a imagem do ícone dos cargos (ADR 0112), numa pasta própria de
// UPLOADS_DIR. Trocar, tirar e apagar o cargo apagam o arquivo na hora; a faxina
// (a mesma das imagens do perfil do servidor) pega o que o cascade do banco
// deixa: servidor apagado.
func (a *app) wireRoleIcons() {
	files := mustStore(filepath.Join(a.uploadsDir, role.IconDir), "role icons dir")
	a.roleService.SetIconFiles(files)
	go serverprofile.NewImageJanitor(files, a.roleRepository).Run(a.ctx)
	handler := role.NewIconHandler(a.roleService, files, a.uploadSpace)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		role.IconRoutes(api, handler, a.authMiddleware)
	})
}
