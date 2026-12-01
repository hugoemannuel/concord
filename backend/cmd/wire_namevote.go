package main

import (
	"log"
	"os"
	"strings"
	"time"

	"gin-quickstart/backend/internal/namevote"

	"github.com/gin-gonic/gin"
)

// wireNameVote: votação do novo nome da Salinha. Fica ligada enquanto
// VOTACAO_NOME_ATE (data e hora com fuso, ex.: 2026-12-15T23:59:00-03:00)
// estiver definida; o Salinha Bot chama para a votação na DM (uma vez) e, na
// hora, manda o resultado ao time tech e quem sugeriu o nome vencedor ganha
// o badge Padrinho do Nome (badges).
func (a *app) wireNameVote(badges namevote.BadgeGranter) {
	repo := namevote.NewRepository(a.db)
	service := namevote.NewService(repo, a.hub, nameVoteEndsAt(os.Getenv("VOTACAO_NOME_ATE")), envList("TECH_TEAM_USER_IDS")).
		WithNotifier(salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService}).
		WithInvites(repo).
		WithBadge(badges)
	go service.Run(a.ctx)
	handler := namevote.NewHandler(service)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		namevote.Routes(api, handler, a.authMiddleware)
	})
}

// nameVoteEndsAt: nil sem a variável ou com data inválida (votação desligada).
func nameVoteEndsAt(raw string) *time.Time {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	t, err := time.Parse(time.RFC3339, raw)
	if err != nil {
		log.Printf("VOTACAO_NOME_ATE inválida (%q): votação do nome desligada", raw)
		return nil
	}
	return &t
}
