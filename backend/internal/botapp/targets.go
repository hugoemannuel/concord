package botapp

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/permission"
)

// Target é um servidor em que a pessoa pode instalar o bot.
type Target struct {
	ID        string  `json:"id"`
	Name      string  `json:"name"`
	IconURL   *string `json:"icon_url"`
	Installed bool    `json:"installed"`
	// Permissions: as da pessoa; o bot não recebe nenhuma fora delas.
	Permissions int64 `json:"permissions"`
}

// maxTargets: servidores olhados por pessoa.
const maxTargets = 200

// Targets: os servidores que a pessoa gerencia, com o aviso de já instalado.
func (i *Installer) Targets(ctx context.Context, userID, botID string) ([]Target, error) {
	bot, err := i.installable(ctx, userID, botID)
	if err != nil {
		return nil, err
	}
	servers, err := i.Store.MemberServers(ctx, userID, bot.ID)
	if err != nil {
		return nil, err
	}
	out := []Target{}
	for _, t := range servers {
		snap, err := i.Perms.Snapshot(ctx, t.ID)
		if errors.Is(err, permission.ErrNotMember) {
			continue // apagado entre a lista e agora
		}
		if err != nil {
			return nil, err
		}
		if t.Permissions = snap.Server(userID); permission.Has(t.Permissions, permission.ManageServer) {
			out = append(out, t)
		}
	}
	return out, nil
}
