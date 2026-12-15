package main

import (
	"path/filepath"

	"gin-quickstart/backend/internal/conduta"
	"gin-quickstart/backend/internal/joinrequest"

	"github.com/gin-gonic/gin"
)

// wireConduta: registro de má conduta com provas (#788, ADR 0100). As provas
// ficam numa subpasta de UPLOADS_DIR, que a limpeza dos anexos não varre; a
// faxina daqui apaga as que ficaram sem registro. Devolve o serviço para a lista
// de pedidos de entrada contar o histórico de quem pediu.
func (a *app) wireConduta(requests *joinrequest.Repository) *conduta.Service {
	proofs := mustStore(filepath.Join(a.uploadsDir, conduta.ProofsDir), "conduta proofs dir")
	repository := conduta.NewRepository(a.db)
	svc := conduta.NewService(repository, a.permissionService, a.moderationService, requests, proofs)
	handler := conduta.NewHandler(svc, proofs, a.uploadSpace)
	go conduta.NewProofJanitor(proofs, repository).Run(a.ctx)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		conduta.Routes(api, handler, a.authMiddleware)
	})
	return svc
}
