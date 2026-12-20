package main

import (
	"context"

	"gin-quickstart/backend/internal/badge"
)

// wireBadgeEvents liga aos badges os eventos que só o backend vê (não ficam
// no banco por outro motivo): cada um soma na contagem do badge dele.
func (a *app) wireBadgeEvents(badges *badge.Service) {
	// Câmera ligada: quem está de câmera vem do LiveKit, a cada tick.
	badges.WithCameras(a.liveKitAdmin)
	// Festeiro: só contas reais (e-mail confirmado) fazem pico.
	badges.WithRealAccounts(badge.BadgeRepository(a.db))
	// DJ: músicas do Maestro que tocaram 30 s com outra conta real ouvindo
	// (o timer do player chama fora de qualquer lock).
	a.musicManager.OnPlayed(func(userID string, listeners []string) {
		badges.CountHeard(context.Background(), userID, "dj", listeners)
	})
	// Barulhento: sons da mesa de áudio tocados com outra conta real ouvindo.
	// Fora do WebSocket de quem tocou: conferir e gravar não atrasa o próximo som.
	a.callService.OnSoundPlayed(func(_, userID string, hearers []string) {
		go badges.CountHeard(context.Background(), userID, "barulhento", hearers)
	})
}
