package push

import (
	"context"

	"gin-quickstart/backend/internal/permission"
)

// ViewAccess diz se a pessoa enxerga o canal (cargos e sobrescritas), para não vazar menção de canal privado.
type ViewAccess struct{ Perms *permission.Service }

func (a ViewAccess) CanView(ctx context.Context, channelID, userID string) bool {
	return a.Perms.RequireChannel(ctx, channelID, userID, permission.ViewChannel) == nil
}

// AgeRestricted: canal 18+. Sem conseguir ler as permissões, conta como 18+: o
// conteúdo não vai na notificação.
func (a ViewAccess) AgeRestricted(ctx context.Context, channelID string) bool {
	restricted, err := a.Perms.ChannelAgeRestricted(ctx, channelID)
	return err != nil || restricted
}
